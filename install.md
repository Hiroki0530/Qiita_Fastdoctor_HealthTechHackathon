# かかりつけLLMシステム インストールガイド

このドキュメントでは、かかりつけLLMシステムを新しい環境に構築する手順を説明します。

## 必要な環境

### システム要件
- OS: Windows, macOS, Linux
- Node.js: v18.0.0以上
- npm: v8.0.0以上
- ブラウザ: Chrome, Firefox, Safari, Edge（最新版推奨）

### 環境確認
```bash
# Node.jsのバージョン確認
node --version

# npmのバージョン確認
npm --version
```

## インストール手順

### 1. プロジェクトのクローンまたは作成

```bash
# 新規プロジェクトの場合
mkdir kakarituke-llm
cd kakarituke-llm

# GitHubからクローンする場合
git clone <repository-url>
cd kakarituke-llm
```

### 2. 依存関係のインストール

```bash
# package.jsonが存在する場合
npm install

# 新規プロジェクトの場合
npm init -y
npm install express cors dotenv openai
npm install --save-dev nodemon
```

### 3. 必要なディレクトリ構造の作成

```bash
# ディレクトリ構造の作成
mkdir -p data/face-color
mkdir -p public/my_model
mkdir -p src/routes
mkdir -p src/utils
```

### 4. 環境変数の設定

```bash
# .envファイルの作成
cp .env.example .env

# または新規作成
cat > .env << EOL
# OpenAI API設定
OPENAI_API_KEY=your-openai-api-key-here

# サーバー設定
PORT=3000
NODE_ENV=development
EOL
```

**重要**: `OPENAI_API_KEY`に実際のAPIキーを設定してください。
- OpenAI APIキーの取得: https://platform.openai.com/api-keys

### 5. 初期データの準備

```bash
# 患者データサンプルの作成
cat > data/patient.md << 'EOL'
# 患者情報

## 基本情報

- **年齢**: 40歳
- **身長**: 170cm
- **体重**: 80kg

## 医療情報

### 既往歴
頸動脈ポリープ、吐血、突発性難聴

### 家族歴
糖尿病

## 管理情報

- **登録日時**: 2025-08-02T17:09:58.153Z
- **最終更新**: 2025-08-02T17:09:58.153Z

---

*この情報は「かかりつけLLMシステム」により管理されています。*
EOL

# 医学的エビデンスファイルの作成
touch data/openevidenc.md
```

### 6. Teachable Machineモデルの設定

#### モデルの作成
1. [Teachable Machine](https://teachablemachine.withgoogle.com/)にアクセス
2. 「Image Project」→「Standard image model」を選択
3. 以下のクラスを作成：
   - **Class 1**: 異常状態（顔色不良など）
   - **Class 2**: 正常状態
4. モデルをトレーニング
5. 「Export Model」→「Tensorflow.js」→「Download my model」

#### モデルファイルの配置
ダウンロードしたファイルを以下の場所に配置：
```
public/my_model/
├── model.json
├── metadata.json
└── weights.bin
```

## システムの起動

### 開発環境での起動

```bash
# 通常起動
npm start

# 開発モード（自動再起動付き）
npm run dev
```

### 本番環境での起動（PM2使用）

```bash
# PM2のインストール
npm install -g pm2

# アプリケーションの起動
pm2 start server.js --name kakarituke-llm

# 自動起動の設定
pm2 startup
pm2 save

# ログの確認
pm2 logs kakarituke-llm
```

## 動作確認

### 1. サーバーの確認
```bash
# ヘルスチェック
curl http://localhost:3000/health
```

期待される応答：
```json
{
  "status": "OK",
  "message": "かかりつけLLMシステム - サーバー稼働中",
  "timestamp": "2025-08-02T17:00:00.000Z"
}
```

### 2. ブラウザでのアクセス

以下のURLにアクセスして動作を確認：

- **メインページ**: http://localhost:3000
- **顔色モニタリング**: http://localhost:3000/teachable-machine.html
- **個人化レポート**: http://localhost:3000/report.html
- **患者情報**: http://localhost:3000/patient-view.html

## トラブルシューティング

### ポート3000が使用中の場合
```bash
# 使用中のプロセスを確認
lsof -i :3000

# 環境変数でポートを変更
PORT=3001 npm start
```

### OpenAI APIエラーの場合
- APIキーが正しく設定されているか確認
- APIの利用制限に達していないか確認
- デモモードで動作することを確認

### Teachable Machineが動作しない場合
- model.jsonファイルが正しく配置されているか確認
- ブラウザのカメラ権限を許可しているか確認
- HTTPSまたはlocalhostでアクセスしているか確認

## セキュリティに関する注意事項

1. **.envファイルの管理**
   - `.env`ファイルは絶対にGitにコミットしない
   - `.gitignore`に`.env`を追加する

2. **APIキーの保護**
   - OpenAI APIキーは環境変数で管理
   - クライアントサイドにAPIキーを露出させない

3. **本番環境での考慮事項**
   - HTTPS化の実施
   - 適切な認証・認可の実装
   - レート制限の設定
   - CORSの適切な設定

## データのバックアップ

```bash
# データディレクトリのバックアップ
tar -czf backup_$(date +%Y%m%d).tar.gz data/

# バックアップからの復元
tar -xzf backup_20250802.tar.gz
```

## アップデート手順

```bash
# 最新のコードを取得（Gitの場合）
git pull origin main

# 依存関係の更新
npm update

# サーバーの再起動
pm2 restart kakarituke-llm
```

## 必要なnpmパッケージ一覧

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "dotenv": "^17.2.1",
    "openai": "^4.20.1"
  },
  "devDependencies": {
    "nodemon": "^3.0.1"
  }
}
```

## フロントエンドライブラリ（CDN）

以下のライブラリはCDNから読み込まれます（インストール不要）：

- **p5.js**: 画像処理・描画用
- **ml5.js**: 機械学習ライブラリ
- **Teachable Machine**: 画像分類モデル

## サポート

問題が発生した場合は、以下を確認してください：

1. Node.jsのバージョンが要件を満たしているか
2. すべての依存関係が正しくインストールされているか
3. 環境変数が正しく設定されているか
4. 必要なファイルがすべて配置されているか

---

最終更新日: 2025年8月2日