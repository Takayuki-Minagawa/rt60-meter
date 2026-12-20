'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Analysis = require('../app/analysis.js');
const Exporter = require('../app/export.js');
const Importer = require('../app/import.js');

test('Export JSON -> Import JSON roundtrip preserves RT60, bands, EDC, and metadata', () => {
  const demo = Analysis.generateDemoImpulse({ sampleRate: 48000, durationSec: 3.0, baseRt60: 0.65, seed: 7 });
  const result = Analysis.analyzeImpulseResponse(demo.samples, demo.sampleRate);
  const meta = {
    measuredAt: '2026-04-01T12:00:00.000Z',
    source: 'demo',
    roomPreset: 'classroom',
    note: 'Roundtrip test'
  };

  const exportedObj = Exporter.buildExportJson(result, meta);
  const jsonStr = JSON.stringify(exportedObj);
  const imported = Importer.parseImportJson(jsonStr);

  assert.equal(imported.ok, true);
  assert.equal(imported.meta.roomPreset, 'classroom');
  assert.equal(imported.result.representativeRt60, result.representativeRt60);
  assert.equal(imported.result.midFreqRt60, result.midFreqRt60);
  assert.equal(imported.result.bands.length, result.bands.length);
  assert.equal(imported.result.broadband.edcPoints.length, result.broadband.edcPoints.length);
  assert.equal(imported.result.spectrum.thirdOctave.length, result.spectrum.thirdOctave.length);
});

test('buildCsv outputs header metadata, octave-band table, and EDC curve rows', () => {
  const demo = Analysis.generateDemoImpulse({ sampleRate: 48000, durationSec: 2.5, baseRt60: 0.6, seed: 9 });
  const result = Analysis.analyzeImpulseResponse(demo.samples, demo.sampleRate);
  const csv = Exporter.buildCsv(result, { roomPreset: 'living', source: 'demo' });

  assert.match(csv, /# Room Acoustics RT60 Analyzer/);
  assert.match(csv, /band_hz,rt60_s,t20_s,t30_s,method,r2,snr_db,confidence/);
  assert.match(csv, /broadband,/);
  assert.match(csv, /1000,/);
  assert.match(csv, /broadband_edc_time_s,broadband_edc_db/);
});

test('Export ZIP -> Import ZIP roundtrip with mock JSZip', async () => {
  const demo = Analysis.generateDemoImpulse({ sampleRate: 48000, durationSec: 2.5, baseRt60: 0.72, seed: 11 });
  const result = Analysis.analyzeImpulseResponse(demo.samples, demo.sampleRate);
  const meta = { measuredAt: '2026-04-01T12:30:00.000Z', source: 'demo', roomPreset: 'hall' };

  class MockJSZip {
    constructor() {
      this._files = new Map();
    }
    file(name, content) {
      this._files.set(name, content);
    }
    async generateAsync() {
      return this._files;
    }
    static async loadAsync(mapInput) {
      const filesObj = {};
      for (const [k, v] of mapInput.entries()) {
        filesObj[k] = { dir: false, async: async () => v };
      }
      return {
        files: filesObj,
        file: (name) => filesObj[name] || null
      };
    }
  }

  const fakePng = 'data:image/png;base64,iVBORw0KGgo=';
  const zipBundle = await Exporter.buildZipBlob(result, meta, fakePng, MockJSZip);
  assert.equal(zipBundle.has('rt60-data.json'), true);
  assert.equal(zipBundle.has('rt60-summary.csv'), true);
  assert.equal(zipBundle.has('rt60-chart.png'), true);

  const restored = await Importer.parseImportZip(zipBundle, MockJSZip);
  assert.equal(restored.ok, true);
  assert.equal(restored.meta.roomPreset, 'hall');
  assert.equal(restored.result.midFreqRt60, result.midFreqRt60);
});

test('parseImportJson safely rejects malformed or foreign JSON', () => {
  assert.equal(Importer.parseImportJson('{bad json').ok, false);
  assert.equal(Importer.parseImportJson(JSON.stringify({ app: 'Other-App', result: { bands: [] } })).ok, false);
  assert.equal(Importer.parseImportJson(JSON.stringify({ app: 'Room-Acoustics-RT60' })).ok, false);
});
