'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const WakeLock = require('../app/wake-lock.js');

function createMockSentinel() {
  const listeners = [];
  const sentinel = {
    released: false,
    releaseCount: 0,
    addEventListener(ev, fn) {
      if (ev === 'release') listeners.push(fn);
    },
    async release() {
      if (!sentinel.released) {
        sentinel.released = true;
        sentinel.releaseCount++;
        listeners.forEach((fn) => fn());
      }
    }
  };
  return sentinel;
}

test('WakeLock handles unsupported environments gracefully', async () => {
  const mgr = WakeLock.createWakeLockManager({ navigator: {}, document: { visibilityState: 'visible' } });
  assert.equal(mgr.isSupported(), false);
  assert.equal(await mgr.acquire(), false);
  await mgr.release();
  assert.equal(mgr.getState().active, false);
});

test('WakeLock prevents async race when release() is called before request() resolves', async () => {
  let resolveReq;
  const sentinel = createMockSentinel();
  const mockNav = {
    wakeLock: {
      request: () => new Promise((res) => { resolveReq = res; })
    }
  };
  const mockDoc = {
    visibilityState: 'visible',
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  const mgr = WakeLock.createWakeLockManager({ navigator: mockNav, document: mockDoc });
  const pendingAcquire = mgr.acquire();

  // Caller cancels before request resolves
  await mgr.release();
  resolveReq(sentinel);
  const acquired = await pendingAcquire;

  assert.equal(acquired, false);
  assert.equal(sentinel.released, true, 'Late sentinel must be immediately released');
  assert.equal(mgr.getState().active, false);
});

test('WakeLock releases on hidden and re-acquires on visible when activeDesired', async () => {
  const sentinels = [];
  const mockNav = {
    wakeLock: {
      request: async () => {
        const s = createMockSentinel();
        sentinels.push(s);
        return s;
      }
    }
  };
  const mockDoc = {
    visibilityState: 'visible',
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  const mgr = WakeLock.createWakeLockManager({ navigator: mockNav, document: mockDoc });
  assert.equal(await mgr.acquire(), true);
  assert.equal(mgr.getState().active, true);

  mockDoc.visibilityState = 'hidden';
  await mgr.handleVisibilityChange();
  assert.equal(sentinels[0].released, true);
  assert.equal(mgr.getState().active, false);

  mockDoc.visibilityState = 'visible';
  await mgr.handleVisibilityChange();
  assert.equal(sentinels.length, 2);
  assert.equal(mgr.getState().active, true);

  await mgr.destroy();
  assert.equal(sentinels[1].released, true);
});
