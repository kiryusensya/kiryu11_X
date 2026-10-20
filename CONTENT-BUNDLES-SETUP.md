# Deluxe Editionなどの同梱版

通常版・Deluxe版を `contents` の別行に登録します。通常版とDeluxe版の `重複` は同じグループIDにし、Deluxe版だけに `included_addon_ids` を設定します。Deluxe版の購入・引き換えで、本編と指定した追加コンテンツを利用できます。本番SupabaseへのSQL適用、実際の商品登録、デプロイはまだ実行していません。

最新の版選択画面と「通常版取得後はDeluxe版をポイント購入不可」のルールは `EDITION-STORE-SETUP.md` を参照してください。追加SQL `202610210001_edition_purchase.sql` を本書の同梱SQLの後に適用します。

## 導入

1. 追加コンテンツ方式が未導入なら、先に `202610200002_content_addons.sql` を適用します。
2. Supabase SQL Editorで `supabase/migrations/202610200003_content_bundles.sql` を適用します。既存商品の同梱設定は空配列となり、価格・URL・購入履歴は書き換えません。再実行可能です。
3. 更新した `api/proxy.js`、`server/content-addons.js`、`js/main.js`、`index.html`、`Enforcement-Administrator.html` を同時に反映します。既存の `server/support-service.js` と `js/error-messages.js` も必要です。
4. 本編・追加コンテンツ・Deluxe版の商品行を設定します。

## 商品の設定例

ID・金額・URLは説明用です。実際の商品へ読み替えてください。次の表の `included_addon_ids` は、SupabaseのTable Editor（行の追加・編集画面）に入力するJSON配列の表記です。

| contents列 | 通常版 | 追加映像 | Deluxe Edition |
| --- | --- | --- | --- |
| id | 1 | 5 | 10 |
| タイトル(jp) | 通常版 | 追加映像 | Deluxe Edition |
| parent_content_id | NULL | 1 | NULL |
| 重複 | MY_PROJECT | NULL | MY_PROJECT |
| included_addon_ids | `[]` | `[]` | `[5]` |
| 価格 | 通常版の価格 | 追加分の価格 | セット全体の価格 |
| show/ hide | show | show | show |
| Action_url | 本編のZIP URL／JSON | 完全なYouTube URL／追加ファイルのJSON | 本編のZIP URL／JSON |

Deluxe版のAction_urlには、通常版と同じ本編ファイルを設定します。追加分のURLは追加行だけに保存します。追加行のURLをDeluxe版へ複製する必要はありません。別の商品グループの追加分・通常版自体・別の同梱版を同梱IDへ指定することはできません。

入力場所によって表記が異なります。通常版・単体の追加コンテンツには同梱IDを設定しません。

| 入力場所 | 通常版・単体の追加コンテンツ | 追加ID 5を同梱 | 追加ID 5と6を同梱 |
| --- | --- | --- | --- |
| Supabase Table Editor／API | `[]` | `[5]` | `[5, 6]` |
| このサイトの管理者コンソール | `[]` | `5` | `5, 6` |
| SQL EditorのSQL式 | `'{}'::bigint[]` | `ARRAY[5]::bigint[]` | `ARRAY[5, 6]::bigint[]` |

Supabaseの行編集画面では、`{}`・`{5}`・`{5,6}` は入力しないでください。`expected JSON array` と `included_addon_ids` が表示された場合は、通常版なら `[]`、同梱版なら `[5]` などへ直して保存します。数値を引用符で囲む必要はありません。DBの列型は `bigint[]` のままで、変更やSQLの再適用は不要です。[Supabase公式の配列入力例](https://supabase.com/docs/guides/database/arrays)も参照できます。

同梱は最大50件です。このサイトの管理者コンソールでは空欄は変更なし、`[]` は同梱解除です。新規の通常版・追加行は空欄でもDBの既定値で空配列になります。Supabaseの行編集画面で直接入力するときは `[]` を指定してください。

管理画面で登録する場合、通常版とDeluxe版に同じ「重複（グループID）」を指定します。タイトル・説明・画像・価格・解禁時間はそれぞれの商品行で設定できます。コードはDeluxe行のIDを指定してONCE／MULTIPLEとして発行し、POINTは使いません。

## 購入者の動作

- 通常版のみ：本編を利用でき、追加映像はダウンロード管理にポイント価格で表示されます。版選択の追加SQLを適用すると、同じグループのDeluxe版は利用可能一覧から消え、ポイント購入もできません。
- Deluxe版：本編と同梱指定した追加分が利用できます。通常版を先に所有している必要はありません。ストア／コードの確認画面には、指定された追加分のタイトルも表示します。
- Deluxe版に含めない追加分：これまで通り、ダウンロード管理で別途購入・引き換えできます。
- 同梱済みの追加分：追加購入・引き換えを拒否し、ポイントや未使用コードを消費しません。
- 最新のポイント購入ルールでは、通常版・Deluxe版のいずれかを取得した後に、同じグループの別の版をポイント購入できません。未取得の追加分はダウンロード管理から個別に購入できます。価格の自動差額計算は行いません。
- ライブラリには購入・引き換えた版を表示します。本編と追加分ごとに架空の履歴を増やす方式ではなく、Deluxe版の所有履歴から同梱分の権利を確認します。
- Deluxe版を管理者が無効化すると、その版による同梱権利もなくなります。先に単独購入・引き換えしていた追加分や通常版の履歴は残ります。
- Deluxe版の解禁前は、同梱分もその版から先行利用できません。追加行自体の解禁時間・期限も確認します。別途購入済みの追加分は、その追加行の条件に従います。

同梱設定は商品行から毎回確認するため、販売後に同梱ID・グループを変更すると既存所有者にも反映されます。別の組み合わせを販売するときは、新しい商品行を作る運用を推奨します。旧無料同梱分を移す場合の説明は `CONTENT-ADDONS-SETUP.md` も参照してください。

## 保存と検証

Deluxe購入は `purchase_content_bundle`、引き換えは `redeem_content_bundle` の1トランザクションで処理します。本人のユーザー行・対象商品・コードをロックし、DBの価格で1回だけ消費します。失敗時は履歴・コード・ポイントをまとめてロールバックします。RPCはservice_role専用です。ブラウザーの指定した同梱ID・価格・ユーザーIDは購入判定に使いません。

`content_owned_by_user` で通常版・同梱版・追加分の違いを判定します。contentsの検証トリガーで同梱先の存在、自己参照、二重登録、別グループ、入れ子、参照中の追加行削除を防ぎます。ダウンロード・YouTubeを開く時も、その時点の所有・親所有・解禁・期限を確認します。

```sh
npm run test:bundles
npm run test:bundles:sql
npm run test:addons
npm run test:addons:sql
npm run test:support
```

SQLテストはPGliteの使い捨てDBで行います。本番DBへの接続や実ポイント消費はしません。単一接続でのトランザクション・ロールバック検証であり、実PostgreSQLの複数セッション負荷試験は含みません。

通常版取得後のDeluxeコード引き換え拒否には、`DELUXE-CODE-REDEMPTION-SETUP.md` と追加SQL `202610210002_bundle_redemption.sql` を使用します。有効なコード確認の後、認証時に所有済みエラー1011で停止し、未使用コードは消費しません。
