'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Diag = require('../diagnostics.js');

test('isSecureOrigin accepts HTTPS and localhost, rejects plain remote HTTP', () => {
  assert.equal(Diag.isSecureOrigin({ protocol: 'https:', hostname: 'example.github.io' }), true);
  assert.equal(Diag.isSecureOrigin({ protocol: 'http:', hostname: 'localhost' }), true);
  assert.equal(Diag.isSecureOrigin({ protocol: 'http:', hostname: '127.0.0.1' }), true);
  assert.equal(Diag.isSecureOrigin({ protocol: 'http:', hostname: 'example.com' }), false);
  assert.equal(Diag.isSecureOrigin(null), false);
});

test('computeRmsDbfs computes expected dBFS and guards silence/NaN', () => {
  const silence = new Float32Array(256);
  assert.equal(Diag.computeRmsDbfs(silence), -100);

  const halfDc = new Float32Array(256).fill(0.5);
  const db = Diag.computeRmsDbfs(halfDc);
  assert.ok(Math.abs(db - (-6.02)) < 0.1, `Expected ~ -6.02 dBFS, got ${db}`);

  assert.equal(Diag.computeRmsDbfs([Number.NaN, Number.POSITIVE_INFINITY]), -100);
});

test('evaluateSampleRate and evaluateNoiseFloor classify thresholds accurately', () => {
  assert.equal(Diag.evaluateSampleRate(48000).status, 'ok');
  assert.equal(Diag.evaluateSampleRate(44100).status, 'ok');
  assert.equal(Diag.evaluateSampleRate(22050).status, 'warn');
  assert.equal(Diag.evaluateSampleRate(4000).status, 'ng');

  assert.equal(Diag.evaluateNoiseFloor(-58).status, 'ok');
  assert.equal(Diag.evaluateNoiseFloor(-58).level, 'quiet');
  assert.equal(Diag.evaluateNoiseFloor(-36).status, 'warn');
  assert.equal(Diag.evaluateNoiseFloor(-36).level, 'moderate');
  assert.equal(Diag.evaluateNoiseFloor(-22).level, 'loud');
});

test('buildDiagnosticProfile and sessionStorage persistence roundtrip', () => {
  const okProfile = Diag.buildDiagnosticProfile({
    secure: true,
    micGranted: true,
    sampleRate: 48000,
    noiseFloorDb: -55.4
  });
  assert.equal(okProfile.status, 'ok');
  assert.equal(okProfile.mode, 'measure');
  assert.equal(okProfile.sampleRate, 48000);

  const ngProfile = Diag.buildDiagnosticProfile({
    secure: true,
    micGranted: false,
    sampleRate: 0,
    noiseFloorDb: -100,
    error: 'NotAllowedError'
  });
  assert.equal(ngProfile.status, 'ng');
  assert.equal(ngProfile.mode, 'viewer');

  const store = new Map();
  const mockStorage = {
    setItem: (k, v) => store.set(k, String(v)),
    getItem: (k) => (store.has(k) ? store.get(k) : null)
  };
  assert.equal(Diag.saveProfile(mockStorage, okProfile), true);
  const loaded = Diag.loadProfile(mockStorage);
  assert.equal(loaded.sampleRate, 48000);
  assert.equal(loaded.noiseFloorDb, -55.4);
  assert.equal(loaded.status, 'ok');
});
