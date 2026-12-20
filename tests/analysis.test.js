'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Analysis = require('../app/analysis.js');

function makeDecayingSine(freqHz, rt60Sec, sampleRate, durationSec, amplitude) {
  const n = Math.round(sampleRate * durationSec);
  const out = new Float32Array(n);
  const k = 6.907755278982137 / rt60Sec;
  const amp = amplitude || 0.8;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    out[i] = amp * Math.exp(-k * t) * Math.sin(2 * Math.PI * freqHz * t);
  }
  return out;
}

test('RT60 estimation matches synthetic exponential decay within +-5% for T=0.5s, 1.0s, 1.5s', () => {
  const fs = 48000;
  for (const targetT of [0.5, 1.0, 1.5]) {
    const sig = makeDecayingSine(1000, targetT, fs, 4.0, 0.8);
    const res = Analysis.analyzeImpulseResponse(sig, fs);

    assert.equal(res.valid, true);
    assert.equal(res.overallConfidence, 'good');

    const errBroad = Math.abs(res.broadband.rt60 - targetT) / targetT;
    assert.ok(errBroad <= 0.05, `Broadband RT60 ${res.broadband.rt60} too far from ${targetT}`);
    assert.ok(res.broadband.r2 >= 0.98, `Expected R2 >= 0.98, got ${res.broadband.r2}`);

    const band1k = res.bands.find((b) => b.freq === 1000);
    assert.ok(band1k && band1k.valid);
    const errBand = Math.abs(band1k.rt60 - targetT) / targetT;
    assert.ok(errBand <= 0.05, `1kHz RT60 ${band1k.rt60} too far from ${targetT}`);
    assert.equal(band1k.confidence, 'good');
  }
});

test('Octave-band filter isolates target band accurately across 250Hz and 2000Hz', () => {
  const fs = 48000;
  for (const [freq, targetT] of [[250, 0.8], [2000, 0.6]]) {
    const sig = makeDecayingSine(freq, targetT, fs, 3.5, 0.75);
    const res = Analysis.analyzeImpulseResponse(sig, fs);
    const band = res.bands.find((b) => b.freq === freq);
    assert.ok(band && band.valid, `Band ${freq}Hz should be valid`);
    const relErr = Math.abs(band.rt60 - targetT) / targetT;
    assert.ok(relErr <= 0.05, `Band ${freq}Hz RT60=${band.rt60}, expected ${targetT}`);
  }
});

test('generateDemoImpulse produces valid multi-band RT60 analysis', () => {
  const demo = Analysis.generateDemoImpulse({ sampleRate: 48000, durationSec: 3.0, baseRt60: 0.7, seed: 42 });
  const res = Analysis.analyzeImpulseResponse(demo.samples, demo.sampleRate);

  assert.equal(res.valid, true);
  assert.equal(res.clipped, false);
  assert.ok(res.snrDb >= 35, `Expected SNR >= 35, got ${res.snrDb}`);
  assert.ok(res.midFreqRt60 >= 0.55 && res.midFreqRt60 <= 0.85, `Unexpected midFreqRt60: ${res.midFreqRt60}`);
  assert.equal(res.bands.length, 6);
  assert.ok(res.bands.every((b) => b.valid), 'All 6 octave bands should be valid for demo impulse');
  assert.ok(res.broadband.edcPoints.length > 20);
  assert.ok(res.spectrum.thirdOctave.length > 10);
});

test('High background noise triggers low SNR / invalid confidence', () => {
  const fs = 48000;
  const sig = makeDecayingSine(1000, 0.8, fs, 3.0, 0.25);
  // Deterministic high-level noise (~0.12 amplitude -> SNR ~ 6 dB)
  let state = 987654321;
  for (let i = 0; i < sig.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const n = (state / 4294967296) * 2 - 1;
    sig[i] += n * 0.12;
  }
  const res = Analysis.analyzeImpulseResponse(sig, fs);
  assert.ok(res.snrDb < 20, `Expected low SNR, got ${res.snrDb}`);
  assert.equal(res.broadband.confidence, 'invalid');
});

test('Clipping detection and edge cases (silence, short array, NaN, bad sample rate)', () => {
  const fs = 48000;

  // Clipping
  const clipped = makeDecayingSine(500, 0.6, fs, 2.5, 1.5);
  for (let i = 0; i < clipped.length; i++) {
    clipped[i] = Math.max(-1, Math.min(1, clipped[i]));
  }
  const clipRes = Analysis.analyzeImpulseResponse(clipped, fs);
  assert.equal(clipRes.clipped, true);
  assert.notEqual(clipRes.overallConfidence, 'good');

  // Silence
  const silent = new Float32Array(fs * 2);
  const silentRes = Analysis.analyzeImpulseResponse(silent, fs);
  assert.equal(silentRes.valid, false);
  assert.equal(silentRes.error, 'SILENT_SIGNAL');

  // Short array
  const shortRes = Analysis.analyzeImpulseResponse(new Float32Array(128), fs);
  assert.equal(shortRes.valid, false);
  assert.equal(shortRes.error, 'TOO_SHORT');

  // Invalid sample rate
  const badSrRes = Analysis.analyzeImpulseResponse(new Float32Array(4096), 100);
  assert.equal(badSrRes.valid, false);
  assert.equal(badSrRes.error, 'INVALID_SAMPLE_RATE');

  // NaN / Infinity safety
  const dirty = makeDecayingSine(1000, 0.7, fs, 2.5, 0.7);
  dirty[10] = Number.NaN;
  dirty[50] = Number.POSITIVE_INFINITY;
  dirty[100] = Number.NEGATIVE_INFINITY;
  const dirtyRes = Analysis.analyzeImpulseResponse(dirty, fs);
  assert.equal(dirtyRes.valid, true);
  assert.ok(Number.isFinite(dirtyRes.representativeRt60));
});

test('computeSpectrum finds exact peak frequency on pure tone', () => {
  const fs = 48000;
  const n = 4096;
  const tone = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    tone[i] = 0.5 * Math.sin((2 * Math.PI * 1000 * i) / fs);
  }
  const spec = Analysis.computeSpectrum(tone, fs, n);
  assert.ok(Math.abs(spec.peakFreq - 1000) <= 15, `Expected ~1000 Hz, got ${spec.peakFreq}`);
  assert.ok(spec.thirdOctave.length >= 18);
});

test('evaluateRoomRt60 classifies optimal, dry, and reverberant correctly', () => {
  assert.equal(Analysis.evaluateRoomRt60(0.55, 'meeting').status, 'optimal');
  assert.equal(Analysis.evaluateRoomRt60(0.25, 'meeting').status, 'dry');
  assert.equal(Analysis.evaluateRoomRt60(1.1, 'meeting').status, 'reverberant');
  assert.equal(Analysis.evaluateRoomRt60(null, 'meeting').status, 'unknown');
});
