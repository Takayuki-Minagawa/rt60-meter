(function (global) {
  'use strict';

  var OCTAVE_BANDS = [125, 250, 500, 1000, 2000, 4000];

  var THIRD_OCTAVE_BANDS = [
    63, 80, 100, 125, 160, 200, 250, 315, 400, 500,
    630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000
  ];

  // Simplified reference NC curves (dB) at octave bands 125..4000 Hz
  var NC_CURVES = {
    NC25: { 125: 44, 250: 37, 500: 31, 1000: 27, 2000: 24, 4000: 22 },
    NC35: { 125: 52, 250: 45, 500: 40, 1000: 36, 2000: 34, 4000: 33 },
    NC45: { 125: 60, 250: 54, 500: 49, 1000: 46, 2000: 44, 4000: 43 },
    NC55: { 125: 67, 250: 62, 500: 58, 1000: 56, 2000: 54, 4000: 53 }
  };

  var ROOM_PRESETS = {
    living: {
      id: 'living',
      labelJa: '住宅リビング',
      labelEn: 'Living Room',
      minRt60: 0.4,
      maxRt60: 0.6,
      demoRt60: 0.55
    },
    meeting: {
      id: 'meeting',
      labelJa: '会議室',
      labelEn: 'Meeting Room',
      minRt60: 0.4,
      maxRt60: 0.7,
      demoRt60: 0.65
    },
    classroom: {
      id: 'classroom',
      labelJa: '教室',
      labelEn: 'Classroom',
      minRt60: 0.5,
      maxRt60: 0.7,
      demoRt60: 0.75
    },
    hall: {
      id: 'hall',
      labelJa: '小ホール・講堂',
      labelEn: 'Small Hall',
      minRt60: 0.8,
      maxRt60: 1.2,
      demoRt60: 1.05
    },
    studio: {
      id: 'studio',
      labelJa: '録音室・書斎',
      labelEn: 'Studio / Study',
      minRt60: 0.25,
      maxRt60: 0.45,
      demoRt60: 0.35
    }
  };

  var LIMITS = {
    APP_VERSION: '0.1.0',
    PROFILE_STORAGE_KEY: 'rt60_profile',
    THEME_STORAGE_KEY: 'rt60_theme',
    LANG_STORAGE_KEY: 'rt60_lang',
    MAX_RECORD_SEC: 10,
    DEFAULT_RECORD_SEC: 3,
    ALLOWED_RECORD_SECS: [2, 3, 5],
    PRE_TRIGGER_SEC: 0.2,
    MAX_SAMPLES: 480000,
    MIN_SAMPLES: 1024,
    MIN_SAMPLE_RATE: 8000,
    MAX_SAMPLE_RATE: 192000,
    DEFAULT_TRIGGER_DELTA_DB: 20,
    MIN_TRIGGER_DELTA_DB: 10,
    MAX_TRIGGER_DELTA_DB: 35,
    ARM_TIMEOUT_SEC: 30,
    CLIP_THRESHOLD: 0.99,
    CLIP_CONSECUTIVE: 3,
    MIN_VALID_SNR_DB: 20,
    GOOD_SNR_DB: 30,
    T30_MIN_SNR_DB: 45,
    MIN_VALID_R2: 0.85,
    GOOD_R2: 0.95,
    MIN_RT60_SEC: 0.05,
    MAX_RT60_SEC: 10.0,
    MAX_HISTORY_ITEMS: 5,
    FFT_SIZE: 4096,
    OCTAVE_BANDS: OCTAVE_BANDS,
    THIRD_OCTAVE_BANDS: THIRD_OCTAVE_BANDS,
    NC_CURVES: NC_CURVES,
    ROOM_PRESETS: ROOM_PRESETS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LIMITS;
  } else {
    global.RT60Limits = LIMITS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
