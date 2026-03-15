# Azure で実請求額を確認する手順

このドキュメントは、Cloud Counter から Azure の実際の請求額を確認できる状態にするための、Azure 側セットアップ手順をまとめたものです。

## 目的

Cloud Counter の現行実装では、Azure 側の `/api/azure/cost` で Consumption API の `usageDetails` を取得し、課金額を合算します。

- 請求額取得: Azure Consumption
- リソース一覧: Virtual Machines、App Service、Azure Functions

そのため、Azure 側では Service Principal を作成し、Subscription に対して読み取り系ロールを付与する必要があります。

## 前提

- Azure Subscription がある
- Microsoft Entra ID のテナント情報を取得できる
- App registration または Service Principal を作成できる
- Subscription の IAM を変更できる

## 必要なロール

このアプリの現行実装に必要なロールは以下です。

- `Cost Management Reader`
- `Reader`

用途:

- `Cost Management Reader`: Consumption API でコスト情報を取得するため
- `Reader`: Virtual Machine、App Service、Function App などのリソース一覧取得のため

付与先:

- どちらも通常は対象 Subscription に付与します

## 手順 1. App registration を作成する

1. Azure Portal を開く
2. `Microsoft Entra ID` → `App registrations`
3. `New registration`
4. 任意の名前を付ける
   - 例: `cloud-counter-app`
5. 作成する

作成後に控えるもの:

- `Application (client) ID`
- `Directory (tenant) ID`

## 手順 2. Client secret を作成する

1. 作成した App registration を開く
2. `Certificates & secrets`
3. `New client secret`
4. 説明と有効期限を設定して作成する
5. 表示された `Value` を控える

注意:

- `Value` は作成直後しか表示されません
- 失った場合は再発行が必要です

## 手順 3. Subscription にロールを付与する

1. `Subscriptions` を開く
2. 対象 Subscription を選ぶ
3. `Access control (IAM)` を開く
4. `Add role assignment`
5. 以下を順に割り当てる

- `Cost Management Reader`
- `Reader`

割り当て対象:

- 手順 1 で作成した App registration / Service Principal

## 手順 4. `.env.local` に設定する

```env
AZURE_SUBSCRIPTION_ID=your_subscription_id
AZURE_TENANT_ID=your_tenant_id
AZURE_CLIENT_ID=your_client_id
AZURE_CLIENT_SECRET=your_client_secret
```

## 手順 5. このアプリで確認する

1. 開発サーバーを起動する
2. Azure のデータ更新を実行する
3. コストが取得できることを確認する
4. リソース一覧で Virtual Machine と App Service が取得できることを確認する

## 現行実装の注意点

- コスト取得は `usageDetails` を先頭 100 件まで集計する実装です
- データ量が多い Subscription では、現状の実装だと総額が過小になる可能性があります
- 通貨は API のレスポンス依存です

## 推奨するロール構成

料金確認のみ:

- `Cost Management Reader`

料金確認とリソース一覧の両方:

- `Cost Management Reader`
- `Reader`

## セキュリティ注意点

- `AZURE_CLIENT_SECRET` は Git にコミットしない
- 専用の App registration を使う
- 不要になった secret は削除する
- 有効期限切れ前にローテーションする
- `Owner` や `Contributor` は不要なら付けない
