'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const App = require('../app/app.js');

test('resolveInitialMode detects viewer query param and sessionStorage profiles', () => {
  const lc = App.createLifecycleController({});
  assert.equal(lc.resolveInitialMode('?mode=viewer', null).mode, 'viewer');

  const viewerStorage = {
    getItem: () => JSON.stringify({ mode: 'viewer', status: 'ng' })
  };
  assert.equal(lc.resolveInitialMode('', viewerStorage).mode, 'viewer');

  const measureStorage = {
    getItem: () => JSON.stringify({ mode: 'measure', status: 'ok', sampleRate: 48000 })
  };
  const resolved = lc.resolveInitialMode('', measureStorage);
  assert.equal(resolved.mode, 'measure');
  assert.equal(resolved.profile.sampleRate, 48000);
});

test('visibilitychange (hidden) and pagehide stop sensor and release wakeLock', async () => {
  let active = true;
  let stopCalls = 0;
  let wakeReleaseCalls = 0;
  const reasons = [];

  const lc = App.createLifecycleController({
    sensor: {
      isActive: () => active,
      stop: async () => {
        stopCalls++;
        active = false;
      }
    },
    wakeLock: {
      release: async () => {
        wakeReleaseCalls++;
      }
    },
    onInterrupted: (reason) => reasons.push(reason)
  });

  await lc.handleVisibilityChange('hidden');
  assert.equal(stopCalls, 1);
  assert.equal(wakeReleaseCalls, 1);
  assert.deepEqual(reasons, ['visibilitychange']);

  // Reset active and trigger pagehide
  active = true;
  await lc.handlePageHide();
  assert.equal(stopCalls, 2);
  assert.equal(wakeReleaseCalls, 2);
  assert.deepEqual(reasons, ['visibilitychange', 'pagehide']);
});

test('pageshow with persisted=true never auto-restarts microphone', () => {
  let startCalled = false;
  let pageShowPayload = null;
  const lc = App.createLifecycleController({
    sensor: {
      startTriggerCapture: () => { startCalled = true; }
    },
    onPageShow: (info) => { pageShowPayload = info; }
  });

  lc.handlePageShow(true);
  assert.equal(startCalled, false);
  assert.deepEqual(pageShowPayload, { persisted: true, autoRestarted: false });
});
