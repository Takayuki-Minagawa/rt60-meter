(function (global) {
  'use strict';

  var LIMITS = (typeof module !== 'undefined' && module.exports)
    ? require('./limits.js')
    : (global.RT60Limits || { APP_VERSION: '0.1.0' });

  function escapeCsvCell(val) {
    if (val === null || val === undefined) return '';
    var s = String(val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function formatTimestampSlug(isoString) {
    var d = isoString ? new Date(isoString) : new Date();
    if (Number.isNaN(d.getTime())) d = new Date();
    function pad(n) { return String(n).padStart(2, '0'); }
    return (
      d.getFullYear() +
      pad(d.getMonth() + 1) +
      pad(d.getDate()) + '-' +
      pad(d.getHours()) +
      pad(d.getMinutes()) +
      pad(d.getSeconds())
    );
  }

  function buildExportJson(result, meta) {
    if (!result || typeof result !== 'object') {
      throw new Error('INVALID_RESULT');
    }
    var m = meta || {};
    var exportedAt = m.exportedAt || new Date().toISOString();

    return {
      schemaVersion: '1.0',
      app: 'Room-Acoustics-RT60',
      appVersion: LIMITS.APP_VERSION || '0.1.0',
      exportedAt: exportedAt,
      meta: {
        measuredAt: m.measuredAt || exportedAt,
        source: m.source || 'microphone',
        roomPreset: m.roomPreset || 'meeting',
        note: m.note || ''
      },
      result: {
        valid: Boolean(result.valid),
        sampleRate: result.sampleRate,
        durationSec: result.durationSec,
        peakIndex: result.peakIndex,
        peakAmplitude: result.peakAmplitude,
        clipped: Boolean(result.clipped),
        clipCount: result.clipCount || 0,
        noiseFloorDb: result.noiseFloorDb,
        snrDb: result.snrDb,
        representativeRt60: result.representativeRt60,
        midFreqRt60: result.midFreqRt60,
        overallConfidence: result.overallConfidence,
        broadband: result.broadband,
        bands: Array.isArray(result.bands) ? result.bands : [],
        spectrum: result.spectrum || { thirdOctave: [], peakFreq: 0, peakDb: -100 },
        waveformPreview: Array.isArray(result.waveformPreview) ? result.waveformPreview : []
      }
    };
  }

  function buildCsv(result, meta) {
    if (!result || typeof result !== 'object') {
      throw new Error('INVALID_RESULT');
    }
    var m = meta || {};
    var lines = [];
    lines.push('# Room Acoustics RT60 Analyzer v' + (LIMITS.APP_VERSION || '0.1.0'));
    lines.push('# MeasuredAt,' + escapeCsvCell(m.measuredAt || new Date().toISOString()));
    lines.push('# Source,' + escapeCsvCell(m.source || 'microphone'));
    lines.push('# RoomPreset,' + escapeCsvCell(m.roomPreset || 'meeting'));
    lines.push('# SampleRateHz,' + escapeCsvCell(result.sampleRate));
    lines.push('# RepresentativeRT60_s,' + escapeCsvCell(result.representativeRt60));
    lines.push('# MidFreqRT60_500_1k_s,' + escapeCsvCell(result.midFreqRt60));
    lines.push('# SNR_dB,' + escapeCsvCell(result.snrDb));
    lines.push('# Confidence,' + escapeCsvCell(result.overallConfidence));
    lines.push('');

    lines.push('band_hz,rt60_s,t20_s,t30_s,method,r2,snr_db,confidence');
    if (result.broadband) {
      var bb = result.broadband;
      lines.push([
        'broadband',
        bb.rt60,
        bb.t20,
        bb.t30,
        bb.methodUsed,
        bb.r2,
        bb.snrDb,
        bb.confidence
      ].map(escapeCsvCell).join(','));
    }

    var bands = Array.isArray(result.bands) ? result.bands : [];
    for (var i = 0; i < bands.length; i++) {
      var b = bands[i];
      lines.push([
        b.freq,
        b.rt60,
        b.t20,
        b.t30,
        b.methodUsed,
        b.r2,
        b.snrDb,
        b.confidence
      ].map(escapeCsvCell).join(','));
    }

    if (result.broadband && Array.isArray(result.broadband.edcPoints) && result.broadband.edcPoints.length > 0) {
      lines.push('');
      lines.push('broadband_edc_time_s,broadband_edc_db');
      var pts = result.broadband.edcPoints;
      for (var k = 0; k < pts.length; k++) {
        lines.push(escapeCsvCell(pts[k].t) + ',' + escapeCsvCell(pts[k].db));
      }
    }

    return lines.join('\r\n') + '\r\n';
  }

  function dataUrlToBase64(dataUrl) {
    if (typeof dataUrl !== 'string') return null;
    var idx = dataUrl.indexOf(',');
    if (idx === -1) return null;
    return dataUrl.slice(idx + 1);
  }

  async function buildZipBlob(result, meta, pngDataUrl, JSZipCtor) {
    var Zip = JSZipCtor || (typeof global !== 'undefined' ? global.JSZip : null);
    if (!Zip) {
      throw new Error('JSZIP_UNAVAILABLE');
    }
    var zip = new Zip();
    var jsonPayload = buildExportJson(result, meta);
    var csvText = buildCsv(result, meta);

    zip.file('rt60-data.json', JSON.stringify(jsonPayload, null, 2));
    zip.file('rt60-summary.csv', csvText);

    var pngBase64 = dataUrlToBase64(pngDataUrl);
    if (pngBase64) {
      zip.file('rt60-chart.png', pngBase64, { base64: true });
    }

    return zip.generateAsync({ type: 'blob' });
  }

  function triggerDownload(blobOrText, filename, mimeType) {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
    var blob = blobOrText instanceof Blob
      ? blobOrText
      : new Blob([blobOrText], { type: mimeType || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      try { URL.revokeObjectURL(url); } catch (_e) {}
    }, 1000);
    return true;
  }

  function downloadDataUrl(dataUrl, filename) {
    if (typeof document === 'undefined' || !dataUrl) return false;
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  }

  async function shareBundle(blob, filename, title, text) {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof File === 'undefined') {
      return false;
    }
    try {
      var file = new File([blob], filename, { type: blob.type || 'application/zip' });
      if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
        return false;
      }
      await navigator.share({ title: title, text: text, files: [file] });
      return true;
    } catch (_err) {
      return false;
    }
  }

  var api = {
    formatTimestampSlug: formatTimestampSlug,
    buildExportJson: buildExportJson,
    buildCsv: buildCsv,
    buildZipBlob: buildZipBlob,
    triggerDownload: triggerDownload,
    downloadDataUrl: downloadDataUrl,
    shareBundle: shareBundle
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.RT60Export = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
