# ソフトウェア更新画面

`software-update.html` をリポジトリのルートに配置すると、既存サイトの `/software-update.html` で開けます。`cleanUrls: true` のVercel環境では `/software-update` でも開けます。CSS・JavaScriptを内蔵した単独HTMLなので、追加パッケージやビルドは不要です。ホームへのリンクは既存の `index.html` を参照します。

HarmonyOS NEXTの余白・丸み・青を参考にした、kiryu11 NEXTの非公式コンセプトUIです。日本語、PC・スマートフォン、ライト／ダーク、キーボード操作、動きを減らす設定に対応します。

## 端末情報

ページを開いた閲覧者本人に、OS（推定）、ブラウザー、画面サイズ、言語、タイムゾーン、ネットワーク状態を表示します。詳細欄には機種名、表示領域、ピクセル比、論理CPU数、タッチ対応、User Agentを表示します。ウィンドウサイズ・ネットワーク状態は変化に追従し、ボタンで再取得できます。

機種名は対応ブラウザーのUser-Agent Client Hintsを使い、未対応・拒否・タイムアウト時はUser Agentにフォールバックします。取得できない項目は取得不可と表示します。ブラウザーの申告値なので正確性は保証できません。Windows 10と11はClient Hintsがないと区別できず、iPhone/iPadの正確な型番も取得できません。Androidを申告する環境をHarmonyOSと断定しません。

このHTMLには分析ツール、外部フォント、情報送信、永続保存を含みません。端末情報はブラウザー内で処理され、サイト管理者へ収集されません。配信元が通常受け取るHTTPリクエストやアクセスログとは別です。IMEI・電話番号・シリアル番号・正確な空き容量は取得しません。

参考: [MDN: userAgentData](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/userAgentData)、[MDN: getHighEntropyValues](https://developer.mozilla.org/en-US/docs/Web/API/NavigatorUAData/getHighEntropyValues)。対応ブラウザー・HTTPS・Permissions Policyによって取得範囲が変わります。

## 更新デモ

「更新デモを試す」で確認→ダウンロード→準備→完了の表示を体験できます。約4.5秒で終了し、再実行できます。進捗はシミュレーションで、実際のOS更新やダウンロードを行いません。UIバージョンは画面デザインの版です。

## 公開と確認

追加ページは既存の認証対象・API・ホーム画面を変更しません。現在のミドルウェアの認証対象には含まれないため、このHTMLはURLを知っている人が開けます。端末情報は各閲覧者のブラウザーで生成されます。

テストは `node tests/software-update.test.cjs` で実行できます。追加依存は不要です。端末判定、Client Hintsの成功・拒否・タイムアウト、更新デモの完了と再実行を検証します。
