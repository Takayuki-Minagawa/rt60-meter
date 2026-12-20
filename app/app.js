(function (global) {
  'use strict';

  var LIMITS = (typeof module !== 'undefined' && module.exports) ? require('./limits.js') : global.RT60Limits;
  var Analysis = (typeof module !== 'undefined' && module.exports) ? require('./analysis.js') : global.RT60Analysis;
  var Sensor = (typeof module !== 'undefined' && module.exports) ? require('./sensor.js') : global.RT60Sensor;
  var WakeLock = (typeof module !== 'undefined' && module.exports) ? require('./wake-lock.js') : global.RT60WakeLock;
  var Exporter = (typeof module !== 'undefined' && module.exports) ? require('./export.js') : global.RT60Export;
  var Importer = (typeof module !== 'undefined' && module.exports) ? require('./import.js') : global.RT60Import;

  var I18N = {
    ja: {
      headerTitle: 'RT60 アナライザ',
      viewerBanner: '閲覧・デモモードで開いています。「デモ計測（合成残響音）」またはJSON/ZIPインポートをお試しください。',
      modeRt60: 'RT60 計測',
      modeMonitor: 'リアルタイム周波数',
      roomPresetLabel: '室用途（推奨RT60ゾーン比較）',
      recordSecLabel: '収録時間',
      triggerDeltaLabel: 'トリガ閾値',
      armBtn: '計測待機（手拍子トリガ）',
      stopBtn: '計測停止',
      monitorStartBtn: 'リアルタイム計測開始',
      monitorStopBtn: 'モニタ停止',
      demoBtn: 'デモ計測（合成残響音）',
      statusIdle: '待機中：静かな室内で「計測待機」を押し、1〜2m離れて強く1回手を叩いてください。',
      statusArmed: 'トリガ待機中… 強く1回手を叩いてください（静かな環境を推奨）。',
      statusRecording: 'インパルス検出！残響音を収録中… 静かにしてください。',
      statusDone: '解析完了！帯域別RT60・減衰曲線（EDC）・スペクトルを確認できます。',
      statusDemoDone: 'デモ計測完了（合成残響音）：各タブでRT60棒グラフ・EDC減衰曲線・スペクトルを確認できます。',
      statusMonitor: 'リアルタイム周波数モニタ稼働中（1/3オクターブスペクトル更新中）',
      statusTimeout: 'トリガ待機がタイムアウトしました。閾値を下げるか、もう少し近くで手を叩いて再試行してください。',
      statusLowSnr: 'SNR不足のため高精度なRT60を算出できませんでした。周囲を静かにして、もう少し強く手を叩いてください。',
      statusClipped: '注意：入力音がクリッピング（歪み）しています。端末から少し離れて再計測すると精度が上がります。',
      statusMicErr: 'マイクを起動できませんでした。権限設定をご確認いただくか「デモ計測」をご利用ください。',
      statusBgStopped: '画面切替・非表示化に伴いマイクとWake Lockを安全に停止しました。',
      statusImportOk: '保存データを復元しました。',
      statusImportErr: 'ファイルの読み込みに失敗しました（対応形式：本アプリ出力の JSON / ZIP）。',
      kpiRt60Label: '代表 RT60',
      kpiMidLabel: '中音域平均 (500/1kHz)',
      kpiSnrLabel: '実効 SNR',
      kpiConfLabel: '信頼度 / R²',
      evalWaiting: '計測またはデモ実行を行うと、選択した用途の推奨RT60ゾーンと比較評価を表示します。',
      evalOptimal: '適正範囲内：推奨ゾーン（{min}〜{max} s）に収まっています。',
      evalReverberant: 'やや響きすぎ：推奨ゾーン（{min}〜{max} s）より残響が長めです。吸音材・カーテン・家具配置で改善できます。',
      evalDry: 'ややデッド（響きが少ない）：推奨ゾーン（{min}〜{max} s）より短めです。',
      evalUnknown: '評価に必要な有効なRT60データがありません。',
      tabBand: '帯域別 RT60',
      tabEdc: '減衰曲線 (EDC)',
      tabSpectrum: 'スペクトル',
      edcBandLabel: '表示帯域:',
      calibOffsetLabel: '参考校正オフセット (dB):',
      showNcLabel: '簡易NC曲線',
      bandTableTitle: 'オクターブ帯域別 結果',
      colBand: '帯域',
      colConf: '判定',
      noDataRow: '計測データがありません',
      historyTitle: '計測履歴（直近5件）',
      clearBtn: 'クリア',
      historyEmpty: 'まだ履歴はありません。',
      ioTitle: 'エクスポート / インポート',
      importLabel: '保存済み JSON / ZIP を読み込んで復元',
      termsLink: '利用規約',
      privacyLink: 'プライバシーポリシー',
      footerDisclaimer: '本アプリは簡易計測・参考用途です（JIS A 1409 / ISO 3382 準拠の計測器ではありません）。',
      helpTitle: '使い方ガイド・簡易マニュアル',
      confGood: '良好',
      confWarn: '注意',
      confInvalid: '不可',
      chartRt60Y: '残響時間 RT60 (秒)',
      chartRt60Label: '実測 RT60 (s)',
      chartZoneLabel: '推奨ゾーン',
      chartEdcY: '減衰レベル (dB)',
      chartEdcX: '経過時間 (秒)',
      chartEdcSeries: 'シュレーダー減衰曲線 (EDC)',
      chartRegSeries: '線形回帰',
      chartSpecY: 'レベル (dBFS / 参考dB)',
      chartSpecSeries: '1/3オクターブスペクトル',
      sourceMic: 'マイク計測',
      sourceDemo: 'デモ合成',
      sourceImport: 'インポート'
    },
    en: {
      headerTitle: 'RT60 Analyzer',
      viewerBanner: 'Opened in Viewer / Demo Mode. Try "Demo Run (Synthetic Impulse)" or import an exported JSON/ZIP file.',
      modeRt60: 'RT60 Measure',
      modeMonitor: 'Live Spectrum',
      roomPresetLabel: 'Room Purpose (Recommended RT60 Zone)',
      recordSecLabel: 'Capture Length',
      triggerDeltaLabel: 'Trigger Threshold',
      armBtn: 'Arm Clap Trigger',
      stopBtn: 'Stop',
      monitorStartBtn: 'Start Live Monitor',
      monitorStopBtn: 'Stop Monitor',
      demoBtn: 'Demo Run (Synthetic Impulse)',
      statusIdle: 'Idle: Tap "Arm Clap Trigger" in a quiet room, then clap sharply once 1–2 m away.',
      statusArmed: 'Armed... Clap sharply once now (keep background noise low).',
      statusRecording: 'Impulse detected! Recording room decay... stay quiet.',
      statusDone: 'Analysis complete! Inspect octave-band RT60, EDC curve, and spectrum tabs.',
      statusDemoDone: 'Demo run complete (synthetic room impulse). Explore the RT60 bar chart, EDC decay curve, and spectrum.',
      statusMonitor: 'Live 1/3-octave frequency monitor active.',
      statusTimeout: 'Trigger timed out. Lower the threshold or clap closer and try again.',
      statusLowSnr: 'SNR is too low for a reliable RT60 estimate. Reduce background noise and clap louder.',
      statusClipped: 'Warning: Audio input clipped (distorted). Step back slightly and re-measure for higher accuracy.',
      statusMicErr: 'Could not start microphone. Check browser permissions or use "Demo Run".',
      statusBgStopped: 'Microphone and Wake Lock were safely released when the page was hidden.',
      statusImportOk: 'Restored measurement data from file.',
      statusImportErr: 'Failed to import file (supported formats: JSON / ZIP exported by this app).',
      kpiRt60Label: 'Representative RT60',
      kpiMidLabel: 'Mid-Band Avg (500/1kHz)',
      kpiSnrLabel: 'Effective SNR',
      kpiConfLabel: 'Confidence / R²',
      evalWaiting: 'Run a measurement or demo to compare against the recommended RT60 zone for your room type.',
      evalOptimal: 'Within Target Zone: Fits recommended range ({min}–{max} s).',
      evalReverberant: 'Too Reverberant: Longer than recommended ({min}–{max} s). Curtains, rugs, or acoustic panels can help.',
      evalDry: 'Quite Dry (Dead): Shorter than recommended ({min}–{max} s).',
      evalUnknown: 'No valid RT60 estimate available for room comparison.',
      tabBand: 'Band RT60',
      tabEdc: 'Decay Curve (EDC)',
      tabSpectrum: 'Spectrum',
      edcBandLabel: 'Band:',
      calibOffsetLabel: 'Ref Offset (dB):',
      showNcLabel: 'Ref NC Curves',
      bandTableTitle: 'Octave-Band Breakdown',
      colBand: 'Band',
      colConf: 'Status',
      noDataRow: 'No measurement data yet',
      historyTitle: 'History (Latest 5)',
      clearBtn: 'Clear',
      historyEmpty: 'No saved runs yet.',
      ioTitle: 'Export / Import',
      importLabel: 'Import saved JSON / ZIP to restore',
      termsLink: 'Terms of Use',
      privacyLink: 'Privacy Policy',
      footerDisclaimer: 'For simplified reference estimation only (not a JIS A 1409 / ISO 3382 certified instrument).',
      helpTitle: 'Quick Manual & Help',
      confGood: 'GOOD',
      confWarn: 'WARN',
      confInvalid: 'N/A',
      chartRt60Y: 'Reverberation Time RT60 (s)',
      chartRt60Label: 'Measured RT60 (s)',
      chartZoneLabel: 'Target Zone',
      chartEdcY: 'Decay Level (dB)',
      chartEdcX: 'Time (s)',
      chartEdcSeries: 'Schroeder EDC',
      chartRegSeries: 'Linear Fit',
      chartSpecY: 'Level (dBFS / Ref dB)',
      chartSpecSeries: '1/3-Octave Spectrum',
      sourceMic: 'Microphone',
      sourceDemo: 'Demo Impulse',
      sourceImport: 'Imported'
    }
  };

  var HELP_HTML = {
    ja: [
      '<h3>1. RT60（残響時間）の計測手順</h3>',
      '<ol>',
      '<li>室内の空調・テレビ等を止め、なるべく静かな環境にします。</li>',
      '<li>「室用途」を選択し、<strong>「計測待機（手拍子トリガ）」</strong>を押します。</li>',
      '<li>スマホから 1〜2m 離れた位置で、強く1回だけ手を叩き、収録が終わるまで静かに待ちます。</li>',
      '<li>自動でシュレーダー逆方向積分（EDC）と線形回帰（T20 / T30）が行われ、帯域別RT60が表示されます。</li>',
      '</ol>',
      '<h3>2. PC・マイクなし環境でのデモ計測</h3>',
      '<p><strong>「デモ計測（合成残響音）」</strong>を押すと、選択中の室用途に合わせた合成インパルス応答を生成し、すべてのDSP処理とグラフ描画を体験できます。</p>',
      '<h3>3. グラフ・指標の見方</h3>',
      '<ul>',
      '<li><strong>RT60</strong>：音が 60 dB 減衰するまでの時間（秒）。中音域（500Hz・1kHz平均）が話しやすさの重要な目安です。</li>',
      '<li><strong>R²（決定係数）</strong>：減衰直線の当てはまりの良さ（0.95以上が良好）。</li>',
      '<li><strong>SNR（信号対雑音比）</strong>：手拍子と暗騒音の差（30 dB以上が良好、20 dB未満は信頼性低下）。</li>',
      '<li><strong>リアルタイム周波数</strong>：1/3オクターブスペクトルを連続表示します。任意の校正オフセット（dB）を入れると簡易NC曲線を参考表示できます。</li>',
      '</ul>',
      '<h3>4. 免責事項・制約</h3>',
      '<p>本アプリは簡易計測・参考用途です。厳密な建築音響測定・性能評価には規格（JIS A 1409 / ISO 3382等）に基づく専用計測器を使用してください。音声データは端末内のみで処理され、外部へ一切送信されません。</p>'
    ].join(''),
    en: [
      '<h3>1. How to Measure RT60</h3>',
      '<ol>',
      '<li>Make the room as quiet as possible (turn off fans/AC if practical).</li>',
      '<li>Select the <strong>Room Purpose</strong> and tap <strong>Arm Clap Trigger</strong>.</li>',
      '<li>Stand 1–2 m from the microphone, clap sharply once, and stay quiet until capture finishes.</li>',
      '<li>The app automatically runs octave-band filtering, Schroeder backward integration (EDC), and T20/T30 linear regression.</li>',
      '</ol>',
      '<h3>2. Demo Mode (No Microphone Needed)</h3>',
      '<p>Tap <strong>Demo Run (Synthetic Impulse)</strong> to synthesize a realistic band-dependent decaying room impulse for the selected room type and inspect every chart immediately.</p>',
      '<h3>3. Reading the Metrics</h3>',
      '<ul>',
      '<li><strong>RT60</strong>: Time (seconds) for sound energy to decay by 60 dB. The 500 Hz / 1 kHz mid-band average is key for speech clarity.</li>',
      '<li><strong>R²</strong>: Linearity of the decay fit (&ge; 0.95 is good).</li>',
      '<li><strong>SNR</strong>: Signal-to-noise ratio between clap and room noise (&ge; 30 dB good; &lt; 20 dB unreliable).</li>',
      '<li><strong>Live Spectrum</strong>: Real-time 1/3-octave bars. Enter an optional calibration offset (dB) to overlay simplified NC reference curves.</li>',
      '</ul>',
      '<h3>4. Disclaimer &amp; Privacy</h3>',
      '<p>This app is for simplified reference estimation only. For formal architectural acoustics evaluations, use dedicated calibrated instruments conforming to JIS A 1409 / ISO 3382. All audio stays 100% local in your browser.</p>'
    ].join('')
  };

  /**
   * Pure lifecycle & mode controller (exported for unit tests in Node.js).
   */
  function createLifecycleController(deps) {
    var d = deps || {};
    var sensor = d.sensor;
    var wakeLock = d.wakeLock;
    var onInterrupted = d.onInterrupted || function () {};
    var onPageShow = d.onPageShow || function () {};

    function resolveInitialMode(search, storage) {
      var viewerByQuery = typeof search === 'string' && search.indexOf('mode=viewer') !== -1;
      if (viewerByQuery) return { mode: 'viewer', profile: null };
      if (storage && typeof storage.getItem === 'function') {
        try {
          var raw = storage.getItem(LIMITS.PROFILE_STORAGE_KEY);
          if (raw) {
            var profile = JSON.parse(raw);
            if (profile && profile.mode === 'viewer') {
              return { mode: 'viewer', profile: profile };
            }
            return { mode: 'measure', profile: profile };
          }
        } catch (_e) {}
      }
      return { mode: 'measure', profile: null };
    }

    async function handleVisibilityChange(visibilityState) {
      if (visibilityState === 'hidden') {
        var wasActive = Boolean(sensor && typeof sensor.isActive === 'function' && sensor.isActive());
        if (sensor && typeof sensor.stop === 'function') {
          await sensor.stop();
        }
        if (wakeLock && typeof wakeLock.release === 'function') {
          await wakeLock.release();
        }
        if (wasActive) {
          onInterrupted('visibilitychange');
        }
        return true;
      }
      return false;
    }

    async function handlePageHide() {
      var wasActive = Boolean(sensor && typeof sensor.isActive === 'function' && sensor.isActive());
      if (sensor && typeof sensor.stop === 'function') {
        await sensor.stop();
      }
      if (wakeLock && typeof wakeLock.release === 'function') {
        await wakeLock.release();
      }
      if (wasActive) {
        onInterrupted('pagehide');
      }
      return true;
    }

    function handlePageShow(persisted) {
      // Never auto-restart mic after bfcache restore
      if (persisted) {
        onPageShow({ persisted: true, autoRestarted: false });
      }
    }

    return {
      resolveInitialMode: resolveInitialMode,
      handleVisibilityChange: handleVisibilityChange,
      handlePageHide: handlePageHide,
      handlePageShow: handlePageShow
    };
  }

  function initApp() {
    if (typeof document === 'undefined') return;

    var lang = 'ja';
    var theme = 'dark';
    try {
      var sl = global.localStorage && global.localStorage.getItem(LIMITS.LANG_STORAGE_KEY);
      if (sl === 'ja' || sl === 'en') lang = sl;
      var st = global.localStorage && global.localStorage.getItem(LIMITS.THEME_STORAGE_KEY);
      if (st === 'light' || st === 'dark') theme = st;
    } catch (_e) {}

    var appMode = 'rt60'; // 'rt60' | 'monitor'
    var activeTab = 'band'; // 'band' | 'edc' | 'spectrum'
    var currentResult = null;
    var currentMeta = null;
    var liveSpectrumData = null;
    var history = [];
    var chartInstance = null;

    var sensor = Sensor.createAudioSensor();
    var wakeLock = WakeLock.createWakeLockManager();

    // DOM elements
    var appShell = document.getElementById('appShell');
    var langToggle = document.getElementById('langToggle');
    var themeToggle = document.getElementById('themeToggle');
    var helpBtn = document.getElementById('helpBtn');
    var helpModal = document.getElementById('helpModal');
    var closeHelpBtn = document.getElementById('closeHelpBtn');
    var helpModalBody = document.getElementById('helpModalBody');
    var viewerBanner = document.getElementById('viewerBanner');

    var modeRt60Btn = document.getElementById('modeRt60Btn');
    var modeMonitorBtn = document.getElementById('modeMonitorBtn');
    var roomPresetSelect = document.getElementById('roomPresetSelect');
    var recordSecSelect = document.getElementById('recordSecSelect');
    var recordSecField = document.getElementById('recordSecField');
    var triggerDeltaInput = document.getElementById('triggerDeltaInput');
    var triggerDeltaField = document.getElementById('triggerDeltaField');
    var triggerDeltaVal = document.getElementById('triggerDeltaVal');

    var startMeasureBtn = document.getElementById('startMeasureBtn');
    var demoMeasureBtn = document.getElementById('demoMeasureBtn');
    var levelReadout = document.getElementById('levelReadout');
    var noiseFloorReadout = document.getElementById('noiseFloorReadout');
    var levelMeterFill = document.getElementById('levelMeterFill');
    var statusBanner = document.getElementById('statusBanner');

    var kpiRt60 = document.getElementById('kpiRt60');
    var kpiRt60Sub = document.getElementById('kpiRt60Sub');
    var kpiMidRt60 = document.getElementById('kpiMidRt60');
    var kpiMidSub = document.getElementById('kpiMidSub');
    var kpiSnr = document.getElementById('kpiSnr');
    var kpiSnrSub = document.getElementById('kpiSnrSub');
    var kpiConfidence = document.getElementById('kpiConfidence');
    var kpiSampleRate = document.getElementById('kpiSampleRate');
    var roomEvalBox = document.getElementById('roomEvalBox');

    var tabBandBtn = document.getElementById('tabBandBtn');
    var tabEdcBtn = document.getElementById('tabEdcBtn');
    var tabSpectrumBtn = document.getElementById('tabSpectrumBtn');
    var edcSubbar = document.getElementById('edcSubbar');
    var edcBandSelect = document.getElementById('edcBandSelect');
    var spectrumSubbar = document.getElementById('spectrumSubbar');
    var calibOffsetInput = document.getElementById('calibOffsetInput');
    var showNcCheck = document.getElementById('showNcCheck');
    var mainChartCanvas = document.getElementById('mainChart');

    var bandTableBody = document.getElementById('bandTableBody');
    var historyList = document.getElementById('historyList');
    var clearHistoryBtn = document.getElementById('clearHistoryBtn');

    var exportCsvBtn = document.getElementById('exportCsvBtn');
    var exportJsonBtn = document.getElementById('exportJsonBtn');
    var exportPngBtn = document.getElementById('exportPngBtn');
    var exportZipBtn = document.getElementById('exportZipBtn');
    var importFileInput = document.getElementById('importFileInput');

    function t(key) {
      return (I18N[lang] && I18N[lang][key]) || I18N.ja[key] || key;
    }

    function setStatus(msg, tone) {
      if (!statusBanner) return;
      statusBanner.textContent = msg;
      statusBanner.className = 'status-banner' +
        (tone === 'warn' ? ' status-warn' : tone === 'danger' ? ' status-danger' : tone === 'success' ? ' status-success' : '');
    }

    function updateLevelMeter(rmsDb, noiseDb) {
      var clamped = Math.max(-80, Math.min(0, Number.isFinite(rmsDb) ? rmsDb : -80));
      var pct = Math.round(((clamped + 80) / 80) * 100);
      if (levelMeterFill) levelMeterFill.style.width = pct + '%';
      if (levelReadout) levelReadout.textContent = 'Level: ' + (Number.isFinite(rmsDb) ? rmsDb.toFixed(1) : '--') + ' dBFS';
      if (noiseFloorReadout && Number.isFinite(noiseDb)) {
        noiseFloorReadout.textContent = 'Noise: ' + noiseDb.toFixed(1) + ' dBFS';
      }
    }

    function updatePrimaryButtonLabel() {
      if (!startMeasureBtn) return;
      if (sensor.isActive()) {
        startMeasureBtn.textContent = appMode === 'monitor' ? t('monitorStopBtn') : t('stopBtn');
        startMeasureBtn.className = 'btn btn-danger';
      } else {
        startMeasureBtn.textContent = appMode === 'monitor' ? t('monitorStartBtn') : t('armBtn');
        startMeasureBtn.className = 'btn btn-primary';
      }
    }

    function updateRoomPresetLabels() {
      if (!roomPresetSelect) return;
      var presets = LIMITS.ROOM_PRESETS;
      for (var i = 0; i < roomPresetSelect.options.length; i++) {
        var opt = roomPresetSelect.options[i];
        var p = presets[opt.value];
        if (p) {
          var label = lang === 'en' ? p.labelEn : p.labelJa;
          opt.textContent = label + ' (' + p.minRt60 + '–' + p.maxRt60 + ' s)';
        }
      }
    }

    function applyTheme(nextTheme) {
      theme = nextTheme === 'light' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      if (themeToggle) themeToggle.textContent = theme === 'light' ? '🌙' : '☀';
      try {
        if (global.localStorage) global.localStorage.setItem(LIMITS.THEME_STORAGE_KEY, theme);
      } catch (_e) {}
      renderChart();
    }

    function applyLang(nextLang) {
      lang = nextLang === 'en' ? 'en' : 'ja';
      document.documentElement.lang = lang;
      if (langToggle) langToggle.textContent = lang === 'ja' ? 'EN' : 'JA';
      var nodes = document.querySelectorAll('[data-i18n]');
      for (var i = 0; i < nodes.length; i++) {
        var key = nodes[i].getAttribute('data-i18n');
        if (key && I18N[lang][key]) {
          nodes[i].textContent = I18N[lang][key];
        }
      }
      if (helpModalBody) helpModalBody.innerHTML = HELP_HTML[lang];
      updateRoomPresetLabels();
      updatePrimaryButtonLabel();
      renderKpis();
      renderBandTable();
      renderHistory();
      renderChart();
      try {
        if (global.localStorage) global.localStorage.setItem(LIMITS.LANG_STORAGE_KEY, lang);
      } catch (_e) {}
    }

    function openHelpModal() {
      if (!helpModal) return;
      helpModal.classList.add('open');
      helpModal.setAttribute('aria-hidden', 'false');
      if (appShell) appShell.inert = true;
      if (closeHelpBtn) closeHelpBtn.focus();
    }

    function closeHelpModal() {
      if (!helpModal) return;
      helpModal.classList.remove('open');
      helpModal.setAttribute('aria-hidden', 'true');
      if (appShell) appShell.inert = false;
      if (helpBtn) helpBtn.focus();
    }

    function setExportEnabled(enabled) {
      [exportCsvBtn, exportJsonBtn, exportPngBtn, exportZipBtn].forEach(function (btn) {
        if (btn) btn.disabled = !enabled;
      });
    }

    function renderKpis() {
      if (!currentResult) {
        if (kpiRt60) kpiRt60.textContent = '--';
        if (kpiMidRt60) kpiMidRt60.textContent = '--';
        if (kpiSnr) kpiSnr.textContent = '--';
        if (kpiConfidence) kpiConfidence.textContent = '--';
        if (roomEvalBox) {
          roomEvalBox.className = 'eval-box';
          roomEvalBox.textContent = t('evalWaiting');
        }
        return;
      }

      var r = currentResult;
      if (kpiRt60) {
        kpiRt60.textContent = Number.isFinite(r.representativeRt60) ? r.representativeRt60.toFixed(2) + ' s' : '--';
      }
      if (kpiRt60Sub) {
        kpiRt60Sub.textContent = (r.broadband && r.broadband.methodUsed) ? ('Method: ' + r.broadband.methodUsed) : 'T20 / T30';
      }
      if (kpiMidRt60) {
        kpiMidRt60.textContent = Number.isFinite(r.midFreqRt60) ? r.midFreqRt60.toFixed(2) + ' s' : '--';
      }
      if (kpiMidSub) {
        var preset = LIMITS.ROOM_PRESETS[roomPresetSelect ? roomPresetSelect.value : 'meeting'];
        kpiMidSub.textContent = preset ? ('Target: ' + preset.minRt60 + '–' + preset.maxRt60 + ' s') : '-';
      }
      if (kpiSnr) {
        kpiSnr.textContent = Number.isFinite(r.snrDb) ? r.snrDb.toFixed(1) + ' dB' : '--';
      }
      if (kpiSnrSub) {
        kpiSnrSub.textContent = 'Noise: ' + (Number.isFinite(r.noiseFloorDb) ? r.noiseFloorDb.toFixed(1) : '--') + ' dBFS';
      }
      if (kpiConfidence) {
        var cLabel = r.overallConfidence === 'good' ? t('confGood') : r.overallConfidence === 'warn' ? t('confWarn') : t('confInvalid');
        var r2Txt = r.broadband && Number.isFinite(r.broadband.r2) ? (' (' + r.broadband.r2.toFixed(2) + ')') : '';
        kpiConfidence.textContent = cLabel + r2Txt;
      }
      if (kpiSampleRate) {
        kpiSampleRate.textContent = (r.sampleRate || '--') + ' Hz';
      }

      // Room evaluation
      var evalRt = Number.isFinite(r.midFreqRt60) ? r.midFreqRt60 : r.representativeRt60;
      var presetId = roomPresetSelect ? roomPresetSelect.value : 'meeting';
      var ev = Analysis.evaluateRoomRt60(evalRt, presetId);
      if (roomEvalBox) {
        roomEvalBox.className = 'eval-box' + (ev.status !== 'unknown' ? (' eval-' + ev.status) : '');
        var key = ev.status === 'optimal' ? 'evalOptimal' : ev.status === 'reverberant' ? 'evalReverberant' : ev.status === 'dry' ? 'evalDry' : 'evalUnknown';
        roomEvalBox.textContent = t(key)
          .replace('{min}', ev.minRt60 !== null ? ev.minRt60 : '-')
          .replace('{max}', ev.maxRt60 !== null ? ev.maxRt60 : '-');
      }
    }

    function renderBandTable() {
      if (!bandTableBody) return;
      if (!currentResult || !Array.isArray(currentResult.bands) || currentResult.bands.length === 0) {
        bandTableBody.innerHTML = '<tr><td colspan="5" class="muted" style="text-align:center;">' + t('noDataRow') + '</td></tr>';
        return;
      }
      var rows = currentResult.bands.map(function (b) {
        var pillClass = b.confidence === 'good' ? 'pill-good' : b.confidence === 'warn' ? 'pill-warn' : 'pill-invalid';
        var pillLabel = b.confidence === 'good' ? t('confGood') : b.confidence === 'warn' ? t('confWarn') : t('confInvalid');
        return (
          '<tr>' +
          '<td>' + b.freq + ' Hz</td>' +
          '<td>' + (Number.isFinite(b.rt60) ? b.rt60.toFixed(2) : '-') + '</td>' +
          '<td>' + (Number.isFinite(b.r2) ? b.r2.toFixed(3) : '-') + '</td>' +
          '<td>' + (Number.isFinite(b.snrDb) ? b.snrDb.toFixed(1) + ' dB' : '-') + '</td>' +
          '<td><span class="pill ' + pillClass + '">' + pillLabel + '</span></td>' +
          '</tr>'
        );
      });
      bandTableBody.innerHTML = rows.join('');
    }

    function renderHistory() {
      if (!historyList) return;
      if (history.length === 0) {
        historyList.innerHTML = '<li class="muted">' + t('historyEmpty') + '</li>';
        return;
      }
      historyList.innerHTML = '';
      history.forEach(function (item, idx) {
        var li = document.createElement('li');
        li.className = 'history-item' + (item.result === currentResult ? ' active' : '');
        var srcTxt = item.meta.source === 'demo' ? t('sourceDemo') : item.meta.source === 'imported' ? t('sourceImport') : t('sourceMic');
        var rtTxt = Number.isFinite(item.result.representativeRt60) ? item.result.representativeRt60.toFixed(2) + ' s' : '--';
        var timeStr = (item.meta.measuredAt || '').slice(11, 19);
        li.innerHTML =
          '<span><strong>#' + (history.length - idx) + '</strong> ' + srcTxt + ' <span class="muted">(' + timeStr + ')</span></span>' +
          '<strong>' + rtTxt + '</strong>';
        li.addEventListener('click', function () {
          currentResult = item.result;
          currentMeta = item.meta;
          setExportEnabled(true);
          renderKpis();
          renderBandTable();
          renderHistory();
          renderChart();
        });
        historyList.appendChild(li);
      });
    }

    function getChartPalette() {
      var isLight = theme === 'light';
      return {
        text: isLight ? '#16222c' : '#e8e8e8',
        muted: isLight ? '#4c5d6b' : '#a0aab4',
        grid: isLight ? 'rgba(22, 34, 44, 0.12)' : 'rgba(232, 232, 232, 0.12)',
        accent: isLight ? '#0077b6' : '#00b4d8',
        accentFill: isLight ? 'rgba(0, 119, 182, 0.78)' : 'rgba(0, 180, 216, 0.78)',
        warn: isLight ? '#b5830a' : '#e9c46a',
        zoneFill: isLight ? 'rgba(20, 117, 104, 0.16)' : 'rgba(20, 117, 104, 0.28)',
        zoneBorder: isLight ? 'rgba(20, 117, 104, 0.55)' : 'rgba(20, 184, 166, 0.65)'
      };
    }

    var targetZonePlugin = {
      id: 'rt60TargetZone',
      beforeDatasetsDraw: function (chart, _args, pluginOpts) {
        if (!pluginOpts || !pluginOpts.enabled) return;
        var yScale = chart.scales.y;
        var area = chart.chartArea;
        if (!yScale || !area) return;
        var yTop = yScale.getPixelForValue(pluginOpts.maxRt60);
        var yBottom = yScale.getPixelForValue(pluginOpts.minRt60);
        var ctx = chart.ctx;
        ctx.save();
        ctx.fillStyle = pluginOpts.fillColor;
        ctx.fillRect(area.left, yTop, area.right - area.left, yBottom - yTop);
        ctx.strokeStyle = pluginOpts.borderColor;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(area.left, yTop);
        ctx.lineTo(area.right, yTop);
        ctx.moveTo(area.left, yBottom);
        ctx.lineTo(area.right, yBottom);
        ctx.stroke();
        ctx.restore();
      }
    };

    function renderChart() {
      if (!mainChartCanvas || typeof global.Chart !== 'function') return;
      if (chartInstance) {
        chartInstance.destroy();
        chartInstance = null;
      }

      var palette = getChartPalette();
      var ctx = mainChartCanvas.getContext('2d');

      if (activeTab === 'band') {
        var preset = LIMITS.ROOM_PRESETS[roomPresetSelect ? roomPresetSelect.value : 'meeting'];
        var bands = (currentResult && currentResult.bands) || LIMITS.OCTAVE_BANDS.map(function (f) { return { freq: f, rt60: null }; });
        var labels = bands.map(function (b) { return b.freq >= 1000 ? (b.freq / 1000) + 'k' : String(b.freq); });
        var values = bands.map(function (b) { return Number.isFinite(b.rt60) ? b.rt60 : 0; });
        var maxVal = Math.max(1.5, preset ? preset.maxRt60 + 0.4 : 1.5, Math.max.apply(null, values) * 1.2);

        chartInstance = new global.Chart(ctx, {
          type: 'bar',
          data: {
            labels: labels,
            datasets: [{
              label: t('chartRt60Label'),
              data: values,
              backgroundColor: palette.accentFill,
              borderColor: palette.accent,
              borderWidth: 1,
              borderRadius: 6
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 250 },
            plugins: {
              legend: { labels: { color: palette.text, boxWidth: 12 } },
              rt60TargetZone: {
                enabled: Boolean(preset),
                minRt60: preset ? preset.minRt60 : 0.4,
                maxRt60: preset ? preset.maxRt60 : 0.7,
                fillColor: palette.zoneFill,
                borderColor: palette.zoneBorder
              }
            },
            scales: {
              x: {
                ticks: { color: palette.text },
                grid: { color: palette.grid }
              },
              y: {
                beginAtZero: true,
                suggestedMax: Math.ceil(maxVal * 5) / 5,
                title: { display: true, text: t('chartRt60Y'), color: palette.muted },
                ticks: { color: palette.text },
                grid: { color: palette.grid }
              }
            }
          },
          plugins: [targetZonePlugin]
        });
        return;
      }

      if (activeTab === 'edc') {
        var sel = edcBandSelect ? edcBandSelect.value : 'broadband';
        var bandObj = null;
        if (currentResult) {
          if (sel === 'broadband') {
            bandObj = currentResult.broadband;
          } else {
            var freqNum = Number(sel);
            bandObj = (currentResult.bands || []).find(function (b) { return b.freq === freqNum; }) || null;
          }
        }
        var edcData = (bandObj && Array.isArray(bandObj.edcPoints))
          ? bandObj.edcPoints.map(function (p) { return { x: p.t, y: p.db }; })
          : [];
        var regData = (bandObj && Array.isArray(bandObj.regLine))
          ? bandObj.regLine.map(function (p) { return { x: p.t, y: p.db }; })
          : [];

        chartInstance = new global.Chart(ctx, {
          type: 'line',
          data: {
            datasets: [
              {
                label: t('chartEdcSeries'),
                data: edcData,
                borderColor: palette.accent,
                borderWidth: 2,
                pointRadius: 0,
                tension: 0.1
              },
              {
                label: t('chartRegSeries') + (bandObj && bandObj.methodUsed ? ' (' + bandObj.methodUsed + ')' : ''),
                data: regData,
                borderColor: palette.warn,
                borderWidth: 2.5,
                borderDash: [6, 4],
                pointRadius: 3,
                tension: 0
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 200 },
            parsing: false,
            plugins: {
              legend: { labels: { color: palette.text, boxWidth: 12 } }
            },
            scales: {
              x: {
                type: 'linear',
                beginAtZero: true,
                title: { display: true, text: t('chartEdcX'), color: palette.muted },
                ticks: { color: palette.text },
                grid: { color: palette.grid }
              },
              y: {
                min: -60,
                max: 2,
                title: { display: true, text: t('chartEdcY'), color: palette.muted },
                ticks: { color: palette.text },
                grid: { color: palette.grid }
              }
            }
          }
        });
        return;
      }

      // Tab: Spectrum (1/3 octave)
      var offsetDb = calibOffsetInput ? (Number(calibOffsetInput.value) || 0) : 0;
      var showNc = Boolean(showNcCheck && showNcCheck.checked);
      var specSource = (appMode === 'monitor' && liveSpectrumData)
        ? liveSpectrumData
        : (currentResult && currentResult.spectrum ? currentResult.spectrum.thirdOctave : []);

      var specLabels = specSource.map(function (p) { return p.freq >= 1000 ? (p.freq / 1000) + 'k' : String(p.freq); });
      var specValues = specSource.map(function (p) { return Math.round((p.db + offsetDb) * 10) / 10; });

      var datasets = [{
        type: 'bar',
        label: t('chartSpecSeries'),
        data: specValues,
        backgroundColor: palette.accentFill,
        borderColor: palette.accent,
        borderWidth: 1,
        borderRadius: 4
      }];

      if (showNc && specSource.length > 0) {
        var nc35 = LIMITS.NC_CURVES.NC35;
        var nc45 = LIMITS.NC_CURVES.NC45;
        datasets.push({
          type: 'line',
          label: 'NC-35',
          data: specSource.map(function (p) { return nc35[p.freq] !== undefined ? nc35[p.freq] : null; }),
          borderColor: '#147568',
          borderWidth: 2,
          spanGaps: true,
          pointRadius: 2
        });
        datasets.push({
          type: 'line',
          label: 'NC-45',
          data: specSource.map(function (p) { return nc45[p.freq] !== undefined ? nc45[p.freq] : null; }),
          borderColor: palette.warn,
          borderWidth: 2,
          borderDash: [4, 4],
          spanGaps: true,
          pointRadius: 2
        });
      }

      chartInstance = new global.Chart(ctx, {
        type: 'bar',
        data: { labels: specLabels, datasets: datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: appMode === 'monitor' ? 0 : 200 },
          plugins: {
            legend: { labels: { color: palette.text, boxWidth: 12 } }
          },
          scales: {
            x: {
              ticks: { color: palette.text, maxRotation: 45, font: { size: 10 } },
              grid: { color: palette.grid }
            },
            y: {
              suggestedMin: offsetDb > 0 ? 15 : -85,
              suggestedMax: offsetDb > 0 ? 85 : 0,
              title: { display: true, text: t('chartSpecY'), color: palette.muted },
              ticks: { color: palette.text },
              grid: { color: palette.grid }
            }
          }
        }
      });
    }

    function applyMeasurementResult(result, meta, statusMsg, statusTone) {
      currentResult = result;
      currentMeta = meta;
      history.unshift({ result: result, meta: meta });
      if (history.length > LIMITS.MAX_HISTORY_ITEMS) {
        history.pop();
      }
      setExportEnabled(true);
      renderKpis();
      renderBandTable();
      renderHistory();
      renderChart();
      setStatus(statusMsg, statusTone);
    }

    function switchTab(tab) {
      activeTab = tab;
      [
        [tabBandBtn, 'band'],
        [tabEdcBtn, 'edc'],
        [tabSpectrumBtn, 'spectrum']
      ].forEach(function (pair) {
        if (!pair[0]) return;
        var active = pair[1] === tab;
        pair[0].classList.toggle('active', active);
        pair[0].setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (edcSubbar) edcSubbar.classList.toggle('hidden', tab !== 'edc');
      if (spectrumSubbar) spectrumSubbar.classList.toggle('hidden', tab !== 'spectrum');
      renderChart();
    }

    async function switchAppMode(nextMode) {
      if (sensor.isActive()) {
        await sensor.stop();
        await wakeLock.release();
      }
      appMode = nextMode === 'monitor' ? 'monitor' : 'rt60';
      if (modeRt60Btn) modeRt60Btn.classList.toggle('active', appMode === 'rt60');
      if (modeMonitorBtn) modeMonitorBtn.classList.toggle('active', appMode === 'monitor');
      if (recordSecField) recordSecField.classList.toggle('hidden', appMode === 'monitor');
      if (triggerDeltaField) triggerDeltaField.classList.toggle('hidden', appMode === 'monitor');
      updatePrimaryButtonLabel();
      if (appMode === 'monitor') {
        switchTab('spectrum');
      }
    }

    async function handlePrimaryAction() {
      if (sensor.isActive()) {
        await sensor.stop();
        await wakeLock.release();
        updatePrimaryButtonLabel();
        setStatus(t('statusIdle'));
        return;
      }

      if (appMode === 'monitor') {
        try {
          await wakeLock.acquire();
          await sensor.startMonitor({
            intervalMs: 160,
            onFrame: function (frame) {
              updateLevelMeter(frame.rmsDb);
              var spec = Analysis.computeSpectrum(frame.samples, frame.sampleRate, 2048);
              liveSpectrumData = spec.thirdOctave;
              if (activeTab === 'spectrum') {
                renderChart();
              }
            }
          });
          updatePrimaryButtonLabel();
          setStatus(t('statusMonitor'), 'success');
        } catch (_err) {
          await wakeLock.release();
          setStatus(t('statusMicErr'), 'danger');
        }
        return;
      }

      // RT60 Trigger Capture
      try {
        await wakeLock.acquire();
        var recordSec = recordSecSelect ? Number(recordSecSelect.value) : LIMITS.DEFAULT_RECORD_SEC;
        var triggerDelta = triggerDeltaInput ? Number(triggerDeltaInput.value) : LIMITS.DEFAULT_TRIGGER_DELTA_DB;
        await sensor.startTriggerCapture({
          recordSec: recordSec,
          triggerDeltaDb: triggerDelta,
          onLevel: function (ev) {
            updateLevelMeter(ev.rmsDb, ev.noiseFloorDb);
          },
          onTriggered: function () {
            setStatus(t('statusRecording'), 'warn');
          },
          onTimeout: function () {
            wakeLock.release();
            updatePrimaryButtonLabel();
            setStatus(t('statusTimeout'), 'warn');
          },
          onComplete: function (capture) {
            wakeLock.release();
            updatePrimaryButtonLabel();
            var res = Analysis.analyzeImpulseResponse(capture.samples, capture.sampleRate);
            var meta = {
              measuredAt: new Date().toISOString(),
              source: 'microphone',
              roomPreset: roomPresetSelect ? roomPresetSelect.value : 'meeting'
            };
            if (!res.valid) {
              applyMeasurementResult(res, meta, t('statusLowSnr'), 'danger');
            } else if (res.clipped) {
              applyMeasurementResult(res, meta, t('statusClipped'), 'warn');
            } else {
              applyMeasurementResult(res, meta, t('statusDone'), 'success');
            }
          }
        });
        updatePrimaryButtonLabel();
        setStatus(t('statusArmed'), 'warn');
      } catch (_err) {
        await wakeLock.release();
        updatePrimaryButtonLabel();
        setStatus(t('statusMicErr'), 'danger');
      }
    }

    function runDemoMeasurement() {
      var presetId = roomPresetSelect ? roomPresetSelect.value : 'meeting';
      var preset = LIMITS.ROOM_PRESETS[presetId] || LIMITS.ROOM_PRESETS.meeting;
      var recordSec = recordSecSelect ? Number(recordSecSelect.value) : 3.0;
      var demo = Analysis.generateDemoImpulse({
        sampleRate: 48000,
        durationSec: Math.max(3.0, recordSec),
        baseRt60: preset.demoRt60,
        seed: Date.now() & 0xfffffff
      });
      var res = Analysis.analyzeImpulseResponse(demo.samples, demo.sampleRate);
      var meta = {
        measuredAt: new Date().toISOString(),
        source: 'demo',
        roomPreset: presetId
      };
      updateLevelMeter(-12.5, res.noiseFloorDb);
      applyMeasurementResult(res, meta, t('statusDemoDone'), 'success');
    }

    // Lifecycle integration
    var lifecycle = createLifecycleController({
      sensor: sensor,
      wakeLock: wakeLock,
      onInterrupted: function () {
        updatePrimaryButtonLabel();
        setStatus(t('statusBgStopped'), 'warn');
      }
    });

    var initState = lifecycle.resolveInitialMode(global.location ? global.location.search : '', global.sessionStorage);
    if (initState.mode === 'viewer' && viewerBanner) {
      viewerBanner.classList.add('visible');
    }
    if (initState.profile && Number.isFinite(initState.profile.noiseFloorDb)) {
      updateLevelMeter(-80, initState.profile.noiseFloorDb);
    }

    document.addEventListener('visibilitychange', function () {
      lifecycle.handleVisibilityChange(document.visibilityState);
    });
    global.addEventListener('pagehide', function () {
      lifecycle.handlePageHide();
    });
    global.addEventListener('pageshow', function (ev) {
      lifecycle.handlePageShow(Boolean(ev && ev.persisted));
    });

    // Event wiring
    if (themeToggle) {
      themeToggle.addEventListener('click', function () {
        applyTheme(theme === 'dark' ? 'light' : 'dark');
      });
    }
    if (langToggle) {
      langToggle.addEventListener('click', function () {
        applyLang(lang === 'ja' ? 'en' : 'ja');
      });
    }
    if (helpBtn) helpBtn.addEventListener('click', openHelpModal);
    if (closeHelpBtn) closeHelpBtn.addEventListener('click', closeHelpModal);
    if (helpModal) {
      helpModal.addEventListener('click', function (ev) {
        if (ev.target === helpModal) closeHelpModal();
      });
    }
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && helpModal && helpModal.classList.contains('open')) {
        closeHelpModal();
      }
    });

    if (modeRt60Btn) modeRt60Btn.addEventListener('click', function () { switchAppMode('rt60'); });
    if (modeMonitorBtn) modeMonitorBtn.addEventListener('click', function () { switchAppMode('monitor'); });

    if (triggerDeltaInput) {
      triggerDeltaInput.addEventListener('input', function () {
        if (triggerDeltaVal) triggerDeltaVal.textContent = '+' + triggerDeltaInput.value + ' dB';
      });
    }

    if (roomPresetSelect) {
      roomPresetSelect.addEventListener('change', function () {
        if (currentMeta) currentMeta.roomPreset = roomPresetSelect.value;
        renderKpis();
        renderChart();
      });
    }

    if (startMeasureBtn) startMeasureBtn.addEventListener('click', handlePrimaryAction);
    if (demoMeasureBtn) demoMeasureBtn.addEventListener('click', runDemoMeasurement);

    if (tabBandBtn) tabBandBtn.addEventListener('click', function () { switchTab('band'); });
    if (tabEdcBtn) tabEdcBtn.addEventListener('click', function () { switchTab('edc'); });
    if (tabSpectrumBtn) tabSpectrumBtn.addEventListener('click', function () { switchTab('spectrum'); });
    if (edcBandSelect) edcBandSelect.addEventListener('change', renderChart);
    if (calibOffsetInput) calibOffsetInput.addEventListener('input', renderChart);
    if (showNcCheck) showNcCheck.addEventListener('change', renderChart);

    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener('click', function () {
        history = [];
        currentResult = null;
        currentMeta = null;
        setExportEnabled(false);
        renderKpis();
        renderBandTable();
        renderHistory();
        renderChart();
      });
    }

    // Export buttons
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', function () {
        if (!currentResult) return;
        var slug = Exporter.formatTimestampSlug(currentMeta && currentMeta.measuredAt);
        var csv = Exporter.buildCsv(currentResult, currentMeta);
        Exporter.triggerDownload(csv, 'rt60-' + slug + '.csv', 'text/csv;charset=utf-8');
      });
    }
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', function () {
        if (!currentResult) return;
        var slug = Exporter.formatTimestampSlug(currentMeta && currentMeta.measuredAt);
        var json = JSON.stringify(Exporter.buildExportJson(currentResult, currentMeta), null, 2);
        Exporter.triggerDownload(json, 'rt60-' + slug + '.json', 'application/json;charset=utf-8');
      });
    }
    if (exportPngBtn) {
      exportPngBtn.addEventListener('click', function () {
        if (!mainChartCanvas) return;
        var slug = Exporter.formatTimestampSlug(currentMeta && currentMeta.measuredAt);
        Exporter.downloadDataUrl(mainChartCanvas.toDataURL('image/png'), 'rt60-chart-' + slug + '.png');
      });
    }
    if (exportZipBtn) {
      exportZipBtn.addEventListener('click', async function () {
        if (!currentResult) return;
        var slug = Exporter.formatTimestampSlug(currentMeta && currentMeta.measuredAt);
        var pngUrl = mainChartCanvas ? mainChartCanvas.toDataURL('image/png') : null;
        try {
          var blob = await Exporter.buildZipBlob(currentResult, currentMeta, pngUrl);
          Exporter.triggerDownload(blob, 'rt60-bundle-' + slug + '.zip', 'application/zip');
        } catch (_err) {
          setStatus(t('statusImportErr'), 'danger');
        }
      });
    }

    // Import input
    if (importFileInput) {
      importFileInput.addEventListener('change', async function () {
        var file = importFileInput.files && importFileInput.files[0];
        if (!file) return;
        var parsed;
        if (file.name.toLowerCase().endsWith('.zip')) {
          var buf = await file.arrayBuffer();
          parsed = await Importer.parseImportZip(buf);
        } else {
          var text = await file.text();
          parsed = Importer.parseImportJson(text);
        }
        importFileInput.value = '';
        if (!parsed.ok) {
          setStatus(t('statusImportErr'), 'danger');
          return;
        }
        if (roomPresetSelect && parsed.meta && parsed.meta.roomPreset && LIMITS.ROOM_PRESETS[parsed.meta.roomPreset]) {
          roomPresetSelect.value = parsed.meta.roomPreset;
        }
        parsed.meta.source = 'imported';
        applyMeasurementResult(parsed.result, parsed.meta, t('statusImportOk'), 'success');
      });
    }

    applyTheme(theme);
    applyLang(lang);
    setExportEnabled(false);
  }

  var api = {
    createLifecycleController: createLifecycleController,
    I18N: I18N,
    HELP_HTML: HELP_HTML
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.RT60App = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initApp);
      } else {
        initApp();
      }
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
