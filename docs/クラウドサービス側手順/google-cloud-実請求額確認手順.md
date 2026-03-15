# Google Cloud で実請求額を確認する手順

このドキュメントは、Cloud Counter から Google Cloud の実際の請求額を確認できる状態にするための、Google Cloud 側セットアップ手順をまとめたものです。

## 目的

Cloud Counter の現行実装では、Google Cloud 側の `/api/google/cost` は Cloud Billing API で課金アカウント一覧を取得するだけで、実際の請求額は返しません。

- 課金アカウント接続確認: Cloud Billing API
- 実請求額の取得元: BigQuery にエクスポートした Cloud Billing データ

そのため、実請求額を扱うには Google Cloud 側で BigQuery エクスポートの設定が必要です。

## 前提

- Google Cloud の対象プロジェクトがある
- 課金が紐付いた Billing Account がある
- Billing Account の IAM を変更できる権限がある
- BigQuery データセットを作成できる権限がある
- このアプリを動かすローカル環境に JSON キーを配置できる

## 必要な権限

権限は Billing Account と Project で付与先が分かれます。

### 1. Billing Account 側

このアプリで課金アカウント一覧や課金データにアクセスするために必要です。

- 閲覧のみ:
  - `roles/billing.viewer`
- BigQuery エクスポート設定も行う場合:
  - `roles/billing.costsManager` または `roles/billing.admin`

使い分け:

- 既に誰かが BigQuery エクスポートを設定済みで、閲覧だけしたい場合は `roles/billing.viewer`
- 自分でエクスポート設定を新規作成する場合は `roles/billing.costsManager` 以上

### 2. Project 側

このアプリで Compute Engine リソース一覧も確認するなら、プロジェクト側に以下を付けます。

- `roles/compute.viewer`

BigQuery データセットを読むサービスアカウントには、BigQuery 側の参照権限も必要です。

- `roles/bigquery.dataViewer`
- `roles/bigquery.jobUser`

補足:

- `roles/bigquery.dataViewer` はデータセットの中身を読むために必要です
- `roles/bigquery.jobUser` はクエリ実行に必要です

## 手順 1. 課金データを BigQuery にエクスポートする

### 1-1. Billing Account を開く

1. Google Cloud Console を開く
2. `お支払い` を開く
3. 対象の Billing Account を選ぶ

### 1-2. BigQuery エクスポート設定を作成する

1. Billing Account のメニューで `Billing export` を開く
2. `Detailed usage cost` を有効化する
3. エクスポート先プロジェクトを選ぶ
4. BigQuery データセットを新規作成するか既存のものを選ぶ
5. 保存する

推奨:

- データセットのリージョンは、運用ポリシーに合わせて固定する
- 新規に専用データセットを作る
- 用途が分かる名前にする
  - 例: `billing_export`

注意:

- エクスポート設定後すぐには全データが揃わないことがあります
- 初回反映まで時間差があります
- 請求データの粒度や反映タイミングは Cloud Billing 側の更新に依存します

## 手順 2. サービスアカウントを作成する

### 2-1. サービスアカウント作成

1. `IAM と管理` → `サービス アカウント`
2. `サービス アカウントを作成`
3. 任意の名前を付ける
   - 例: `cloud-counter-billing-reader`
4. 作成する

### 2-2. Project 側ロール付与

対象プロジェクトに対して以下を付与します。

- `roles/compute.viewer`
  - Compute Engine 一覧もこのアプリで表示したい場合
- `roles/bigquery.jobUser`
- `roles/bigquery.dataViewer`

BigQuery 参照は、可能ならプロジェクト全体ではなくエクスポート先データセットに限定して付けるのが安全です。

### 2-3. Billing Account 側ロール付与

同じサービスアカウントに、Billing Account 側で以下を付与します。

- `roles/billing.viewer`

付与先に注意:

- `roles/billing.viewer` は Billing Account IAM に付与
- `roles/compute.viewer` と BigQuery ロールは Project または BigQuery データセット側 IAM に付与

## 手順 3. JSON キーを発行する

1. サービスアカウント詳細を開く
2. `キー` タブを開く
3. `鍵を追加` → `新しい鍵を作成`
4. `JSON` を選択して作成
5. ダウンロードしたファイルを、このリポジトリ直下に `service-account-key.json` として配置する

`.env.local` に以下を設定します。

```env
GOOGLE_APPLICATION_CREDENTIALS=./service-account-key.json
```

## 手順 4. このアプリで使うための確認

### 4-1. 鍵ファイルの配置確認

- `service-account-key.json` がリポジトリ直下にある
- `.gitignore` で除外されている
- `GOOGLE_APPLICATION_CREDENTIALS` が相対パスのままでも、アプリ側で絶対パス化される

### 4-2. アプリ動作の確認

1. 開発サーバーを起動する
2. Google Cloud のデータ更新を実行する
3. 認証エラーが出ないことを確認する
4. Billing Account 一覧が取得できることを確認する

## 現行実装の制約

重要:

- 現行の [`app/api/google/cost/route.ts`](/Users/kuninet/git/OtherProject/cloud-counter/app/api/google/cost/route.ts) は Cloud Billing API で課金アカウント一覧を返すだけです
- 実請求額を返すための BigQuery クエリ処理は、まだアプリ側に実装されていません

つまり、クラウド側の設定を先に済ませても、そのままでは Google Cloud の金額表示は `0` のままです。

実請求額を表示するには、アプリ側で少なくとも以下が必要です。

- BigQuery クライアント導入
- エクスポート先テーブルに対するクエリ実装
- 月初から当日まで、または対象期間を集計する SQL 実装
- 取得結果を `/api/google/cost` のレスポンスへ反映

## 推奨する権限構成

最小構成:

- Billing Account:
  - `roles/billing.viewer`
- Project またはデータセット:
  - `roles/bigquery.dataViewer`
  - `roles/bigquery.jobUser`

リソース一覧も使う構成:

- Billing Account:
  - `roles/billing.viewer`
- Project:
  - `roles/compute.viewer`
- Project またはデータセット:
  - `roles/bigquery.dataViewer`
  - `roles/bigquery.jobUser`

エクスポート設定も自分で行う構成:

- Billing Account:
  - `roles/billing.costsManager` または `roles/billing.admin`
- Project:
  - BigQuery データセット作成権限

## セキュリティ注意点

- `service-account-key.json` は Git にコミットしない
- 使い終わった不要キーは削除する
- 長期運用ではキーのローテーションを行う
- 権限は Project 全体ではなく、可能なら Billing Account と BigQuery データセットに絞る

## 参考

- Cloud Billing のアクセス制御
  - https://cloud.google.com/billing/docs/access-control
- Billing データの BigQuery エクスポート
  - https://cloud.google.com/billing/docs/how-to/export-data-bigquery-setup
- Billing の IAM ロール一覧
  - https://cloud.google.com/iam/docs/roles-permissions/billing
- Compute Engine の IAM
  - https://cloud.google.com/compute/docs/access/iam
