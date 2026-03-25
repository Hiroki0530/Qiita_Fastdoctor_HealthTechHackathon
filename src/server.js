// かかりつけLLMシステム - サーバー

// 環境変数の読み込み（最初に実行）
require('dotenv').config();

const express = require('express');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// ミドルウェア設定
app.use(cors()); // CORS有効化
app.use(express.json()); // JSON解析
app.use(express.urlencoded({ extended: true })); // URLエンコード解析

// 静的ファイル配信
app.use(express.static(path.join(__dirname, '../public')));

// 基本ルート
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// ヘルスチェックエンドポイント
app.get('/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        message: 'かかりつけLLMシステム - サーバー稼働中',
        timestamp: new Date().toISOString()
    });
});

// APIルーターの設定
const patientRouter = require('./routes/patient');
const faceColorRouter = require('./routes/face-color');
const openEvidencRouter = require('./routes/openevidenc');
const consultationRouter = require('./routes/consultation');
const reportRouter = require('./routes/report');
app.use('/api/patient', patientRouter);
app.use('/api/face-color', faceColorRouter);
app.use('/api/openevidenc', openEvidencRouter);
app.use('/api/consultation', consultationRouter);
app.use('/api/report', reportRouter);

// API エンドポイント（プレースホルダー）
app.get('/api/status', (req, res) => {
    res.json({ 
        server: 'running',
        version: '1.0.0'
    });
});

// テスト用エクスポート（サーバー起動は外部で制御）
module.exports = app;