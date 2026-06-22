# rakuten-benchmark（競合ベンチマーク・独立アプリ）

楽天の同ジャンル競合との立ち位置を一目で見せる**商談用ツール**。
店舗売上診断ツールから分離した独立アプリ。特定の自店に縛られず、
**分析対象の店舗・商品をその都度入力**して使う。

データは **楽天ウェブサービス（公開API）**。競合の売上・在庫・CVR・受注は取得不可で、
取れるのは公開情報（価格・レビュー数＝売れ行きの目安・評価点・説明文・ポイント等）のみ。

## できること

1. **ポジションマップ（散布図・主役）**：価格×レビュー数／価格×評価点／実質価格×レビュー数の3軸切替。分析対象をオレンジで強調。
2. **スペック抽出（捏造防止）**：LLMが商材ごとの比較軸を定義 → 各商品の説明文から値を抽出。**明記なき項目は null（推測しない）**、埋めた値には**必ず原文の根拠（source_text）**を併記。
3. **スペック条件で絞り込み**：同条件に揃えるほど比較が公平に。
4. **AIコメント**：数値で語り断定しない（レビュー数＝売れ行きの目安）。運用代行への橋渡し文つき。

## セットアップ

```bash
npm install
bash scripts/dev.sh     # → http://localhost:3100
```

楽天キーは親フォルダ `company/秘書/.env`（`RAKUTEN_APPLICATION_ID` / `RAKUTEN_ACCESS_KEY` /
`RAKUTEN_ORIGIN`）を `scripts/dev.sh` が読み込む。単体運用は `.env.example` →`.env.local`。

### 楽天アプリID・アクセスキー

楽天デベロッパーズ（ https://webservice.rakuten.co.jp/ ）でアプリ登録 →「あなたのアプリ」に
applicationId（UUID）とアクセスキー（👁️で表示）。登録時の「許可されたウェブサイト」を
`RAKUTEN_ORIGIN` に一致させる（`Referer` ではなく `Origin` 判定）。

### genreId の調べ方

分からなければ**キーワード**で検索すれば、結果から最頻出 genreId を自動採用。厳密に揃えたい
ときはヒット商品の genreId を `楽天ジャンルID` 欄に入れて再実行（ランキングURLのIDとAPIの
genreId は別体系のことがある）。

## LLM について（重要）

スペック抽出は既定で **`LLM_PROVIDER=claude-cli` ＝「プラン内のClaude」**。
端末の `claude` CLI をヘッドレス（`claude -p --output-format json`）で呼び、**サブスク認証**を
そのまま使う。**APIキー不要・無料の範囲（プラン枠）**で動く。`ANTHROPIC_API_KEY` を設定しない限り
有料APIは一切走らない。

- モデルは `CLAUDE_CLI_MODEL`。**未指定なら CLI 既定＝Opus 4.8**（精度重視）。`claude-haiku-4-5` にすると速く・枠消費が軽い。
- `gemini`（`GEMINI_API_KEY`）/ `anthropic`（`ANTHROPIC_API_KEY`・有料）にも差し替え可能。
- 抽出結果は `data/benchmark-cache.json` にキャッシュ（同じ商品は再問い合わせしない＝2回目以降高速）。

## 実行手順

1. `bash scripts/dev.sh` → http://localhost:3100
2. キーワード（例「玄米茶 ティーバッグ」）を入力。見込み客の店舗を主役にするなら**店舗コード**を入れる
3. 「スペックも抽出する」ON で実行（Opusで1件ずつ構造化。件数により数分。キャッシュ後は高速）
4. 散布図の軸切替・スペック条件で絞り込み、スペック表の行クリックで原文根拠を確認

## 技術スタック

Next.js 16（App Router）/ React 19 / Tailwind v4 / recharts。DBは持たず、キャッシュはJSONファイル。
Knowledge Bridge ブランドカラー（navy/orange/green/red）。
