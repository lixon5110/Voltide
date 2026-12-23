<p align="center"><a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <strong>日本語</strong></p>

<h1 align="center"><img src="UI/mark.svg" width="36" height="36" alt=""> Voltide</h1>
<p align="center">Macのメニューバーで電圧と充放電電力を確認。クリックすると電力の流れがわかります。</p>

<p align="center">
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-arm64.dmg"><img src="docs/images/arm64.svg" width="208" alt="Appleシリコン用 ARM64 DMGをダウンロード"></a>
  &nbsp;
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-intel-x86_64.dmg"><img src="docs/images/intel.svg" width="208" alt="Intel用 x86_64 DMGをダウンロード"></a>
</p>
<p align="center"><a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-universal.dmg">ユニバーサル版 DMG</a> · <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-preview.html">オフラインプレビュー</a> · <a href="https://github.com/lixon5110/Voltide/releases/tag/v0.4.1">v0.4.1 ベータ版</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/status-ja-dark.png">
    <img src="docs/images/status-ja.png" width="528" alt="表示例。メニューバーに12.14 Vと+21.12 Wを表示。アダプタの入力37.57 Wのうち21.12 Wがバッテリーの充電に使われています。">
  </picture>
</p>

## セキュリティ設定を変更せずにインストールする

ダウンロードしたアプリがmacOSにブロックされた場合は、このバージョンをお使いのMacでビルドできます。起動中のVoltideを `⌘Q` で終了し、ソースを確認してから、ターミナルに次の1行を貼り付けてください。

```sh
(d=$(mktemp -d) && /usr/bin/git -c advice.detachedHead=false clone -q --depth 1 -b v0.4.1 https://github.com/lixon5110/Voltide.git "$d" && /bin/bash "$d/scripts/install-local.sh" ja)
```

Appleのコマンドラインツールが必要です。インストール画面が表示されたら、完了後にコマンドをもう一度実行してください。ユニバーサル版をビルドし、「アプリケーション」にインストールして起動します。新規インストールで書き込み権限がない場合は `~/Applications` を使用します。`sudo` は不要です。セキュリティ設定は変更せず、充電サービスもインストールしません。

## 日本語版をダウンロード

**macOS 13以降のMacBook** に対応しています。このページから入手したアプリは、システムの言語にかかわらず、初回は日本語で開きます。標準版は[简体中文](README.md)です。[English](README.en.md)も選べます。インストールするのは1つだけです。

| このMacについて | アーキテクチャ | インストーラ | 圧縮ファイル |
| --- | --- | --- | --- |
| Appleシリコン（M1、M2、M3、M4など） | ARM64 | [DMGをダウンロード](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-arm64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-arm64.zip) |
| Intelプロセッサ | x86_64 | [DMGをダウンロード](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-intel-x86_64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-intel-x86_64.zip) |
| 種類がわからない場合や両方のMacで使う場合 | ユニバーサル | [DMGをダウンロード](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-universal.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-universal.zip) |

アップルメニュー  →「このMacについて」でチップやプロセッサを確認します。DMGを開き、左の **Voltide** を右の **アプリケーション** にドラッグします。コピーが終わったら「アプリケーション」から起動してください。`⌘,` を押すと「一般」→「言語」で別の言語や「システムに合わせる」を選べます。

<p align="center"><img src="docs/images/installer-ja.png" width="530" alt="インストールの説明図。左のVoltideを右のアプリケーションにドラッグします"></p>

