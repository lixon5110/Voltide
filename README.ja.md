<p align="center"><a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <strong>日本語</strong></p>

<h1 align="center"><img src="UI/mark.svg" width="36" height="36" alt=""> Voltide</h1>
<p align="center">Macのメニューバーで電圧と消費電力を確認。クリックすると、Macとバッテリーへの電力の流れがわかります。</p>

<p align="center">
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.dmg"><img src="docs/images/arm64.svg" width="208" alt="Appleシリコン用 ARM64 DMGをダウンロード"></a>
  &nbsp;
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.dmg"><img src="docs/images/intel.svg" width="208" alt="Intel用 x86_64 DMGをダウンロード"></a>
</p>
<p align="center"><a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.dmg">ユニバーサル版 DMG</a> · <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-preview.html">オフラインプレビュー</a> · <a href="https://github.com/lixon5110/Voltide/releases/tag/v0.2.0">v0.2.0 ベータ版</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/status-ja-dark.png">
    <img src="docs/images/status-ja.png" width="528" alt="表示例。メニューバーに12.14 Vと16.45 Wを表示。アダプタの入力37.57 Wのうち21.12 Wがバッテリーの充電に使われています。">
  </picture>
</p>

## ダウンロード

**macOS 13以降を搭載したMacBook** で使えます。アップルメニュー  から「このMacについて」を開き、「チップ」または「プロセッサ」を確認してください。どの版にも日本語、英語、簡体字中国語が含まれています。初期設定ではシステムの言語に従います。変更するには `⌘,` を押し、**「一般」→「言語」** で選択します。

| このMacについて | アーキテクチャ | インストーラ | 圧縮ファイル |
| --- | --- | --- | --- |
| Appleシリコン（M1、M2、M3、M4など） | ARM64 | [DMGをダウンロード](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.zip) |
| Intelプロセッサ | x86_64 | [DMGをダウンロード](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.zip) |
| 種類がわからない場合や両方のMacで使う場合 | ユニバーサル | [DMGをダウンロード](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.zip) |

DMGを開き、**Voltide** を「アプリケーション」にドラッグしてから起動します。測定に管理者権限は必要ありません。**Intel Macではリアルタイム表示、履歴、CSVの書き出し、通知を利用できます。** 充電の制御には、対応するAppleシリコン搭載MacBookと追加のサービスが必要です。サービスの利用にはmacOS 15以降を推奨します。

> この公開ベータ版はアドホック署名を使用しており、AppleのDeveloper IDによる署名と公証は受けていません。配布元と [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/SHA256SUMS.txt) を確認してください。macOSが起動をブロックした場合は、信頼できることを確認したうえで [Appleの手順](https://support.apple.com/ja-jp/102445) を参照してください。[ソースからのビルド](docs/development.md) も可能です。

## メニューバーの見方

初期設定では、**バッテリー電圧（V）** と **Mac全体の消費電力（W）** を1秒ごとに読み取ります。数値にポインタを合わせると、バッテリー電流、充放電電力、アダプタ入力が表示されます。クリックするとパネルが開き、電力の流れを選ぶと詳細を確認できます。右クリックまたは右上の4つの四角が並ぶボタンでメイン画面を開けます。ウインドウを閉じても測定は続きます。

- **「設定」→「メニューバー」** で、バッテリーの電圧と充放電電力、アダプタの電圧と入力電力、または単独の項目を選べます。残量も表示できます。更新間隔は1秒、2秒、5秒から選べます。センサーの更新にはさらに時間がかかる場合があります。
- **充放電電力** は充電中がプラス、放電中がマイナスです。Mac全体の消費電力を取得できない場合、初期設定では「電池」と明記して充放電電力を表示します。`≈` は推定値、`—` は値を取得できないことを示します。
- **「データ」** では、電圧、残量、温度、3種類の電力を6時間、24時間、7日間のグラフで確認できます。容量、充放電回数、推定最大容量も表示します。取得できる項目は機種により異なります。

## 充電を管理する

対応するMacでは、ほかの充電管理アプリを終了し、**「設定」→「充電サービス」→「インストール」** を選びます。確認後にmacOSが管理者の認証を求めます。VoltideはGitHubから [batt 0.10.0](https://github.com/charlie0129/batt/releases/tag/v0.10.0) をダウンロードし、チェックサムを検証してインストールします。サービスはMacの起動時にroot権限で動作し、このMacの管理者が操作できます。既存の互換性のあるbatt 0.10.xにも接続できます。

- 縦線をドラッグするか、「上限」をクリックして充電上限を選びます。初期値は80%です。直接制御では75%を下回ると充電が再開します。100%に設定すると制限が解除されます。
- 外出前に「今回だけ満充電」を選ぶと、フル充電後に元の上限に戻ります。曜日と時刻を指定して、フル充電や上限の変更を予約することもできます。
- 対応機種では、再充電の間隔、高温時の一時停止、時間制限付きの放電、スリープ、MagSafeランプを設定できます。バッテリーの調整は試験的な機能です。数時間かかることがあり、追加の充放電でバッテリーが消耗します。

<details>
<summary>メイン画面と設定を見る</summary>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/ja-dark.png">
  <img src="docs/images/ja.png" width="748" alt="充電上限と電力の流れを示す概要画面">
</picture>
<p><img src="docs/images/ja-settings.png" width="748" alt="メニューバー、言語、サービス、履歴の設定"></p>
</details>

画面例とオフラインプレビューはサンプルデータを使用しています。HTMLファイルをダウンロードしてブラウザで開くと、Macの設定を変えずに操作を試せます。両アーキテクチャのmacOSビルド環境で起動と画面表示をテストし、充電サービスとの通信は模擬ファームウェアで検証します。充電制限、放電、温度保護はバッテリーを搭載した実機での検証が必要です。

## プライバシーと削除

アカウントは不要です。初期設定では5分ごとに測定値を記録し、直近7日分のデータと60件の操作履歴をこのMacに保存します。「設定」から記録の一時停止、CSVの書き出し、履歴の消去ができます。設定の保存先は `~/Library/Application Support/Voltide/state.json` です。

ウインドウを閉じても通知、スケジュール、温度保護は動作します。アプリを終了するとこれらの機能は停止しますが、サービスによる充電制限や調整が続くことがあります。削除する前に調整を中止して給電を再開し、上限を100%に戻してから **「設定」→「充電サービス」** でVoltideがインストールしたサービスを削除してください。外部サービスは元の方法で管理してください。

[使い方とトラブルシューティング](docs/guide.ja.md) · [ビルドとテスト（英語）](docs/development.md) · [GitHub Actions](https://github.com/lixon5110/Voltide/actions/workflows/macos.yml)

Voltideは独立したプロジェクトです。[batt](https://github.com/charlie0129/batt/tree/v0.10.0) は [GPL v2](https://github.com/charlie0129/batt/blob/v0.10.0/LICENSE) で別途配布されています。[Lucideアイコンのライセンス](UI/Lucide-LICENSE.txt) と [アートワークのソース](Artwork) もご覧ください。
