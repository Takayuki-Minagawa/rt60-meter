(function (global) {
  'use strict';

  var LIMITS = (typeof module !== 'undefined' && module.exports)
    ? require('./limits.js')
    : (global.RT60Limits || {
      OCTAVE_BANDS: [125, 250, 500, 1000, 2000, 4000],
      THIRD_OCTAVE_BANDS: [
        63, 80, 100, 125, 160, 200, 250, 315, 400, 500,
        630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000
      ],
      ROOM_PRESETS: {},
      MIN_SAMPLES: 1024,
      MAX_SAMPLES: 480000,
      MIN_SAMPLE_RATE: 8000,
      MAX_SAMPLE_RATE: 192000,
      CLIP_THRESHOLD: 0.99,
      CLIP_CONSECUTIVE: 3,
      MIN_VALID_SNR_DB: 20,
      GOOD_SNR_DB: 30,
      T30_MIN_SNR_DB: 45,
      MIN_VALID_R2: 0.85,
      GOOD_R2: 0.95,
      MIN_RT60_SEC: 0.05,
      MAX_RT60_SEC: 10.0,
      FFT_SIZE: 4096
    });

  function sanitizeSamples(input) {
    if (!input || typeof input.length !== 'number' || input.length === 0) {
      return new Float32Array(0);
    }
    var len = Math.min(input.length, LIMITS.MAX_SAMPLES || 480000);
    var out = new Float32Array(len);
    for (var i = 0; i < len; i++) {
      var v = input[i];
      out[i] = Number.isFinite(v) ? v : 0;
    }
    return out;
  }

  function detectClipping(samples, threshold, minConsecutive) {
    var thresh = Number.isFinite(threshold) ? threshold : LIMITS.CLIP_THRESHOLD;
    var minRun = Number.isFinite(minConsecutive) ? minConsecutive : LIMITS.CLIP_CONSECUTIVE;
    var run = 0;
    var maxRun = 0;
    var clipCount = 0;

    for (var i = 0; i < samples.length; i++) {
      if (Math.abs(samples[i]) >= thresh) {
        clipCount++;
        run++;
        if (run > maxRun) maxRun = run;
      } else {
        run = 0;
      }
    }
    return {
      clipped: maxRun >= minRun,
      clipCount: clipCount,
      maxConsecutive: maxRun
    };
  }

  function computeRmsDbfs(samples, startIdx, endIdx) {
    var start = Math.max(0, startIdx || 0);
    var end = Math.min(samples.length, endIdx === undefined ? samples.length : endIdx);
    if (end <= start) return -100;
    var sumSq = 0;
    for (var i = start; i < end; i++) {
      var v = samples[i];
      if (Number.isFinite(v)) sumSq += v * v;
    }
    var rms = Math.sqrt(sumSq / (end - start));
    if (!Number.isFinite(rms) || rms <= 1e-5) return -100;
    return Math.max(-100, Math.min(0, 20 * Math.log10(rms)));
  }

  /**
   * Design a 2nd-order Butterworth bandpass biquad via bilinear transform
   * (constant 0 dB peak gain at centerFreq).
   * For cascaded 2-stage 1-octave bandpass, Q = 0.9102 gives exact -3 dB at octave edges.
   */
  function designBandpassBiquad(centerFreq, sampleRate, Q) {
    if (!Number.isFinite(centerFreq) || !Number.isFinite(sampleRate) || sampleRate <= 0) {
      return null;
    }
    if (centerFreq <= 0 || centerFreq >= sampleRate * 0.45) {
      return null;
    }
    var q = Number.isFinite(Q) && Q > 0 ? Q : Math.SQRT2;
    var w0 = (2 * Math.PI * centerFreq) / sampleRate;
    var sinW0 = Math.sin(w0);
    var cosW0 = Math.cos(w0);
    var alpha = sinW0 / (2 * q);
    var a0 = 1 + alpha;

    return {
      b0: alpha / a0,
      b1: 0,
      b2: -alpha / a0,
      a1: (-2 * cosW0) / a0,
      a2: (1 - alpha) / a0
    };
  }

  function applyBiquad(samples, coeff) {
    var out = new Float32Array(samples.length);
    if (!coeff) return out;
    var b0 = coeff.b0;
    var b1 = coeff.b1;
    var b2 = coeff.b2;
    var a1 = coeff.a1;
    var a2 = coeff.a2;

    var x1 = 0;
    var x2 = 0;
    var y1 = 0;
    var y2 = 0;

    for (var i = 0; i < samples.length; i++) {
      var x0 = samples[i];
      var y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      if (!Number.isFinite(y0)) y0 = 0;
      out[i] = y0;
      x2 = x1;
      x1 = x0;
      y2 = y1;
      y1 = y0;
    }
    return out;
  }

  /**
   * 1-octave bandpass filter (2 cascaded 2nd-order Butterworth biquad sections,
   * Q = 0.9102 per stage -> exact 1-octave -3 dB bandwidth and sharper out-of-band rejection).
   */
  function filterOctaveBand(samples, centerFreq, sampleRate) {
    var coeff = designBandpassBiquad(centerFreq, sampleRate, 0.9102);
    if (!coeff) return null;
    var stage1 = applyBiquad(samples, coeff);
    return applyBiquad(stage1, coeff);
  }

  function findPeakIndex(samples) {
    var peakIdx = 0;
    var peakAbs = 0;
    for (var i = 0; i < samples.length; i++) {
      var a = Math.abs(samples[i]);
      if (a > peakAbs) {
        peakAbs = a;
        peakIdx = i;
      }
    }
    return { index: peakIdx, amplitude: peakAbs };
  }

  function estimateNoiseAndSnr(postPeak, sampleRate) {
    var len = postPeak.length;
    if (len < 32) {
      return { peakPower: 0, noisePower: 0, snrDb: 0, noiseFloorDb: -100, truncIndex: len };
    }

    // Peak power over short 10ms window from onset
    var peakWin = Math.max(16, Math.min(len, Math.round(sampleRate * 0.01)));
    var peakSum = 0;
    for (var i = 0; i < peakWin; i++) {
      peakSum += postPeak[i] * postPeak[i];
    }
    var peakPower = peakSum / peakWin;
    if (peakPower <= 1e-14) {
      return { peakPower: 0, noisePower: 0, snrDb: 0, noiseFloorDb: -100, truncIndex: len };
    }

    // Noise floor power: minimum 50ms block mean squared power in the last 30% of postPeak
    var blockLen = Math.max(32, Math.min(Math.floor(len * 0.1), Math.round(sampleRate * 0.05)));
    var tailStart = Math.max(peakWin, Math.floor(len * 0.7));
    var minBlockPower = Infinity;

    for (var pos = tailStart; pos + blockLen <= len; pos += Math.max(1, Math.floor(blockLen / 2))) {
      var s = 0;
      for (var k = pos; k < pos + blockLen; k++) {
        s += postPeak[k] * postPeak[k];
      }
      var p = s / blockLen;
      if (p < minBlockPower) minBlockPower = p;
    }

    if (!Number.isFinite(minBlockPower)) {
      var fallbackStart = Math.floor(len * 0.9);
      var fs = 0;
      for (var f = fallbackStart; f < len; f++) fs += postPeak[f] * postPeak[f];
      minBlockPower = fs / Math.max(1, len - fallbackStart);
    }

    var noisePower = Math.max(0, minBlockPower);
    var snrRatio = peakPower / Math.max(noisePower, 1e-18);
    var snrDb = Math.max(0, Math.min(120, 10 * Math.log10(snrRatio)));
    var noiseFloorDb = noisePower <= 1e-10 ? -100 : Math.max(-100, Math.min(0, 10 * Math.log10(noisePower)));

    // Find truncation crosspoint when noise floor is non-negligible
    var truncIndex = len;
    if (snrDb < 60 && noisePower > 0) {
      var smoothWin = Math.max(32, Math.round(sampleRate * 0.02));
      var step = Math.max(16, Math.floor(smoothWin / 2));
      var crossThresh = noisePower * 2.5; // ~+4 dB above noise floor
      var minDropThresh = peakPower * 0.0316; // -15 dB below peak
      var minSamplesBeforeTrunc = Math.max(smoothWin, Math.round(sampleRate * 0.08));

      for (var idx = minSamplesBeforeTrunc; idx + smoothWin <= len; idx += step) {
        var bSum = 0;
        for (var j = idx; j < idx + smoothWin; j++) {
          bSum += postPeak[j] * postPeak[j];
        }
        var bPower = bSum / smoothWin;
        if (bPower <= crossThresh && bPower <= minDropThresh) {
          truncIndex = idx + Math.floor(smoothWin / 2);
          break;
        }
      }
    }

    return {
      peakPower: peakPower,
      noisePower: noisePower,
      snrDb: snrDb,
      noiseFloorDb: noiseFloorDb,
      truncIndex: Math.max(peakWin, Math.min(len, truncIndex))
    };
  }

  /**
   * Schroeder backward integration to compute Energy Decay Curve (EDC in dB).
   */
  function computeSchroederEdc(postPeak, sampleRate) {
    var stats = estimateNoiseAndSnr(postPeak, sampleRate);
    var nEnd = stats.truncIndex;
    if (nEnd < 32 || stats.peakPower <= 1e-14) {
      return {
        edcDb: new Float32Array(0),
        snrDb: 0,
        noiseFloorDb: -100,
        truncSec: 0
      };
    }

    var noiseSub = stats.snrDb < 60 ? stats.noisePower : 0;
    var edcLinear = new Float64Array(nEnd);
    var cumSum = 0;
    for (var i = nEnd - 1; i >= 0; i--) {
      var e = postPeak[i] * postPeak[i] - noiseSub;
      if (e > 0) cumSum += e;
      edcLinear[i] = cumSum;
    }

    var total = edcLinear[0];
    if (!Number.isFinite(total) || total <= 1e-18) {
      return {
        edcDb: new Float32Array(0),
        snrDb: 0,
        noiseFloorDb: stats.noiseFloorDb,
        truncSec: nEnd / sampleRate
      };
    }

    var edcDb = new Float32Array(nEnd);
    for (var k = 0; k < nEnd; k++) {
      var ratio = edcLinear[k] / total;
      edcDb[k] = ratio <= 1e-10 ? -100 : 10 * Math.log10(ratio);
    }

    return {
      edcDb: edcDb,
      snrDb: stats.snrDb,
      noiseFloorDb: stats.noiseFloorDb,
      truncSec: nEnd / sampleRate
    };
  }

  function linearRegressionDecay(edcDb, sampleRate, startDb, endDb) {
    if (!edcDb || edcDb.length < 16 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
      return { valid: false, rt60: null, slope: null, intercept: null, r2: null, tStart: null, tEnd: null };
    }

    var iStart = -1;
    var iEnd = -1;
    for (var i = 0; i < edcDb.length; i++) {
      if (iStart === -1 && edcDb[i] <= startDb) {
        iStart = i;
      }
      if (iStart !== -1 && edcDb[i] <= endDb) {
        iEnd = i;
        break;
      }
    }

    if (iStart === -1 || iEnd === -1 || iEnd - iStart < 5) {
      return { valid: false, rt60: null, slope: null, intercept: null, r2: null, tStart: null, tEnd: null };
    }

    var n = iEnd - iStart + 1;
    var sumX = 0;
    var sumY = 0;
    var sumXX = 0;
    var sumXY = 0;

    for (var k = iStart; k <= iEnd; k++) {
      var x = k / sampleRate;
      var y = edcDb[k];
      sumX += x;
      sumY += y;
      sumXX += x * x;
      sumXY += x * y;
    }

    var denom = n * sumXX - sumX * sumX;
    if (!Number.isFinite(denom) || Math.abs(denom) < 1e-18) {
      return { valid: false, rt60: null, slope: null, intercept: null, r2: null, tStart: null, tEnd: null };
    }

    var slope = (n * sumXY - sumX * sumY) / denom;
    var intercept = (sumY - slope * sumX) / n;

    if (!Number.isFinite(slope) || slope >= -1e-6) {
      return { valid: false, rt60: null, slope: null, intercept: null, r2: null, tStart: null, tEnd: null };
    }

    var meanY = sumY / n;
    var ssTot = 0;
    var ssRes = 0;
    for (var m = iStart; m <= iEnd; m++) {
      var xm = m / sampleRate;
      var ym = edcDb[m];
      var pred = slope * xm + intercept;
      var diffRes = ym - pred;
      var diffTot = ym - meanY;
      ssRes += diffRes * diffRes;
      ssTot += diffTot * diffTot;
    }

    var r2 = ssTot > 1e-18 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;
    var rt60 = -60 / slope;

    var valid = Number.isFinite(rt60) && rt60 >= LIMITS.MIN_RT60_SEC && rt60 <= LIMITS.MAX_RT60_SEC;

    return {
      valid: valid,
      rt60: valid ? rt60 : null,
      slope: slope,
      intercept: intercept,
      r2: r2,
      tStart: iStart / sampleRate,
      tEnd: iEnd / sampleRate
    };
  }

  function downsampleEdc(edcDb, sampleRate, maxPoints) {
    var limit = maxPoints || 180;
    if (!edcDb || edcDb.length === 0) return [];
    var len = edcDb.length;
    var step = Math.max(1, Math.floor(len / limit));
    var pts = [];
    for (var i = 0; i < len; i += step) {
      pts.push({
        t: Math.round((i / sampleRate) * 10000) / 10000,
        db: Math.round(edcDb[i] * 100) / 100
      });
    }
    if (len - 1 > 0 && (len - 1) % step !== 0) {
      pts.push({
        t: Math.round(((len - 1) / sampleRate) * 10000) / 10000,
        db: Math.round(edcDb[len - 1] * 100) / 100
      });
    }
    return pts;
  }

  function classifyConfidence(valid, r2, snrDb, clipped) {
    if (!valid || !Number.isFinite(r2) || !Number.isFinite(snrDb)) {
      return 'invalid';
    }
    if (snrDb < LIMITS.MIN_VALID_SNR_DB || r2 < LIMITS.MIN_VALID_R2) {
      return 'invalid';
    }
    if (!clipped && r2 >= LIMITS.GOOD_R2 && snrDb >= LIMITS.GOOD_SNR_DB) {
      return 'good';
    }
    return 'warn';
  }

  function analyzeBandSignal(samples, sampleRate, peakIndex, clipped) {
    var postPeak = samples.subarray(peakIndex);
    var edcRes = computeSchroederEdc(postPeak, sampleRate);

    if (edcRes.edcDb.length < 32) {
      return {
        valid: false,
        rt60: null,
        t20: null,
        t30: null,
        methodUsed: null,
        slope: null,
        intercept: null,
        r2: null,
        snrDb: Math.round(edcRes.snrDb * 10) / 10,
        confidence: 'invalid',
        edcPoints: [],
        regLine: []
      };
    }

    var t20Fit = linearRegressionDecay(edcRes.edcDb, sampleRate, -5, -25);
    var t30Fit = edcRes.snrDb >= LIMITS.T30_MIN_SNR_DB
      ? linearRegressionDecay(edcRes.edcDb, sampleRate, -5, -35)
      : { valid: false, rt60: null, r2: null };

    var chosen = t20Fit;
    var methodUsed = 'T20';
    if (t30Fit.valid && t30Fit.r2 >= 0.90) {
      chosen = t30Fit;
      methodUsed = 'T30';
    } else if (!t20Fit.valid && t30Fit.valid) {
      chosen = t30Fit;
      methodUsed = 'T30';
    }

    var confidence = classifyConfidence(chosen.valid, chosen.r2, edcRes.snrDb, clipped);
    var usable = chosen.valid && confidence !== 'invalid';

    var regLine = [];
    if (chosen.valid && Number.isFinite(chosen.slope) && Number.isFinite(chosen.intercept)) {
      var t0 = Math.max(0, chosen.tStart);
      var t1 = Math.max(t0, chosen.tEnd);
      regLine = [
        { t: Math.round(t0 * 10000) / 10000, db: Math.round((chosen.slope * t0 + chosen.intercept) * 100) / 100 },
        { t: Math.round(t1 * 10000) / 10000, db: Math.round((chosen.slope * t1 + chosen.intercept) * 100) / 100 }
      ];
    }

    return {
      valid: usable,
      rt60: usable ? Math.round(chosen.rt60 * 1000) / 1000 : null,
      t20: t20Fit.valid ? Math.round(t20Fit.rt60 * 1000) / 1000 : null,
      t30: t30Fit.valid ? Math.round(t30Fit.rt60 * 1000) / 1000 : null,
      methodUsed: usable ? methodUsed : null,
      slope: chosen.valid ? Math.round(chosen.slope * 100) / 100 : null,
      intercept: chosen.valid ? Math.round(chosen.intercept * 100) / 100 : null,
      r2: chosen.valid ? Math.round(chosen.r2 * 10000) / 10000 : null,
      snrDb: Math.round(edcRes.snrDb * 10) / 10,
      confidence: confidence,
      edcPoints: downsampleEdc(edcRes.edcDb, sampleRate, 160),
      regLine: regLine
    };
  }

  /**
   * Iterative in-place Radix-2 Cooley-Tukey FFT.
   */
  function fftRadix2(re, im) {
    var n = re.length;
    if (n <= 1 || (n & (n - 1)) !== 0) {
      throw new Error('FFT size must be a power of 2');
    }

    // Bit-reversal permutation
    var j = 0;
    for (var i = 1; i < n; i++) {
      var bit = n >> 1;
      while (j & bit) {
        j ^= bit;
        bit >>= 1;
      }
      j ^= bit;
      if (i < j) {
        var tr = re[i]; re[i] = re[j]; re[j] = tr;
        var ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }

    for (var len = 2; len <= n; len <<= 1) {
      var ang = (-2 * Math.PI) / len;
      var wLenRe = Math.cos(ang);
      var wLenIm = Math.sin(ang);
      var half = len >> 1;
      for (var start = 0; start < n; start += len) {
        var wRe = 1;
        var wIm = 0;
        for (var k = 0; k < half; k++) {
          var uRe = re[start + k];
          var uIm = im[start + k];
          var vRe = re[start + k + half] * wRe - im[start + k + half] * wIm;
          var vIm = re[start + k + half] * wIm + im[start + k + half] * wRe;

          re[start + k] = uRe + vRe;
          im[start + k] = uIm + vIm;
          re[start + k + half] = uRe - vRe;
          im[start + k + half] = uIm - vIm;

          var nextWRe = wRe * wLenRe - wIm * wLenIm;
          wIm = wRe * wLenIm + wIm * wLenRe;
          wRe = nextWRe;
        }
      }
    }
  }

  function computeSpectrum(samples, sampleRate, fftSize) {
    var clean = sanitizeSamples(samples);
    if (!clean.length || !Number.isFinite(sampleRate) || sampleRate <= 0) {
      return { frequencies: [], magnitudeDb: [], thirdOctave: [], peakFreq: 0, peakDb: -100 };
    }

    var n = fftSize || LIMITS.FFT_SIZE || 4096;
    // Ensure power of 2
    var p = 256;
    while (p < n && p < 16384) p <<= 1;
    n = p;

    var re = new Float64Array(n);
    var im = new Float64Array(n);
    var copyLen = Math.min(clean.length, n);
    var denom = Math.max(1, copyLen - 1);

    // Apply Hann window
    for (var i = 0; i < copyLen; i++) {
      var win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / denom));
      re[i] = clean[i] * win;
    }

    fftRadix2(re, im);

    var bins = n >> 1;
    var frequencies = new Array(bins);
    var magnitudeDb = new Array(bins);
    var powers = new Float64Array(bins);
    var peakFreq = 0;
    var peakDb = -100;
    var norm = n * 0.25; // Hann window coherent gain compensation

    for (var b = 0; b < bins; b++) {
      var freq = (b * sampleRate) / n;
      var mag = Math.sqrt(re[b] * re[b] + im[b] * im[b]) / norm;
      var db = mag <= 1e-5 ? -100 : Math.max(-100, Math.min(0, 20 * Math.log10(mag)));
      frequencies[b] = freq;
      magnitudeDb[b] = Math.round(db * 10) / 10;
      powers[b] = mag * mag;
      if (b > 0 && db > peakDb) {
        peakDb = db;
        peakFreq = freq;
      }
    }

    var nyquist = sampleRate / 2;
    var factor = Math.pow(2, 1 / 6); // 1/3 octave half-bandwidth factor
    var thirdOctave = [];
    var bands = LIMITS.THIRD_OCTAVE_BANDS || [];

    for (var t = 0; t < bands.length; t++) {
      var fc = bands[t];
      if (fc * factor >= nyquist) continue;
      var fLow = fc / factor;
      var fHigh = fc * factor;
      var bLow = Math.max(1, Math.floor((fLow * n) / sampleRate));
      var bHigh = Math.min(bins - 1, Math.ceil((fHigh * n) / sampleRate));
      var sumP = 0;
      var count = 0;
      for (var k = bLow; k <= bHigh; k++) {
        sumP += powers[k];
        count++;
      }
      var bandDb = count > 0 && sumP > 1e-10
        ? Math.max(-100, Math.min(0, 10 * Math.log10(sumP)))
        : -100;
      thirdOctave.push({
        freq: fc,
        db: Math.round(bandDb * 10) / 10
      });
    }

    return {
      frequencies: frequencies,
      magnitudeDb: magnitudeDb,
      thirdOctave: thirdOctave,
      peakFreq: Math.round(peakFreq * 10) / 10,
      peakDb: Math.round(peakDb * 10) / 10
    };
  }

  function downsampleWaveform(samples, sampleRate, maxPoints) {
    var limit = maxPoints || 200;
    if (!samples || !samples.length) return [];
    var step = Math.max(1, Math.floor(samples.length / limit));
    var out = [];
    for (var i = 0; i < samples.length; i += step) {
      var peak = 0;
      var end = Math.min(samples.length, i + step);
      for (var j = i; j < end; j++) {
        var v = samples[j];
        if (Math.abs(v) > Math.abs(peak)) peak = v;
      }
      out.push({
        t: Math.round((i / sampleRate) * 10000) / 10000,
        amp: Math.round(peak * 10000) / 10000
      });
    }
    return out;
  }

  function evaluateRoomRt60(rt60, presetId) {
    var preset = (LIMITS.ROOM_PRESETS && LIMITS.ROOM_PRESETS[presetId]) || null;
    if (!preset || !Number.isFinite(rt60)) {
      return { status: 'unknown', presetId: presetId || null, minRt60: null, maxRt60: null };
    }
    if (rt60 < preset.minRt60) {
      return { status: 'dry', presetId: preset.id, minRt60: preset.minRt60, maxRt60: preset.maxRt60 };
    }
    if (rt60 > preset.maxRt60) {
      return { status: 'reverberant', presetId: preset.id, minRt60: preset.minRt60, maxRt60: preset.maxRt60 };
    }
    return { status: 'optimal', presetId: preset.id, minRt60: preset.minRt60, maxRt60: preset.maxRt60 };
  }

  /**
   * Main pure DSP analyzer for a captured room impulse response.
   */
  function analyzeImpulseResponse(rawSamples, sampleRate, options) {
    var opts = options || {};
    if (!Number.isFinite(sampleRate) || sampleRate < LIMITS.MIN_SAMPLE_RATE || sampleRate > LIMITS.MAX_SAMPLE_RATE) {
      return { valid: false, error: 'INVALID_SAMPLE_RATE' };
    }

    var samples = sanitizeSamples(rawSamples);
    if (samples.length < LIMITS.MIN_SAMPLES) {
      return { valid: false, error: 'TOO_SHORT' };
    }

    var peak = findPeakIndex(samples);
    if (peak.amplitude < 1e-4) {
      return { valid: false, error: 'SILENT_SIGNAL' };
    }

    var clipInfo = detectClipping(samples);
    var preTriggerNoiseDb = peak.index > 256
      ? computeRmsDbfs(samples, 0, Math.max(128, peak.index - Math.round(sampleRate * 0.01)))
      : computeRmsDbfs(samples, Math.floor(samples.length * 0.85), samples.length);

    var broadband = analyzeBandSignal(samples, sampleRate, peak.index, clipInfo.clipped);

    var octaveBands = opts.bands || LIMITS.OCTAVE_BANDS;
    var nyquist = sampleRate / 2;
    var bands = [];
    for (var i = 0; i < octaveBands.length; i++) {
      var fc = octaveBands[i];
      if (fc * 1.45 >= nyquist) {
        bands.push({
          freq: fc,
          supported: false,
          valid: false,
          rt60: null,
          t20: null,
          t30: null,
          r2: null,
          snrDb: 0,
          confidence: 'invalid',
          edcPoints: [],
          regLine: []
        });
        continue;
      }
      var filtered = filterOctaveBand(samples, fc, sampleRate);
      var bandPeak = findPeakIndex(filtered);
      // Use bandPeak if near global peak (within 60ms), else global peak
      var usePeak = Math.abs(bandPeak.index - peak.index) <= Math.round(sampleRate * 0.06)
        ? bandPeak.index
        : peak.index;
      var res = analyzeBandSignal(filtered, sampleRate, usePeak, clipInfo.clipped);
      bands.push(Object.assign({ freq: fc, supported: true }, res));
    }

    // Mid-frequency average (500 Hz & 1000 Hz)
    var midVals = [];
    for (var m = 0; m < bands.length; m++) {
      if ((bands[m].freq === 500 || bands[m].freq === 1000) && bands[m].valid && Number.isFinite(bands[m].rt60)) {
        midVals.push(bands[m].rt60);
      }
    }
    var midFreqRt60 = midVals.length > 0
      ? Math.round((midVals.reduce(function (a, b) { return a + b; }, 0) / midVals.length) * 1000) / 1000
      : null;

    var representativeRt60 = midFreqRt60 !== null ? midFreqRt60 : broadband.rt60;
    var validBandCount = bands.filter(function (b) { return b.valid; }).length;
    var overallValid = Boolean(broadband.valid || validBandCount > 0);

    var overallConfidence = broadband.confidence;
    if (overallConfidence === 'invalid' && validBandCount > 0) {
      overallConfidence = 'warn';
    }

    // Compute FFT spectrum from a window starting at peak
    var specStart = Math.max(0, peak.index);
    var specSlice = samples.subarray(specStart, Math.min(samples.length, specStart + (LIMITS.FFT_SIZE || 4096)));
    var spectrum = computeSpectrum(specSlice, sampleRate, LIMITS.FFT_SIZE || 4096);

    var waveformPreview = downsampleWaveform(samples, sampleRate, 200);

    return {
      valid: overallValid,
      error: overallValid ? null : (broadband.snrDb < LIMITS.MIN_VALID_SNR_DB ? 'LOW_SNR' : 'ANALYSIS_FAILED'),
      sampleRate: sampleRate,
      durationSec: Math.round((samples.length / sampleRate) * 1000) / 1000,
      peakIndex: peak.index,
      peakAmplitude: Math.round(peak.amplitude * 10000) / 10000,
      clipped: clipInfo.clipped,
      clipCount: clipInfo.clipCount,
      noiseFloorDb: Math.round(preTriggerNoiseDb * 10) / 10,
      snrDb: broadband.snrDb,
      representativeRt60: representativeRt60,
      midFreqRt60: midFreqRt60,
      overallConfidence: overallConfidence,
      broadband: broadband,
      bands: bands,
      spectrum: spectrum,
      waveformPreview: waveformPreview
    };
  }

  /**
   * Deterministic PRNG (Mulberry32) for reproducible demo impulses & tests.
   */
  function createPrng(seed) {
    var a = (seed >>> 0) || 123456789;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Generate a realistic synthetic room impulse response for Demo Mode & verification.
   * Uses band-dependent decay times (longer at low frequencies, shorter at high frequencies)
   * with a crisp onset and subtle background noise floor.
   */
  function generateDemoImpulse(options) {
    var opts = options || {};
    var sampleRate = opts.sampleRate || 48000;
    var durationSec = opts.durationSec || 3.0;
    var baseRt60 = Number.isFinite(opts.baseRt60) ? opts.baseRt60 : 0.68;
    var preTriggerSec = Number.isFinite(opts.preTriggerSec) ? opts.preTriggerSec : 0.15;
    var noiseLevel = Number.isFinite(opts.noiseLevel) ? opts.noiseLevel : 0.0004; // ~ -68 dBFS
    var seed = opts.seed !== undefined ? opts.seed : 20260401;

    var rand = createPrng(seed);
    var totalSamples = Math.min(LIMITS.MAX_SAMPLES, Math.round(sampleRate * durationSec));
    var onsetIndex = Math.min(totalSamples - 1, Math.round(sampleRate * preTriggerSec));
    var out = new Float32Array(totalSamples);

    // Realistic octave-band RT60 profile relative to baseRt60
    var bandFactors = [
      { freq: 125, rt60: baseRt60 * 1.25, gain: 0.32 },
      { freq: 250, rt60: baseRt60 * 1.12, gain: 0.36 },
      { freq: 500, rt60: baseRt60 * 1.03, gain: 0.42 },
      { freq: 1000, rt60: baseRt60 * 0.97, gain: 0.40 },
      { freq: 2000, rt60: baseRt60 * 0.86, gain: 0.32 },
      { freq: 4000, rt60: baseRt60 * 0.72, gain: 0.24 }
    ];

    // Generate dense random noise excitation once, then filter per band and apply band decay
    var decayLen = totalSamples - onsetIndex;
    var whiteNoise = new Float32Array(decayLen);
    for (var i = 0; i < decayLen; i++) {
      whiteNoise[i] = rand() * 2 - 1;
    }

    for (var b = 0; b < bandFactors.length; b++) {
      var bf = bandFactors[b];
      if (bf.freq * 1.45 >= sampleRate / 2) continue;
      var bandNoise = filterOctaveBand(whiteNoise, bf.freq, sampleRate);
      if (!bandNoise) continue;
      var decayRate = 6.907755278982137 / Math.max(0.1, bf.rt60);
      for (var k = 0; k < decayLen; k++) {
        var t = k / sampleRate;
        var env = Math.exp(-decayRate * t);
        out[onsetIndex + k] += bandNoise[k] * env * bf.gain;
      }
    }

    // Normalize peak to ~0.82 (clean headroom without clipping)
    var maxAbs = 0;
    for (var n = onsetIndex; n < totalSamples; n++) {
      var a = Math.abs(out[n]);
      if (a > maxAbs) maxAbs = a;
    }
    if (maxAbs > 1e-6) {
      var scale = 0.82 / maxAbs;
      for (var s = onsetIndex; s < totalSamples; s++) {
        out[s] *= scale;
      }
    }

    // Add subtle steady background noise floor across entire buffer
    if (noiseLevel > 0) {
      for (var r = 0; r < totalSamples; r++) {
        out[r] += (rand() * 2 - 1) * noiseLevel;
      }
    }

    return {
      samples: out,
      sampleRate: sampleRate,
      durationSec: durationSec,
      baseRt60: baseRt60,
      bandTargets: bandFactors.map(function (bf) {
        return { freq: bf.freq, rt60: Math.round(bf.rt60 * 1000) / 1000 };
      })
    };
  }

  var api = {
    sanitizeSamples: sanitizeSamples,
    detectClipping: detectClipping,
    computeRmsDbfs: computeRmsDbfs,
    designBandpassBiquad: designBandpassBiquad,
    applyBiquad: applyBiquad,
    filterOctaveBand: filterOctaveBand,
    findPeakIndex: findPeakIndex,
    computeSchroederEdc: computeSchroederEdc,
    linearRegressionDecay: linearRegressionDecay,
    fftRadix2: fftRadix2,
    computeSpectrum: computeSpectrum,
    evaluateRoomRt60: evaluateRoomRt60,
    analyzeImpulseResponse: analyzeImpulseResponse,
    generateDemoImpulse: generateDemoImpulse
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.RT60Analysis = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
