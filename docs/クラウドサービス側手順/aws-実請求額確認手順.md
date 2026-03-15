# AWS で実請求額を確認する手順

このドキュメントは、Cloud Counter から AWS の実際の請求額を確認できる状態にするための、AWS 側セットアップ手順をまとめたものです。

## 目的

Cloud Counter の現行実装では、AWS 側の `/api/aws/cost` で Cost Explorer の `GetCostAndUsage` を呼び、当月コストを取得します。

- 請求額取得: Cost Explorer
- リージョン発見: Cost Explorer の `GetDimensionValues`
- リソース一覧: EC2、Lambda、S3

そのため、AWS 側では Cost Explorer の有効化と、必要最小限の IAM 権限を持つ認証情報の準備が必要です。

## 前提

- AWS アカウントがある
- Billing / Cost Management にアクセスできる
- IAM ユーザーまたは IAM ロールを作成できる
- このアプリを動かすローカル環境にアクセスキーを設定できる

## 必要な権限

このアプリの現行実装に必要な最小権限は以下です。

- `ce:GetCostAndUsage`
- `ce:GetDimensionValues`
- `ec2:DescribeInstances`
- `lambda:ListFunctions`
- `s3:ListAllMyBuckets`
- `s3:GetBucketLocation`

用途:

- `ce:GetCostAndUsage`: 当月コスト取得
- `ce:GetDimensionValues`: 課金が発生しているリージョン検出
- `ec2:DescribeInstances`: EC2 一覧
- `lambda:ListFunctions`: Lambda 一覧
- `s3:ListAllMyBuckets`, `s3:GetBucketLocation`: S3 一覧と物理配置確認

## 手順 1. Cost Explorer を有効化する

1. AWS Console を開く
2. `Billing and Cost Management` を開く
3. `Cost Explorer` を開く
4. 初回の場合は有効化する

注意:

- Cost Explorer は有効化直後にデータが揃わないことがあります
- 反映まで時間差があります
- API 利用には課金が発生する場合があります

## 手順 2. このアプリ専用の IAM ユーザーを作る

このアプリは `AWS_ACCESS_KEY_ID` と `AWS_SECRET_ACCESS_KEY` を読む実装なので、ローカル開発では専用 IAM ユーザーを分けるのが扱いやすいです。

1. `IAM` を開く
2. `Users` → `Create user`
3. 任意の名前を付ける
   - 例: `cloud-counter-reader`
4. 作成する

## 手順 3. 最小権限ポリシーを付与する

以下のようなカスタムポリシーを作成して、対象ユーザーへアタッチします。

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ce:GetCostAndUsage",
        "ce:GetDimensionValues",
        "ec2:DescribeInstances",
        "lambda:ListFunctions",
        "s3:ListAllMyBuckets",
        "s3:GetBucketLocation"
      ],
      "Resource": "*"
    }
  ]
}
```

補足:

- `Resource` はこれらの読み取り系 API では通常 `*` になります
- まずは上記最小構成で開始し、不足が出たら追加する方が安全です

## 手順 4. アクセスキーを発行する

1. 対象 IAM ユーザーを開く
2. `Security credentials` タブを開く
3. `Create access key`
4. ローカル開発用途のキーを作成する
5. `Access key ID` と `Secret access key` を控える

## 手順 5. `.env.local` に設定する

```env
AWS_ACCESS_KEY_ID=your_access_key_id
AWS_SECRET_ACCESS_KEY=your_secret_access_key
AWS_REGION=us-east-1
```

補足:

- `AWS_REGION` は Cost Explorer 呼び出し用の既定値として使われます
- リソース一覧はアプリ内のリージョン設定に従って複数リージョンを巡回します

## 手順 6. このアプリで確認する

1. 開発サーバーを起動する
2. AWS のデータ更新を実行する
3. 当月コストが返ることを確認する
4. リージョン発見を実行する場合は、課金警告を確認したうえで実行する
5. リソース一覧で EC2、Lambda、S3 が取得できることを確認する

## 現行実装の注意点

- コスト取得は当月分です
- Cost Explorer データには反映遅延があります
- リージョン発見は Cost Explorer API を追加で呼びます
- S3 はグローバルサービスですが、このアプリでは物理配置と課金リージョンを分けて表示します

## 推奨する権限構成

最小構成:

- `ce:GetCostAndUsage`
- `ce:GetDimensionValues`

料金確認とリソース一覧を両方使う構成:

- `ce:GetCostAndUsage`
- `ce:GetDimensionValues`
- `ec2:DescribeInstances`
- `lambda:ListFunctions`
- `s3:ListAllMyBuckets`
- `s3:GetBucketLocation`

## セキュリティ注意点

- アクセスキーは Git にコミットしない
- 専用 IAM ユーザーを分ける
- 使わなくなったキーは削除する
- 長期運用ではアクセスキーのローテーションを行う
- Administrator 権限は付けない
