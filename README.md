# いちばん届く送金ナビ（送金ルート比較）

どの通貨を、どの国からどの国へ送ると、何を経由していくらの手数料がかかるかを、送る人から受け取る人まで図で比べられる静的サイトです。

- 対応国：主要先進国、送金の受け取りが多い国、中東の出稼ぎ先の国（計23か国）
- 対応ルート：銀行（SWIFT）、Wise、PayPal、ビットコイン（オンチェーン・ライトニング）、イーサリアム、ソラナ、XRP、USDC、USDT、JPYC
- サーバー不要：`public/` をそのまま配信するだけで動きます

## 自動取得しているデータ

| データ | 取得元 | 取得のしかた |
|---|---|---|
| 為替レート（米ドル基準） | ExchangeRate-API（無料・キー不要） | GitHub Actions が6時間ごと（ページ側でも予備で取得） |
| BTC・ETH・SOL・XRPの価格 | CoinGecko | GitHub Actions ＋ ページを開いたときにブラウザから最新を取得 |
| BTCの手数料率 | mempool.space | GitHub Actions ＋ ページを開いたときにブラウザから最新を取得 |
| ETH・Base・Polygonのガス代 | publicnode の公開RPC | GitHub Actions |

取得したデータは `public/data/latest.json` に保存されます。取得に失敗した項目は前回の値を残し、データが一つもないときはページ内の仮の値で計算します。

ExchangeRate-API の無料エンドポイントは、表示ページに出典リンクを載せることが利用条件です（ページ内に「Rates By Exchange Rate API」のリンクを表示しています）。

銀行や取引所の手数料は公開APIがないため、`public/app.js` の `C`（国ごとの設定）と `META`（共通の前提）に目安の値を書いています。ページ下部の「手数料の前提を見る・編集する」からも一時的に書き換えられます。

## 無料で公開する手順（GitHub Pages）

1. GitHub で**公開（Public）**の空のリポジトリを作り、このフォルダの中身を push する
2. リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にする
3. **Actions → Update data and deploy → Run workflow** を押す（1〜2分で完了）
4. 公開URL `https://<ユーザー名>.github.io/<リポジトリ名>/` で表示される

以降は 6時間ごとに GitHub Actions が為替・価格・手数料を取り直し、`public/data/latest.json` を commit して自動で再公開します。main に push したときも再公開されます。

## ローカルで確認する

```sh
cd public
python3 -m http.server 8000
# http://localhost:8000 を開く
```

データを手元で取り直すには（Node.js 20 以上）：

```sh
node scripts/update-data.mjs
```

## 注意

数値はすべて概算です。実際の手数料は銀行・口座の種類・送金額・混雑状況・キャンペーンなどで変わり、国によっては規制で使えないサービスもあります。

## クレジット

暗号資産のロゴは [cryptocurrency-icons](https://github.com/spothq/cryptocurrency-icons)（CC0-1.0）を使用しています。
