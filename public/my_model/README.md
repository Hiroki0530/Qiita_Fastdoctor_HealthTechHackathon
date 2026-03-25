# Teachable Machine モデルファイル

このフォルダには、Teachable Machineで作成したモデルファイルを配置してください。

## 必要なファイル

1. **model.json** - モデルの構造定義ファイル
2. **metadata.json** - モデルのメタデータ
3. **weights.bin** - モデルの重みファイル

## Teachable Machineでのエクスポート方法

1. Teachable Machine (https://teachablemachine.withgoogle.com/) でモデルを作成
2. 「モデルをエクスポート」をクリック
3. 「Tensorflow.js」を選択
4. 「モデルをダウンロード」でファイルを取得
5. ダウンロードしたファイルをこのフォルダに配置

## クラス設定

- **クラス1**: 異常状態（3秒以上継続で警告）
- **クラス2以降**: 正常状態

## 注意事項

- model.jsonファイルがないと顔色モニタリングが動作しません
- ファイル名は変更しないでください