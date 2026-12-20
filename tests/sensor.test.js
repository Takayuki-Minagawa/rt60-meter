'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Sensor = require('../app/sensor.js');

test('TriggerCaptureController detects impulse, keeps pre-trigger, and caps capture length', () => {
  const sampleRate = 8000;
  const ctrl = Sensor.createTriggerCaptureController({
    sampleRate,
    recordSec: 1.0,
    preTriggerSec: 0.1,
    triggerDeltaDb: 20,
    initialNoiseFloorDb: -60
  });

  ctrl.arm(-60);
  assert.equal(ctrl.getState(), 'armed');

  // Feed 6 quiet warmup chunks (~ -60 dBFS)
  const quiet = new Float32Array(512).fill(0.001);
  for (let i = 0; i < 6; i++) {
    const r = ctrl.processChunk(quiet);
    assert.equal(r.state, 'armed');
  }

  // Feed a clap impulse chunk (peak = 0.7 -> -3 dBFS, well above threshold)
  const clap = new Float32Array(512);
  clap[10] = 0.7;
  const trigRes = ctrl.processChunk(clap);
  assert.equal(trigRes.triggered, true);
  assert.equal(ctrl.getState(), 'recording');

  // Feed decay chunks until complete
  let finalRes = null;
  for (let c = 0; c < 30; c++) {
    const chunk = new Float32Array(512).fill(0.01);
    const stepRes = ctrl.processChunk(chunk);
    if (stepRes.state === 'complete') {
      finalRes = stepRes;
      break;
    }
  }

  assert.ok(finalRes && finalRes.samples, 'Capture should complete');
  assert.equal(finalRes.samples.length, ctrl.getMaxSamples());
  assert.ok(finalRes.triggeredAtSample > 0, 'Pre-trigger samples should precede trigger');
  assert.equal(ctrl.getState(), 'complete');
});

test('createAudioSensor requests raw audio (EC/NS/AGC false) and releases tracks + AudioContext on stop()', async () => {
  let capturedConstraints = null;
  let trackStopped = false;
  let ctxClosed = false;

  const fakeTrack = { stop: () => { trackStopped = true; } };
  const fakeStream = { getTracks: () => [fakeTrack] };

  class FakeAudioContext {
    constructor() {
      this.sampleRate = 48000;
      this.state = 'running';
      this.destination = {};
    }
    createMediaStreamSource() {
      return { connect: () => {}, disconnect: () => {} };
    }
    createAnalyser() {
      return {
        fftSize: 4096,
        smoothingTimeConstant: 0.5,
        connect: () => {},
        disconnect: () => {},
        getFloatTimeDomainData: (arr) => arr.fill(0)
      };
    }
    createScriptProcessor() {
      return { connect: () => {}, disconnect: () => {}, onaudioprocess: null };
    }
    createGain() {
      return { gain: { value: 1 }, connect: () => {}, disconnect: () => {} };
    }
    async close() {
      ctxClosed = true;
    }
  }

  const sensor = Sensor.createAudioSensor({
    navigator: {
      mediaDevices: {
        getUserMedia: async (constraints) => {
          capturedConstraints = constraints;
          return fakeStream;
        }
      }
    },
    AudioContext: FakeAudioContext
  });

  await sensor.startTriggerCapture({ recordSec: 2, timeoutSec: 60 });
  assert.equal(sensor.isActive(), true);
  assert.equal(capturedConstraints.audio.echoCancellation, false);
  assert.equal(capturedConstraints.audio.noiseSuppression, false);
  assert.equal(capturedConstraints.audio.autoGainControl, false);

  await sensor.stop();
  assert.equal(sensor.isActive(), false);
  assert.equal(trackStopped, true);
  assert.equal(ctxClosed, true);
});
