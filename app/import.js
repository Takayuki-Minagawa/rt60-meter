(function (global) {
  'use strict';

  function sanitizeNumber(v, fallback) {
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  }

  function sanitizeBand(b) {
    if (!b || typeof b !== 'object') return null;
    var edcPoints = Array.isArray(b.edcPoints)
      ? b.edcPoints
        .filter(function (p) { return p && Number.isFinite(p.t) && Number.isFinite(p.db); })
        .slice(0, 500)
        .map(function (p) { return { t: p.t, db: p.db }; })
      : [];
    var regLine = Array.isArray(b.regLine)
      ? b.regLine
        .filter(function (p) { return p && Number.isFinite(p.t) && Number.isFinite(p.db); })
        .slice(0, 10)
        .map(function (p) { return { t: p.t, db: p.db }; })
      : [];

    return {
      freq: sanitizeNumber(b.freq, null),
      supported: b.supported !== false,
      valid: Boolean(b.valid),
      rt60: sanitizeNumber(b.rt60, null),
      t20: sanitizeNumber(b.t20, null),
      t30: sanitizeNumber(b.t30, null),
      methodUsed: typeof b.methodUsed === 'string' ? b.methodUsed : null,
      slope: sanitizeNumber(b.slope, null),
      intercept: sanitizeNumber(b.intercept, null),
      r2: sanitizeNumber(b.r2, null),
      snrDb: sanitizeNumber(b.snrDb, 0),
      confidence: typeof b.confidence === 'string' ? b.confidence : 'invalid',
      edcPoints: edcPoints,
      regLine: regLine
    };
  }

  function parseImportJson(raw) {
    try {
      var parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'INVALID_JSON' };
      }
      if (parsed.app && parsed.app !== 'Room-Acoustics-RT60') {
        return { ok: false, error: 'UNSUPPORTED_APP' };
      }

      var res = parsed.result;
      if (!res || typeof res !== 'object' || !Array.isArray(res.bands)) {
        return { ok: false, error: 'MISSING_RESULT' };
      }

      var bands = res.bands.map(sanitizeBand).filter(Boolean);
      var broadband = sanitizeBand(res.broadband) || {
        valid: false,
        rt60: null,
        t20: null,
        t30: null,
        methodUsed: null,
        r2: null,
        snrDb: 0,
        confidence: 'invalid',
        edcPoints: [],
        regLine: []
      };

      var thirdOctave = (res.spectrum && Array.isArray(res.spectrum.thirdOctave))
        ? res.spectrum.thirdOctave
          .filter(function (p) { return p && Number.isFinite(p.freq) && Number.isFinite(p.db); })
          .slice(0, 64)
          .map(function (p) { return { freq: p.freq, db: p.db }; })
        : [];

      var waveformPreview = Array.isArray(res.waveformPreview)
        ? res.waveformPreview
          .filter(function (p) { return p && Number.isFinite(p.t) && Number.isFinite(p.amp); })
          .slice(0, 500)
          .map(function (p) { return { t: p.t, amp: p.amp }; })
        : [];

      var restoredResult = {
        valid: Boolean(res.valid),
        sampleRate: sanitizeNumber(res.sampleRate, 48000),
        durationSec: sanitizeNumber(res.durationSec, 0),
        peakIndex: sanitizeNumber(res.peakIndex, 0),
        peakAmplitude: sanitizeNumber(res.peakAmplitude, 0),
        clipped: Boolean(res.clipped),
        clipCount: sanitizeNumber(res.clipCount, 0),
        noiseFloorDb: sanitizeNumber(res.noiseFloorDb, -100),
        snrDb: sanitizeNumber(res.snrDb, 0),
        representativeRt60: sanitizeNumber(res.representativeRt60, null),
        midFreqRt60: sanitizeNumber(res.midFreqRt60, null),
        overallConfidence: typeof res.overallConfidence === 'string' ? res.overallConfidence : 'invalid',
        broadband: broadband,
        bands: bands,
        spectrum: {
          thirdOctave: thirdOctave,
          peakFreq: sanitizeNumber(res.spectrum && res.spectrum.peakFreq, 0),
          peakDb: sanitizeNumber(res.spectrum && res.spectrum.peakDb, -100)
        },
        waveformPreview: waveformPreview
      };

      var m = parsed.meta || {};
      var meta = {
        measuredAt: typeof m.measuredAt === 'string' ? m.measuredAt : (parsed.exportedAt || new Date().toISOString()),
        source: typeof m.source === 'string' ? m.source : 'imported',
        roomPreset: typeof m.roomPreset === 'string' ? m.roomPreset : 'meeting',
        note: typeof m.note === 'string' ? m.note : ''
      };

      return { ok: true, result: restoredResult, meta: meta };
    } catch (_err) {
      return { ok: false, error: 'PARSE_ERROR' };
    }
  }

  async function parseImportZip(input, JSZipCtor) {
    var Zip = JSZipCtor || (typeof global !== 'undefined' ? global.JSZip : null);
    if (!Zip) {
      return { ok: false, error: 'JSZIP_UNAVAILABLE' };
    }
    try {
      var loaded = await Zip.loadAsync(input);
      var jsonFile = loaded.file('rt60-data.json');
      if (!jsonFile) {
        var names = Object.keys(loaded.files || {}).filter(function (n) {
          return n.toLowerCase().endsWith('.json') && !loaded.files[n].dir;
        });
        if (names.length > 0) jsonFile = loaded.file(names[0]);
      }
      if (!jsonFile) {
        return { ok: false, error: 'JSON_NOT_FOUND_IN_ZIP' };
      }
      var text = await jsonFile.async('string');
      return parseImportJson(text);
    } catch (_err) {
      return { ok: false, error: 'ZIP_PARSE_ERROR' };
    }
  }

  var api = {
    parseImportJson: parseImportJson,
    parseImportZip: parseImportZip
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.RT60Import = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
