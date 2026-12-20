(function (global) {
  'use strict';

  var LIMITS = (typeof module !== 'undefined' && module.exports)
    ? require('./limits.js')
    : (global.RT60Limits || {
      MAX_RECORD_SEC: 10,
      DEFAULT_RECORD_SEC: 3,
      PRE_TRIGGER_SEC: 0.2,
      MAX_SAMPLES: 480000,
      DEFAULT_TRIGGER_DELTA_DB: 20,
      ARM_TIMEOUT_SEC: 30
    });

  function calcChunkRmsDb(chunk) {
    if (!chunk || !chunk.length) return -100;
    var sumSq = 0;
    for (var i = 0; i < chunk.length; i++) {
      var v = chunk[i];
      if (Number.isFinite(v)) sumSq += v * v;
    }
    var rms = Math.sqrt(sumSq / chunk.length);
    if (rms <= 1e-5) return -100;
    return Math.max(-100, Math.min(0, 20 * Math.log10(rms)));
  }

  function calcChunkPeakDb(chunk) {
    if (!chunk || !chunk.length) return -100;
    var peak = 0;
    for (var i = 0; i < chunk.length; i++) {
      var a = Math.abs(chunk[i]);
      if (Number.isFinite(a) && a > peak) peak = a;
    }
    if (peak <= 1e-5) return -100;
    return Math.max(-100, Math.min(0, 20 * Math.log10(peak)));
  }

  /**
   * Pure state machine for pre-trigger ring buffering, impulse trigger detection,
   * and bounded PCM capture (unit-testable in Node.js without Web Audio API).
   */
  function createTriggerCaptureController(options) {
    var opts = options || {};
    var sampleRate = opts.sampleRate || 48000;
    var recordSec = Math.min(LIMITS.MAX_RECORD_SEC, Math.max(0.5, opts.recordSec || LIMITS.DEFAULT_RECORD_SEC));
    var preTriggerSec = Math.min(0.5, Math.max(0.05, opts.preTriggerSec || LIMITS.PRE_TRIGGER_SEC));
    var triggerDeltaDb = Number.isFinite(opts.triggerDeltaDb) ? opts.triggerDeltaDb : LIMITS.DEFAULT_TRIGGER_DELTA_DB;
    var maxSamples = Math.min(LIMITS.MAX_SAMPLES, Math.round(sampleRate * (recordSec + preTriggerSec)));
    var preTriggerSamples = Math.min(Math.floor(maxSamples * 0.25), Math.round(sampleRate * preTriggerSec));

    var state = 'idle'; // 'idle' | 'armed' | 'recording' | 'complete'
    var ring = new Float32Array(preTriggerSamples);
    var ringPos = 0;
    var ringFilled = 0;

    var noiseFloorDb = Number.isFinite(opts.initialNoiseFloorDb) ? opts.initialNoiseFloorDb : -60;
    var warmupChunks = 0;

    var captured = new Float32Array(maxSamples);
    var capturedLen = 0;
    var triggeredAtSample = -1;

    function arm(initialNoiseDb) {
      state = 'armed';
      ring.fill(0);
      ringPos = 0;
      ringFilled = 0;
      capturedLen = 0;
      triggeredAtSample = -1;
      warmupChunks = 0;
      if (Number.isFinite(initialNoiseDb)) {
        noiseFloorDb = initialNoiseDb;
      }
    }

    function reset() {
      state = 'idle';
      capturedLen = 0;
      ringPos = 0;
      ringFilled = 0;
      triggeredAtSample = -1;
      warmupChunks = 0;
    }

    function pushPreTrigger(chunk) {
      for (var i = 0; i < chunk.length; i++) {
        ring[ringPos] = chunk[i];
        ringPos = (ringPos + 1) % preTriggerSamples;
        if (ringFilled < preTriggerSamples) ringFilled++;
      }
    }

    function flushPreTriggerToCapture() {
      if (ringFilled === 0) return;
      var start = (ringPos - ringFilled + preTriggerSamples) % preTriggerSamples;
      for (var i = 0; i < ringFilled && capturedLen < maxSamples; i++) {
        captured[capturedLen++] = ring[(start + i) % preTriggerSamples];
      }
    }

    function processChunk(chunk) {
      var rmsDb = calcChunkRmsDb(chunk);
      var peakDb = calcChunkPeakDb(chunk);

      if (state === 'armed') {
        // Track rolling background noise floor for first chunks & quiet chunks
        if (warmupChunks < 4) {
          noiseFloorDb = warmupChunks === 0 ? rmsDb : (noiseFloorDb * 0.7 + rmsDb * 0.3);
          warmupChunks++;
          pushPreTrigger(chunk);
          return {
            state: state,
            rmsDb: rmsDb,
            peakDb: peakDb,
            noiseFloorDb: noiseFloorDb,
            progress: 0
          };
        }

        var thresholdDb = Math.min(-6, noiseFloorDb + triggerDeltaDb);
        if (peakDb >= thresholdDb && peakDb > -40) {
          // Trigger detected!
          state = 'recording';
          flushPreTriggerToCapture();
          triggeredAtSample = capturedLen;
          for (var i = 0; i < chunk.length && capturedLen < maxSamples; i++) {
            captured[capturedLen++] = chunk[i];
          }
          if (capturedLen >= maxSamples) {
            state = 'complete';
            return {
              state: state,
              rmsDb: rmsDb,
              peakDb: peakDb,
              noiseFloorDb: noiseFloorDb,
              progress: 1,
              samples: captured.slice(0, capturedLen),
              triggeredAtSample: triggeredAtSample
            };
          }
          return {
            state: state,
            rmsDb: rmsDb,
            peakDb: peakDb,
            noiseFloorDb: noiseFloorDb,
            progress: capturedLen / maxSamples,
            triggered: true
          };
        }

        // Smooth noise floor slowly while waiting
        if (rmsDb < noiseFloorDb + 8) {
          noiseFloorDb = noiseFloorDb * 0.92 + rmsDb * 0.08;
        }
        pushPreTrigger(chunk);
        return {
          state: state,
          rmsDb: rmsDb,
          peakDb: peakDb,
          noiseFloorDb: noiseFloorDb,
          progress: 0
        };
      }

      if (state === 'recording') {
        for (var j = 0; j < chunk.length && capturedLen < maxSamples; j++) {
          captured[capturedLen++] = chunk[j];
        }
        var progress = Math.min(1, capturedLen / maxSamples);
        if (capturedLen >= maxSamples) {
          state = 'complete';
          return {
            state: state,
            rmsDb: rmsDb,
            peakDb: peakDb,
            noiseFloorDb: noiseFloorDb,
            progress: 1,
            samples: captured.slice(0, capturedLen),
            triggeredAtSample: triggeredAtSample
          };
        }
        return {
          state: state,
          rmsDb: rmsDb,
          peakDb: peakDb,
          noiseFloorDb: noiseFloorDb,
          progress: progress
        };
      }

      return {
        state: state,
        rmsDb: rmsDb,
        peakDb: peakDb,
        noiseFloorDb: noiseFloorDb,
        progress: 0
      };
    }

    return {
      arm: arm,
      reset: reset,
      processChunk: processChunk,
      getState: function () { return state; },
      getNoiseFloorDb: function () { return noiseFloorDb; },
      getMaxSamples: function () { return maxSamples; },
      getPartialCapture: function () {
        return capturedLen > 0 ? captured.slice(0, capturedLen) : null;
      }
    };
  }

  /**
   * Browser Web Audio API controller for RT60 trigger capture & live monitoring.
   */
  function createAudioSensor(options) {
    var opts = options || {};
    var nav = opts.navigator || (typeof navigator !== 'undefined' ? navigator : null);
    var AudioCtxCtor = opts.AudioContext || (typeof global !== 'undefined' ? (global.AudioContext || global.webkitAudioContext) : null);

    var stream = null;
    var audioCtx = null;
    var sourceNode = null;
    var analyserNode = null;
    var processorNode = null;
    var silentGainNode = null;
    var mode = 'idle'; // 'idle' | 'trigger' | 'monitor'
    var controller = null;
    var armTimeoutId = null;
    var monitorTimerId = null;

    function isSupported() {
      return Boolean(nav && nav.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function' && AudioCtxCtor);
    }

    async function stop() {
      mode = 'idle';
      if (armTimeoutId) {
        clearTimeout(armTimeoutId);
        armTimeoutId = null;
      }
      if (monitorTimerId) {
        clearInterval(monitorTimerId);
        monitorTimerId = null;
      }
      if (processorNode) {
        try {
          processorNode.onaudioprocess = null;
          processorNode.disconnect();
        } catch (_e) {}
        processorNode = null;
      }
      if (silentGainNode) {
        try { silentGainNode.disconnect(); } catch (_e) {}
        silentGainNode = null;
      }
      if (analyserNode) {
        try { analyserNode.disconnect(); } catch (_e) {}
        analyserNode = null;
      }
      if (sourceNode) {
        try { sourceNode.disconnect(); } catch (_e) {}
        sourceNode = null;
      }
      if (stream && typeof stream.getTracks === 'function') {
        stream.getTracks().forEach(function (track) {
          try { track.stop(); } catch (_e) {}
        });
      }
      stream = null;
      if (audioCtx && typeof audioCtx.close === 'function') {
        try { await audioCtx.close(); } catch (_e) {}
      }
      audioCtx = null;
      controller = null;
    }

    async function openMicStream() {
      if (!isSupported()) {
        throw new Error('AUDIO_UNSUPPORTED');
      }
      stream = await nav.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1
        }
      });
      audioCtx = new AudioCtxCtor();
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        await audioCtx.resume();
      }
      sourceNode = audioCtx.createMediaStreamSource(stream);
      analyserNode = audioCtx.createAnalyser();
      analyserNode.fftSize = 4096;
      analyserNode.smoothingTimeConstant = 0.5;
      sourceNode.connect(analyserNode);
      return audioCtx.sampleRate || 48000;
    }

    async function startTriggerCapture(params) {
      await stop();
      var p = params || {};
      var sampleRate = await openMicStream();
      mode = 'trigger';

      controller = createTriggerCaptureController({
        sampleRate: sampleRate,
        recordSec: p.recordSec || LIMITS.DEFAULT_RECORD_SEC,
        triggerDeltaDb: p.triggerDeltaDb || LIMITS.DEFAULT_TRIGGER_DELTA_DB,
        initialNoiseFloorDb: p.initialNoiseFloorDb
      });
      controller.arm(p.initialNoiseFloorDb);

      var bufSize = 2048;
      processorNode = audioCtx.createScriptProcessor(bufSize, 1, 1);
      silentGainNode = audioCtx.createGain();
      silentGainNode.gain.value = 0;

      sourceNode.connect(processorNode);
      processorNode.connect(silentGainNode);
      silentGainNode.connect(audioCtx.destination);

      var timeoutSec = p.timeoutSec || LIMITS.ARM_TIMEOUT_SEC;
      armTimeoutId = setTimeout(function () {
        if (mode === 'trigger' && controller && controller.getState() === 'armed') {
          stop().then(function () {
            if (typeof p.onTimeout === 'function') p.onTimeout();
          });
        }
      }, timeoutSec * 1000);

      processorNode.onaudioprocess = function (ev) {
        if (mode !== 'trigger' || !controller) return;
        var inputData = ev.inputBuffer.getChannelData(0);
        var res = controller.processChunk(inputData);

        if (res.triggered && armTimeoutId) {
          clearTimeout(armTimeoutId);
          armTimeoutId = null;
          if (typeof p.onTriggered === 'function') {
            p.onTriggered({ sampleRate: sampleRate, noiseFloorDb: res.noiseFloorDb });
          }
        }
        if (typeof p.onLevel === 'function') {
          p.onLevel(res);
        }
        if (res.state === 'complete' && res.samples) {
          var finalSamples = res.samples;
          var finalRate = sampleRate;
          stop().then(function () {
            if (typeof p.onComplete === 'function') {
              p.onComplete({ samples: finalSamples, sampleRate: finalRate });
            }
          });
        }
      };

      return { sampleRate: sampleRate };
    }

    async function startMonitor(params) {
      await stop();
      var p = params || {};
      var sampleRate = await openMicStream();
      mode = 'monitor';

      var timeBuf = new Float32Array(analyserNode.fftSize);
      monitorTimerId = setInterval(function () {
        if (mode !== 'monitor' || !analyserNode) return;
        analyserNode.getFloatTimeDomainData(timeBuf);
        var rmsDb = calcChunkRmsDb(timeBuf);
        var peakDb = calcChunkPeakDb(timeBuf);
        if (typeof p.onFrame === 'function') {
          p.onFrame({
            samples: timeBuf.slice(0),
            sampleRate: sampleRate,
            rmsDb: rmsDb,
            peakDb: peakDb
          });
        }
      }, p.intervalMs || 150);

      return { sampleRate: sampleRate };
    }

    return {
      isSupported: isSupported,
      startTriggerCapture: startTriggerCapture,
      startMonitor: startMonitor,
      stop: stop,
      getMode: function () { return mode; },
      isActive: function () { return mode !== 'idle'; }
    };
  }

  var api = {
    calcChunkRmsDb: calcChunkRmsDb,
    calcChunkPeakDb: calcChunkPeakDb,
    createTriggerCaptureController: createTriggerCaptureController,
    createAudioSensor: createAudioSensor
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.RT60Sensor = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