> この公開ベータ版はアドホック署名を使用しています。AppleのDeveloper ID署名と公証は受けていません。入手元と [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/SHA256SUMS.txt) を確認してください。起動がブロックされた場合は [Appleの案内](https://support.apple.com/ja-jp/102445) を参照するか、[ソースからビルド](docs/development.md) してください。

## メニューバーの読み方

`12.14 V  +21.12 W` はバッテリーの電圧が12.14ボルト、充電電力が21.12ワットという意味です。**プラスは充電、マイナスは放電** です。上の例ではアダプタから37.57 Wが供給され、Macが16.45 Wを使っています。数値にポインタを合わせると詳細が表示され、クリックするとポップオーバーが開きます。電力の流れをクリックするとリアルタイムのグラフが開きます。`≈` は推定値、`—` は測定値なしを表します。

- **メニューバー** ではMacの消費電力、アダプタの入力、単独の値に切り替えたり、残量を追加したりできます。更新間隔は標準の1秒のほか、2秒、5秒を選べます。センサーの更新が遅い場合もあります。
- **ポップオーバー** では電力の流れと電圧、電流、電力の表示を選べます。充電中、充電停止中、バッテリー駆動、両方からの給電で図が変わります。アニメーションをオフにでき、macOSの「視差効果を減らす」にも対応しています。
- **数値を右クリック** するか、右上の四角いボタンを押すとダッシュボードが開き、Dockにアイコンが表示されます。赤いボタンまたは `⌘W` で閉じるとDockのアイコンが消え、メニューバーの測定は続きます。終了は `⌘Q` です。

サイドバー下部の外観アイコン、または `⌘,` で開く設定から「自動」「ライト」「ダーク」を選べます。メニューバーのポップオーバーとウインドウの外観は連動し、グラフのカーソル位置は変わりません。「透明度を下げる」「コントラストを上げる」「視差効果を減らす」にも対応しています。

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/ja-dark.png">
  <img src="docs/images/ja.png" width="1064" alt="バッテリーとアダプタの仕様、グラフ、電力の流れとバッテリーの状態">
</picture></p>

## 瞬間的な変化と1週間の傾向

**電力モニター** では直近1分、5分、30分の充放電電力、電圧、電流、消費電力、アダプタの入力電力と電圧、温度を確認できます。ポインタや矢印キーで時刻ごとの値を表示します。充電量と放電量はスリープや欠測を除いてWh単位で別々に推定します。選んだ範囲はCSVに書き出せます。

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/ja-power-cursor-dark.png"><img src="docs/images/ja-power-cursor.png" width="930" alt="充放電電力の平均と最大値、測定時刻、充放電量"></picture></p>

**状態と履歴** は6時間、24時間、7日間から選べます。設定ではバッテリー残量の通知に加え、バッテリー駆動時に放電電力が指定値以上の状態で2分間続いたときの通知を設定できます。ダッシュボードに表示するCPU使用率はアプリのメインプロセスが対象です。一覧はオフにできます。

macOS 26ではサイドバーとポップオーバーにLiquid Glassを使用し、それ以前のバージョンではシステムの半透明素材を使用します。画面例とオフラインプレビューにはサンプルデータを使用しています。インストール画面は説明用のイラストです。

## バッテリーの健康スコアを確認する

ダッシュボードの「バッテリーの状態」の横にある数字をクリックするか、`⌘3` で **状態と履歴** を開きます。下の例では、容量維持率は96%、設計回数1,000回に対して充放電回数は126回です。1点を引いた **95点** がスコアです。「計算方法」でお使いのMacの内訳を確認できます。

満充電容量または設計容量を取得できない場合は `—` を表示します。充放電回数か設計回数が不明な場合は減点しません。macOSが報告する状態によって上限が変わります。スコアはVoltideがこのMacで計算する目安で、充電設定には影響しません。修理についてはmacOSの案内に従ってください。

**バッテリーの検出**　Appleシリコン版とIntel版の両方で、スリープ解除後に測定値が不足している場合は再取得します。残量が不明でも、取得できた電圧と電力は表示します。

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/ja-health-dark.png">
  <img src="docs/images/ja-health.png" width="860" alt="サンプルの健康スコア95点、容量維持率96%、過去24時間の電圧グラフ。">
</picture></p>

## オプションの充電管理

測定、通知、書き出しには管理者権限が不要です。**Intel版は測定機能のみです。** 対応するAppleシリコン搭載MacBookで充電を管理するには、ほかの充電管理アプリを終了し、「設定」→「充電サービス」からインストールします。macOS 15以降を推奨します。管理者の承認後に [batt 0.10.0](https://github.com/charlie0129/batt/releases/tag/v0.10.0) をダウンロードして検証し、システム起動時に動くrootサービスを登録します。ローカル管理者はこのサービスにアクセスできます。

- 縦のマーカーをドラッグすると上限を変更できます。初期値は80%で、直接制御では75%を下回ると充電を再開します。100%に戻すと上限が解除されます。
- 今回だけのフル充電と曜日ごとの予約に対応します。機種に応じて、セーリングモード、高温時の一時停止、時間制限付き放電、スリープ設定、試験的なバッテリー調整が使えます。調整には数時間かかり、バッテリーを消耗します。
- **MagSafeのランプはシステムに任せます。** Voltideはランプの色を変更する命令を送りません。新規サービスではランプ制御を無効にします。充電状態に応じて自然に色が変わることはあります。既存のサービスが制御している場合は設定を維持し、画面に通知します。

両アーキテクチャのmacOSビルド環境で起動と画面表示をテストします。充電機能の通信テストには模擬ファームウェアを使います。実際の充電制御、温度保護、MagSafeの色は実機での確認が必要です。

## プライバシーと削除

アカウントは不要です。直近30分の測定値はメモリ内だけに保持します。履歴は初期設定で5分ごとに記録し、直近7日分と操作履歴60件をMacに保存します。アプリ名とアイコンは記録しません。設定の保存先は `~/Library/Application Support/Voltide/state.json` です。設定から履歴を一時停止し、CSVへの書き出しやデータの消去ができます。

ウインドウを閉じても通知、スケジュール、高温時の保護は続きます。アプリを終了してもサービスによる上限や調整は続く場合があります。削除前に調整を中止し、給電を再開して上限を100%に戻し、「設定」→「充電サービス」から管理対象のサービスを削除してください。外部サービスは元のインストール方法で管理します。

[使い方とトラブル対処](docs/guide.ja.md) · [ビルドとテスト](docs/development.md) · [GitHub Actions](https://github.com/lixon5110/Voltide/actions/workflows/macos.yml)

Voltideは独立したプロジェクトです。[batt](https://github.com/charlie0129/batt/tree/v0.10.0) は [GPL v2](https://github.com/charlie0129/batt/blob/v0.10.0/LICENSE) で別途配布されています。[Lucideアイコンのライセンス](UI/Lucide-LICENSE.txt) と [アートワークのソース](Artwork) もご覧ください。
