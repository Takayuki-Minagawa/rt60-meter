(function (global) {
  'use strict';

  var PROFILE_STORAGE_KEY = 'rt60_profile';
  var THEME_STORAGE_KEY = 'rt60_theme';
  var LANG_STORAGE_KEY = 'rt60_lang';

  var I18N = {
    ja: {
      appTitle: '室内音響 RT60 アナライザ',
      appSubtitle: '残響時間 ＆ 周波数特性（ローカル計測）',
      overviewTitle: 'アプリ概要',
      overviewDesc: 'スマートフォンのマイクを使い、手拍子などの衝撃音から室内の残響時間（T60 / T20・T30）とオクターブバンド別特性をブラウザ内のみで解析します。',
      feat1: '125 Hz〜4 kHz 帯域別 RT60 ＆ シュレーダー減衰曲線（EDC）',
      feat2: '住宅リビング・会議室・教室など用途別推奨ゾーン比較',
      feat3: '完全ローカル処理（録音データや解析結果は一切外部送信されません）',
      feat4: 'PCやマイクなし環境でも「閲覧・デモモード」で合成残響音を体験可能',
      disclaimerHead: '免責事項（簡易計測・参考用途）',
      disclaimerBody: '本アプリは簡易計測・参考用途です。厳密な建築音響測定・性能評価には規格（JIS A 1409 / ISO 3382等）に基づく専用計測器を使用してください。',
      consentTitle: '1. 規約への同意',
      termsLink: '利用規約を読む',
      privacyLink: 'プライバシーポリシーを読む',
      consentLabel: '利用規約・プライバシーポリシーおよび簡易計測の免責事項に同意します。',
      diagTitle: '2. マイク・環境診断',
      diagHint: '静かな状態で「マイクチェック開始」を押すと、HTTPS・マイク権限・サンプルレート・暗騒音（1.5秒）を確認します。',
      startDiagBtn: 'マイクチェック開始',
      runningDiagBtn: '診断中…（静かにしてください）',
      stepHttpsLabel: 'HTTPS / セキュア接続',
      stepMicLabel: 'マイク権限（自動補正OFF）',
      stepSrLabel: 'サンプルレート',
      stepNoiseLabel: '暗騒音レベル（ノイズフロア）',
      diagWait: '規約に同意してからマイクチェックを開始するか、閲覧・デモモードで進んでください。',
      diagReady: '同意済みです。「マイクチェック開始」または「閲覧・デモモード」を選択できます。',
      diagOk: '診断完了：計測準備が整いました。「計測画面へ進む」を押してください。',
      diagWarn: '診断完了（注意あり）：計測は可能ですが、暗騒音やサンプルレートにご注意ください。',
      diagNg: 'マイクを利用できませんでした。設定を確認するか「閲覧・デモモード」をご利用ください。',
      proceedAppBtn: '計測画面へ進む',
      viewerModeBtn: '閲覧・デモモードで進む（マイク不要）',
      badgeWait: '待機',
      badgeOk: 'OK',
      badgeWarn: '注意',
      badgeNg: 'NG',
      httpsOk: 'セキュア接続',
      httpsNg: 'HTTPSが必要です',
      micOk: '許可済み',
      micUnsupported: 'マイクAPI非対応',
      micDenied: '権限が拒否されました',
      noiseQuiet: '静か（良好）',
      noiseModerate: 'やや騒音あり',
      noiseLoud: '騒音が高い（SNR低下注意）'
    },
    en: {
      appTitle: 'Room Acoustics RT60 Analyzer',
      appSubtitle: 'Reverberation Time & Frequency Spectrum (Local DSP)',
      overviewTitle: 'Overview',
      overviewDesc: 'Estimate room reverberation time (RT60 via T20/T30) and octave-band decay curves from hand-clap impulses using your device microphone—100% locally in the browser.',
      feat1: 'Octave-band RT60 (125 Hz – 4 kHz) & Schroeder Energy Decay Curve (EDC)',
      feat2: 'Recommended RT60 target zones for living rooms, meeting rooms, classrooms, and halls',
      feat3: '100% local processing (no audio or results are ever uploaded)',
      feat4: 'Viewer / Demo mode works without a microphone using synthetic room impulses',
      disclaimerHead: 'Disclaimer (Reference Estimation Only)',
      disclaimerBody: 'This app is for simplified reference estimation only. For formal building acoustics measurements, use dedicated calibrated instruments conforming to JIS A 1409 / ISO 3382.',
      consentTitle: '1. Agreement',
      termsLink: 'Read Terms of Use',
      privacyLink: 'Read Privacy Policy',
      consentLabel: 'I agree to the Terms of Use, Privacy Policy, and simplified measurement disclaimer.',
      diagTitle: '2. Microphone & Environment Check',
      diagHint: 'Keep the room quiet and tap "Start Mic Check" to verify HTTPS, microphone permission, sample rate, and background noise floor (1.5 s).',
      startDiagBtn: 'Start Mic Check',
      runningDiagBtn: 'Checking... (please stay quiet)',
      stepHttpsLabel: 'HTTPS / Secure Context',
      stepMicLabel: 'Microphone Permission (Raw Audio)',
      stepSrLabel: 'Sample Rate',
      stepNoiseLabel: 'Background Noise Floor',
      diagWait: 'Please accept the terms above, then start the mic check or open Viewer / Demo Mode.',
      diagReady: 'Terms accepted. Start the mic check or proceed in Viewer / Demo Mode.',
      diagOk: 'Check passed: Ready to measure. Tap "Proceed to Measurement".',
      diagWarn: 'Check completed with warnings: Measurement is available, though noise or sample rate may limit accuracy.',
      diagNg: 'Microphone unavailable. Check browser permissions or use Viewer / Demo Mode.',
      proceedAppBtn: 'Proceed to Measurement',
      viewerModeBtn: 'Open Viewer / Demo Mode (No Mic)',
      badgeWait: 'WAIT',
      badgeOk: 'OK',
      badgeWarn: 'WARN',
      badgeNg: 'NG',
      httpsOk: 'Secure context',
      httpsNg: 'HTTPS required',
      micOk: 'Granted',
      micUnsupported: 'getUserMedia unsupported',
      micDenied: 'Permission denied',
      noiseQuiet: 'Quiet (good)',
      noiseModerate: 'Moderate background noise',
      noiseLoud: 'High noise floor (low SNR risk)'
    }
  };

  function isSecureOrigin(loc) {
    if (!loc) return false;
    var protocol = loc.protocol || '';
    var hostname = (loc.hostname || '').toLowerCase();
    if (protocol === 'https:') return true;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
      return true;
    }
    return false;
  }

  function computeRmsDbfs(samples) {
    if (!samples || !samples.length) return -100;
    var sumSq = 0;
    var count = 0;
    for (var i = 0; i < samples.length; i++) {
      var v = samples[i];
      if (Number.isFinite(v)) {
        sumSq += v * v;
        count++;
      }
    }
    if (count === 0) return -100;
    var rms = Math.sqrt(sumSq / count);
    if (rms <= 1e-5) return -100;
    var db = 20 * Math.log10(rms);
    return Math.max(-100, Math.min(0, db));
  }

  function evaluateSampleRate(sampleRate) {
    if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
      return { status: 'ng', maxOctaveBand: 0 };
    }
    if (sampleRate >= 44100) {
      return { status: 'ok', maxOctaveBand: 4000 };
    }
    if (sampleRate >= 16000) {
      return { status: 'warn', maxOctaveBand: 4000 };
    }
    if (sampleRate >= 8000) {
      return { status: 'warn', maxOctaveBand: 2000 };
    }
    return { status: 'ng', maxOctaveBand: 1000 };
  }

  function evaluateNoiseFloor(noiseDbfs) {
    if (!Number.isFinite(noiseDbfs)) {
      return { status: 'warn', level: 'moderate' };
    }
    if (noiseDbfs <= -45) {
      return { status: 'ok', level: 'quiet' };
    }
    if (noiseDbfs <= -30) {
      return { status: 'warn', level: 'moderate' };
    }
    return { status: 'warn', level: 'loud' };
  }

  function buildDiagnosticProfile(input) {
    var secure = Boolean(input && input.secure);
    var micGranted = Boolean(input && input.micGranted);
    var sampleRate = Number(input && input.sampleRate) || 0;
    var noiseFloorDb = Number.isFinite(input && input.noiseFloorDb) ? Number(input.noiseFloorDb) : -100;
    var mode = (input && input.mode) || (micGranted ? 'measure' : 'viewer');

    var srEval = evaluateSampleRate(sampleRate);
    var noiseEval = evaluateNoiseFloor(noiseFloorDb);

    var status = 'ok';
    if (!secure || !micGranted || srEval.status === 'ng') {
      status = 'ng';
    } else if (srEval.status === 'warn' || noiseEval.status === 'warn') {
      status = 'warn';
    }

    return {
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      mode: mode,
      status: status,
      secure: secure,
      micGranted: micGranted,
      sampleRate: sampleRate,
      noiseFloorDb: Math.round(noiseFloorDb * 10) / 10,
      sampleRateStatus: srEval.status,
      noiseStatus: noiseEval.status,
      noiseLevel: noiseEval.level,
      error: (input && input.error) || null
    };
  }

  function saveProfile(storage, profile) {
    if (!storage || typeof storage.setItem !== 'function') return false;
    try {
      storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function loadProfile(storage) {
    if (!storage || typeof storage.getItem !== 'function') return null;
    try {
      var raw = storage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_err) {
      return null;
    }
  }

  function initPage() {
    if (typeof document === 'undefined') return;

    var lang = 'ja';
    try {
      var savedLang = global.localStorage && global.localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang === 'ja' || savedLang === 'en') lang = savedLang;
    } catch (_e) {}

    var theme = 'dark';
    try {
      var savedTheme = global.localStorage && global.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') theme = savedTheme;
    } catch (_e) {}

    var langToggle = document.getElementById('langToggle');
    var themeToggle = document.getElementById('themeToggle');
    var consentCheck = document.getElementById('consentCheck');
    var startDiagBtn = document.getElementById('startDiagBtn');
    var proceedAppBtn = document.getElementById('proceedAppBtn');
    var viewerModeBtn = document.getElementById('viewerModeBtn');
    var diagStatus = document.getElementById('diagStatus');

    var diagDone = false;
    var diagPassed = false;
    var diagState = 'wait';

    function t(key) {
      return (I18N[lang] && I18N[lang][key]) || I18N.ja[key] || key;
    }

    function applyTheme(nextTheme) {
      theme = nextTheme === 'light' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      if (themeToggle) {
        themeToggle.textContent = theme === 'light' ? '🌙' : '☀';
      }
      try {
        if (global.localStorage) global.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch (_e) {}
    }

    function applyLang(nextLang) {
      lang = nextLang === 'en' ? 'en' : 'ja';
      document.documentElement.lang = lang;
      if (langToggle) {
        langToggle.textContent = lang === 'ja' ? 'EN' : 'JA';
      }
      var nodes = document.querySelectorAll('[data-i18n]');
      for (var i = 0; i < nodes.length; i++) {
        var key = nodes[i].getAttribute('data-i18n');
        if (key && I18N[lang][key]) {
          nodes[i].textContent = I18N[lang][key];
        }
      }
      if (!diagDone) {
        setBadge('stepHttpsBadge', 'wait', t('badgeWait'));
        setBadge('stepMicBadge', 'wait', t('badgeWait'));
        setBadge('stepSrBadge', 'wait', t('badgeWait'));
        setBadge('stepNoiseBadge', 'wait', t('badgeWait'));
        if (diagStatus) {
          diagStatus.textContent = consentCheck && consentCheck.checked ? t('diagReady') : t('diagWait');
        }
      } else if (diagStatus) {
        if (diagState === 'ok') diagStatus.textContent = t('diagOk');
        else if (diagState === 'warn') diagStatus.textContent = t('diagWarn');
        else if (diagState === 'ng') diagStatus.textContent = t('diagNg');
      }
      try {
        if (global.localStorage) global.localStorage.setItem(LANG_STORAGE_KEY, lang);
      } catch (_e) {}
    }

    function setBadge(id, kind, text) {
      var el = document.getElementById(id);
      if (!el) return;
      el.className = 'badge' + (kind === 'ok' ? ' badge-ok' : kind === 'warn' ? ' badge-warn' : kind === 'ng' ? ' badge-ng' : '');
      el.textContent = text;
    }

    function setDetail(id, text) {
      var el = document.getElementById(id);
      if (el) el.textContent = text;
    }

    function updateConsentState() {
      var agreed = Boolean(consentCheck && consentCheck.checked);
      if (startDiagBtn) startDiagBtn.disabled = !agreed;
      if (viewerModeBtn) {
        viewerModeBtn.setAttribute('aria-disabled', agreed ? 'false' : 'true');
      }
      if (proceedAppBtn) {
        proceedAppBtn.setAttribute('aria-disabled', agreed && diagPassed ? 'false' : 'true');
      }
      if (!diagDone && diagStatus) {
        diagStatus.textContent = agreed ? t('diagReady') : t('diagWait');
      }
    }

    async function measureNoiseFloor(stream, audioCtx, durationMs) {
      var source = audioCtx.createMediaStreamSource(stream);
      var analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      var buf = new Float32Array(analyser.fftSize);
      var dbSamples = [];
      var start = Date.now();
      while (Date.now() - start < durationMs) {
        analyser.getFloatTimeDomainData(buf);
        dbSamples.push(computeRmsDbfs(buf));
        await new Promise(function (resolve) { setTimeout(resolve, 100); });
      }
      source.disconnect();

      if (!dbSamples.length) return -100;
      dbSamples.sort(function (a, b) { return a - b; });
      return dbSamples[Math.floor(dbSamples.length / 2)];
    }

    async function runDiagnostics() {
      if (!consentCheck || !consentCheck.checked) return;
      if (startDiagBtn) {
        startDiagBtn.disabled = true;
        startDiagBtn.textContent = t('runningDiagBtn');
      }

      var secure = isSecureOrigin(global.location) || Boolean(global.isSecureContext);
      setBadge('stepHttpsBadge', secure ? 'ok' : 'ng', secure ? t('badgeOk') : t('badgeNg'));
      setDetail('stepHttpsDetail', secure ? t('httpsOk') : t('httpsNg'));

      var stream = null;
      var audioCtx = null;
      var micGranted = false;
      var sampleRate = 0;
      var noiseFloorDb = -100;
      var errMsg = null;

      try {
        if (!secure) {
          throw new Error('Insecure context');
        }
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
          setBadge('stepMicBadge', 'ng', t('badgeNg'));
          setDetail('stepMicDetail', t('micUnsupported'));
          throw new Error('getUserMedia unavailable');
        }

        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 1
          }
        });
        micGranted = true;
        setBadge('stepMicBadge', 'ok', t('badgeOk'));
        setDetail('stepMicDetail', t('micOk'));

        var AudioCtx = global.AudioContext || global.webkitAudioContext;
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          await audioCtx.resume();
        }
        sampleRate = audioCtx.sampleRate || 0;
        var srEval = evaluateSampleRate(sampleRate);
        setBadge('stepSrBadge', srEval.status, t(srEval.status === 'ok' ? 'badgeOk' : srEval.status === 'warn' ? 'badgeWarn' : 'badgeNg'));
        setDetail('stepSrDetail', sampleRate ? (sampleRate + ' Hz') : '-');

        noiseFloorDb = await measureNoiseFloor(stream, audioCtx, 1500);
        var noiseEval = evaluateNoiseFloor(noiseFloorDb);
        setBadge('stepNoiseBadge', noiseEval.status, t(noiseEval.status === 'ok' ? 'badgeOk' : 'badgeWarn'));
        var noiseDesc = noiseEval.level === 'quiet' ? t('noiseQuiet') : noiseEval.level === 'moderate' ? t('noiseModerate') : t('noiseLoud');
        setDetail('stepNoiseDetail', noiseFloorDb.toFixed(1) + ' dBFS (' + noiseDesc + ')');
      } catch (err) {
        errMsg = (err && err.message) || String(err);
        if (!micGranted) {
          setBadge('stepMicBadge', 'ng', t('badgeNg'));
          setDetail('stepMicDetail', t('micDenied'));
        }
      } finally {
        if (stream && typeof stream.getTracks === 'function') {
          stream.getTracks().forEach(function (track) { track.stop(); });
        }
        if (audioCtx && typeof audioCtx.close === 'function') {
          try { await audioCtx.close(); } catch (_e) {}
        }
      }

      var profile = buildDiagnosticProfile({
        secure: secure,
        micGranted: micGranted,
        sampleRate: sampleRate,
        noiseFloorDb: noiseFloorDb,
        mode: micGranted && secure ? 'measure' : 'viewer',
        error: errMsg
      });
      saveProfile(global.sessionStorage, profile);

      diagDone = true;
      diagState = profile.status;
      diagPassed = profile.status === 'ok' || profile.status === 'warn';

      if (diagStatus) {
        diagStatus.textContent = profile.status === 'ok' ? t('diagOk') : profile.status === 'warn' ? t('diagWarn') : t('diagNg');
      }
      if (startDiagBtn) {
        startDiagBtn.disabled = false;
        startDiagBtn.textContent = t('startDiagBtn');
      }
      updateConsentState();
    }

    applyTheme(theme);
    applyLang(lang);
    updateConsentState();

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
    if (consentCheck) {
      consentCheck.addEventListener('change', updateConsentState);
    }
    if (startDiagBtn) {
      startDiagBtn.addEventListener('click', runDiagnostics);
    }
    if (viewerModeBtn) {
      viewerModeBtn.addEventListener('click', function () {
        var profile = buildDiagnosticProfile({
          secure: isSecureOrigin(global.location) || Boolean(global.isSecureContext),
          micGranted: false,
          sampleRate: 48000,
          noiseFloorDb: -65,
          mode: 'viewer'
        });
        saveProfile(global.sessionStorage, profile);
      });
    }
  }

  var api = {
    PROFILE_STORAGE_KEY: PROFILE_STORAGE_KEY,
    THEME_STORAGE_KEY: THEME_STORAGE_KEY,
    LANG_STORAGE_KEY: LANG_STORAGE_KEY,
    isSecureOrigin: isSecureOrigin,
    computeRmsDbfs: computeRmsDbfs,
    evaluateSampleRate: evaluateSampleRate,
    evaluateNoiseFloor: evaluateNoiseFloor,
    buildDiagnosticProfile: buildDiagnosticProfile,
    saveProfile: saveProfile,
    loadProfile: loadProfile
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.RT60Diagnostics = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
      } else {
        initPage();
      }
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
