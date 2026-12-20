(function (global) {
  'use strict';

  function createWakeLockManager(options) {
    var nav = (options && options.navigator) || (typeof navigator !== 'undefined' ? navigator : null);
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    var onStatusChange = (options && options.onStatusChange) || function () {};

    var sentinel = null;
    var activeDesired = false;
    var requestToken = 0;

    function isSupported() {
      return Boolean(nav && nav.wakeLock && typeof nav.wakeLock.request === 'function');
    }

    function notify() {
      try {
        onStatusChange({
          supported: isSupported(),
          active: Boolean(sentinel && !sentinel.released),
          desired: activeDesired
        });
      } catch (_e) {}
    }

    async function acquire() {
      activeDesired = true;
      if (!isSupported()) {
        notify();
        return false;
      }
      if (doc && doc.visibilityState === 'hidden') {
        notify();
        return false;
      }
      if (sentinel && !sentinel.released) {
        notify();
        return true;
      }

      var myToken = ++requestToken;
      try {
        var nextSentinel = await nav.wakeLock.request('screen');

        // Race guard: release() or a newer acquire() happened while awaiting
        if (!activeDesired || myToken !== requestToken || (doc && doc.visibilityState === 'hidden')) {
          if (nextSentinel && typeof nextSentinel.release === 'function') {
            try { await nextSentinel.release(); } catch (_e) {}
          }
          notify();
          return false;
        }

        sentinel = nextSentinel;
        if (sentinel && typeof sentinel.addEventListener === 'function') {
          sentinel.addEventListener('release', function () {
            if (sentinel === nextSentinel) {
              sentinel = null;
              notify();
            }
          });
        }
        notify();
        return true;
      } catch (_err) {
        notify();
        return false;
      }
    }

    async function release() {
      activeDesired = false;
      requestToken++;
      var current = sentinel;
      sentinel = null;
      if (current && typeof current.release === 'function') {
        try {
          await current.release();
        } catch (_err) {}
      }
      notify();
    }

    async function handleVisibilityChange() {
      if (!doc) return;
      if (doc.visibilityState === 'hidden') {
        var current = sentinel;
        sentinel = null;
        if (current && typeof current.release === 'function') {
          try { await current.release(); } catch (_e) {}
        }
        notify();
      } else if (doc.visibilityState === 'visible' && activeDesired) {
        await acquire();
      }
    }

    if (doc && typeof doc.addEventListener === 'function') {
      doc.addEventListener('visibilitychange', handleVisibilityChange);
    }

    function destroy() {
      if (doc && typeof doc.removeEventListener === 'function') {
        doc.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      return release();
    }

    return {
      isSupported: isSupported,
      acquire: acquire,
      release: release,
      handleVisibilityChange: handleVisibilityChange,
      destroy: destroy,
      getState: function () {
        return {
          supported: isSupported(),
          active: Boolean(sentinel && !sentinel.released),
          desired: activeDesired
        };
      }
    };
  }

  var api = {
    createWakeLockManager: createWakeLockManager
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.RT60WakeLock = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
