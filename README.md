# Room Acoustics RT60 Analyzer（室内音響・残響時間 RT60 ＆ 周波数特性アナライザ）

**公開URL / Live App:** https://takayuki-minagawa.github.io/rt60-meter/

スマートフォンの内蔵マイク（Web Audio API）を使って、手拍子などの衝撃音から室内の**残響時間（RT60 / T20・T30）**と**オクターブ帯域別減衰曲線（EDC）・1/3オクターブスペクトル**を計測・可視化する、ビルド不要・完全ローカル実行の静的Webアプリです。

A zero-build, zero-dependency static Web app that estimates room reverberation time (**RT60** via Schroeder backward integration and **T20/T30** linear regression) and frequency characteristics directly in the browser using Web Audio API.

---

## 免責事項 / Disclaimer

> **重要 / Important**
> 本アプリは簡易計測・参考用途です。厳密な建築音響測定・性能評価には規格（JIS A 1409 / ISO 3382等）に基づく専用計測器を使用してください。
>
> This application is for simplified reference estimation only. For formal architectural acoustics measurements and compliance evaluations, use dedicated calibrated instruments conforming to JIS A 1409 / ISO 3382.

---

## 主な機能 / Key Features

- **手拍子自動トリガ録音（RT60計測）**
  - `echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false` を指定した生音声取得
  - プリトリガ（0.2秒）付きリングバッファで衝撃音の立ち上がりを逃さず収録
- **純粋JavaScript DSP解析（外部サーバー非送信）**
  - 1/1オクターブバンドフィルタバンク（`125 / 250 / 500 / 1000 / 2000 / 4000 Hz`、双一次変換2次Butterworth biquad×2段）
  - シュレーダー逆方向積分（EDC: Energy Decay Curve）＋ノイズフロア減算・クロスポイント打切り
  - $T_{20}$（$-5\sim-25\text{ dB}$）および高SNR時の $T_{30}$（$-5\sim-35\text{ dB}$）線形回帰による $T_{60}$ 推定、決定係数 $R^2$・SNR 信頼度判定
  - Radix-2 Cooley-Tukey FFT + Hann窓による 1/3 オクターブスペクトル解析（任意オフセット＋簡易NC曲線表示対応）
- **用途別推奨RT60ゾーン比較**
  - 住宅リビング（`0.4–0.6 s`）、会議室（`0.4–0.7 s`）、教室（`0.5–0.7 s`）、小ホール（`0.8–1.2 s`）、録音室・書斎（`0.25–0.45 s`）
- **デモ計測＆閲覧モード（マイク不要）**
  - PCやマイク権限なしでも「デモ計測（合成残響音）」ボタンで帯域別減衰する合成インパルス応答を解析・グラフ表示可能
- **エクスポート / インポート**
  - CSV / JSON / PNG / ZIP（JSZip）出力、および保存済み JSON / ZIP の読み込み復元
- **UI/UX・アクセシビリティ**
  - ダークテーマ（既定）／ライトテーマ切替（グラフ配色連動）
  - 日本語（既定）／英語切替、日英簡易マニュアルモーダル（`#helpModal`）
  - Screen Wake Lock API、`visibilitychange` / `pagehide` 時の安全なマイク・Wake Lock解放

---

## 画面フロー / Screen Flow

1. **`index.html`（トップ・環境診断）**：概要・免責事項 → 規約同意 → HTTPS・マイク権限・サンプルレート・暗騒音（1.5秒）診断 → `sessionStorage` へプロファイル保存 → 計測画面または閲覧・デモモードへ遷移
2. **`app/index.html`（計測・解析画面）**：RT60計測 / リアルタイム周波数モニタ、帯域別RT60棒グラフ・EDC減衰曲線・スペクトル表示、履歴比較、CSV/JSON/PNG/ZIP入出力

---

## ローカル実行・テスト / Local Development & Tests

ビルド不要の静的サイトです。ローカルHTTPサーバー（`localhost` はセキュアコンテキスト扱い）で開いてください：

```bash
# ローカル配信例 (Python 3)
python3 -m http.server 8080
# ブラウザで http://localhost:8080/ を開く
```

構文チェックおよびNode.js標準テストランナー（Node.js 22+、外部依存ゼロ）：

```bash
npm run check
npm test
```

---

## プライバシーと外部ライブラリ / Privacy & Third-Party Libraries

- 録音データおよび解析結果は**一切外部サーバーへ送信されません**（完全ブラウザ内処理）。
- グラフ描画とZIP出力のため、以下のライブラリのみ jsDelivr CDN から SRI（Subresource Integrity）検証付きで読み込みます：
  - Chart.js v4.5.1 (MIT)
  - JSZip v3.10.1 (MIT)
- 詳細は [`THIRD-PARTY-NOTICES`](./THIRD-PARTY-NOTICES) および [`legal/privacy.html`](./legal/privacy.html) をご覧ください。

---

## ライセンス / License

[MIT License](./LICENSE) — Copyright (c) 2026 mina25
