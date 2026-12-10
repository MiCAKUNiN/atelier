# アトリエ

イラスト制作のための作業ツールです。ホーム・資料庫・ムードボード・小説エディタ・予定・作業用BGM・設定の7ページがあります。

- **ブラウザで使う**：GitHub Pages で公開しています → https://micakunin.github.io/atelier/
  （`index.html` 1ファイルで全ページが動きます。ダウンロードして開いても使えます）
- **デスクトップアプリで使う**：[Releases](../../releases) から Mac（.dmg）・Windows（.exe）版を入手できます。最前面に固定・YouTube Music の窓・自動保存プレイリストが使えます

## ブラウザ版について

- データ（メモ・ToDo・曲・設定など）は、開いたブラウザの中だけに保存されます。どこにも送りません。
- 小説エディタの内蔵かな漢字変換（azooKey）と AI 変換は、ブラウザ版では使えません。「辞書・機能」→「端末の入力を使う」で、Mozkey や iPad の azooKey キーボードなど、端末の日本語入力で書いてください。
- 文字の書体は Google Fonts から読み込みます（オフラインでは端末の書体で表示）。
- 小さい窓や iPad の縦向きでも使えるよう、画面の大きさに合わせて並びが変わります。

## デスクトップアプリについて（`desktop/`）

| 操作 | 方法 |
|---|---|
| 最前面に固定／解除 | メニュー「表示」、または `⌘/Ctrl + Shift + T`（ほかのアプリ使用中も有効） |
| 透けさせる | 「表示」→「透明度」 |
| 大きさ | 窓の端や角をドラッグして自由に変更。小さくすると表示も合わせて変わります |
| YouTube Music | メニュー「YouTube Music」（`⌘/Ctrl + Shift + M`）。公式サイトを小さな窓で開き、最前面に固定できます |
| 自動保存プレイリスト | YouTube Music で再生した曲の「曲名とリンク」を自動で記録（`⌘/Ctrl + Shift + L`）。リンクのドラッグ・貼り付けでも追加できます |

- 初回は、開くツールのURLを入れます（このリポジトリの GitHub Pages、または claude.ai のアーティファクト）。
- 署名なしのアプリです。Mac は初回に右クリック →「開く」、Windows は SmartScreen で「詳細情報」→「実行」。
- 曲そのもの（音声・動画）は保存しません。保存するのは曲名・リンク・サムネイルだけで、このパソコンの中に置きます。

### 自分でビルドする

```
cd desktop
npm install
npm start          # 動かす
npm run dist:mac   # Mac 用 .dmg（Mac 上で）
npm run dist:win   # Windows 用 .exe
```

タグ（例 `v0.1.0`）を push すると、GitHub Actions が Mac・Windows 版を作って Releases に添付します。

## ライセンス・出典

- `desktop/` のアプリと、このリポジトリで書いた部分：MIT（`LICENSE`）
- `index.html` には、画面を動かすための実行部品（Claude のデザインキャンバスの実行環境。React〈MIT〉を含む）が入っています。この部分は MIT の対象外です。
- 小説エディタ：azooKey（MIT）・azooKey_dictionary_storage（Apache-2.0）・zenz-v3-small（CC BY-SA 4.0）・wllama（MIT）の表記はアプリ内の出典欄にあります（ブラウザ版では辞書・AI は含みません）。
- デスクトップアプリ：Electron（MIT）
