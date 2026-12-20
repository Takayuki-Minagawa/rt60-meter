'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const App = require('../app/app.js');

const ROOT = path.resolve(__dirname, '..');

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('app/index.html loads Chart.js v4.5.1 and JSZip v3.10.1 with verified SRI hashes', () => {
  const html = read('app/index.html');

  assert.match(
    html,
    /src="https:\/\/cdn\.jsdelivr\.net\/npm\/chart\.js@4\.5\.1\/dist\/chart\.umd\.min\.js"[^>]*integrity="sha384-jb8JQMbMoBUzgWatfe6COACi2ljcDdZQ2OxczGA3bGNeWe\+6DChMTBJemed7ZnvJ"[^>]*crossorigin="anonymous"[^>]*referrerpolicy="no-referrer"/
  );
  assert.match(
    html,
    /src="https:\/\/cdn\.jsdelivr\.net\/npm\/jszip@3\.10\.1\/dist\/jszip\.min\.js"[^>]*integrity="sha384-\+mbV2IY1Zk\/X1p\/nWllGySJSUN8uMs\+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG"[^>]*crossorigin="anonymous"[^>]*referrerpolicy="no-referrer"/
  );
});

test('index.html and app/index.html contain required DOM IDs, a11y attributes, and legal links', () => {
  const topHtml = read('index.html');
  for (const id of ['consentCheck', 'startDiagBtn', 'proceedAppBtn', 'viewerModeBtn', 'diagStatus', 'langToggle', 'themeToggle']) {
    assert.match(topHtml, new RegExp(`id="${id}"`), `index.html missing #${id}`);
  }
  assert.match(topHtml, /href="\.\/legal\/terms\.html"/);
  assert.match(topHtml, /href="\.\/legal\/privacy\.html"/);
  assert.match(topHtml, /role="status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/);

  const appHtml = read('app/index.html');
  for (const id of [
    'helpModal', 'helpBtn', 'closeHelpBtn', 'langToggle', 'themeToggle',
    'roomPresetSelect', 'startMeasureBtn', 'demoMeasureBtn', 'statusBanner',
    'kpiRt60', 'kpiMidRt60', 'kpiSnr', 'kpiConfidence', 'mainChart',
    'tabBandBtn', 'tabEdcBtn', 'tabSpectrumBtn',
    'exportCsvBtn', 'exportJsonBtn', 'exportPngBtn', 'exportZipBtn', 'importFileInput'
  ]) {
    assert.match(appHtml, new RegExp(`id="${id}"`), `app/index.html missing #${id}`);
  }
  assert.match(appHtml, /role="dialog"[^>]*aria-modal="true"/);
  assert.match(appHtml, /role="status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/);
  assert.match(appHtml, /href="\.\.\/legal\/terms\.html"/);
  assert.match(appHtml, /href="\.\.\/legal\/privacy\.html"/);
});

test('Bilingual I18N dictionaries and help manual have full ja/en parity', () => {
  const jaKeys = Object.keys(App.I18N.ja).sort();
  const enKeys = Object.keys(App.I18N.en).sort();
  assert.deepEqual(enKeys, jaKeys, 'I18N ja and en keys must match');
  assert.ok(App.HELP_HTML.ja.includes('JIS A 1409'));
  assert.ok(App.HELP_HTML.en.includes('JIS A 1409'));
});

test('CSS supports dark default and light theme variable overrides', () => {
  for (const cssPath of ['diagnostics.css', 'app/style.css']) {
    const css = read(cssPath);
    assert.match(css, /--bg:\s*#0f1923/);
    assert.match(css, /--accent:\s*#00b4d8/);
    assert.match(css, /\[data-theme="light"\]/);
  }
});

test('Public release hygiene: legal pages, LICENSE, THIRD-PARTY-NOTICES, and no local user paths in app code', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'legal/terms.html')));
  assert.ok(fs.existsSync(path.join(ROOT, 'legal/privacy.html')));
  assert.ok(fs.existsSync(path.join(ROOT, 'LICENSE')));
  assert.ok(fs.existsSync(path.join(ROOT, 'THIRD-PARTY-NOTICES')));
  assert.ok(fs.existsSync(path.join(ROOT, 'README.md')));

  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.engines.node, '>=22');
  assert.match(pkg.scripts.check, /node --check/);
  assert.match(pkg.scripts.test, /node --test/);

  const codeFiles = [
    'index.html', 'diagnostics.js', 'diagnostics.css',
    'app/index.html', 'app/style.css', 'app/limits.js',
    'app/wake-lock.js', 'app/analysis.js', 'app/sensor.js',
    'app/export.js', 'app/import.js', 'app/app.js'
  ];
  for (const rel of codeFiles) {
    const src = read(rel);
    assert.equal(/\/Users\/|C:\\Users\\/i.test(src), false, `Local path leaked in ${rel}`);
  }
});
