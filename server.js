// かかりつけLLMシステム - メインサーバーエントリーポイント
// 本番環境とテスト環境を分離するためのラッパー

// 環境変数の読み込み
require('dotenv').config();

const app = require('./src/server');

const PORT = process.env.PORT || 3000;

// 本番環境でのみサーバー起動
if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`✅ かかりつけAIサーバーが起動しました`);
        console.log(`🌐 URL: http://localhost:${PORT}`);
        console.log(`🌐 外部アクセス: http://0.0.0.0:${PORT}`);
        console.log(`⚡ 環境: ${process.env.NODE_ENV || 'development'}`);
        
        if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key-here') {
            console.log('🔑 OpenAI APIキーが設定されています（実際のAI機能が利用可能）');
        } else {
            console.log('⚠️  OpenAI APIキーが未設定です（デモモードで動作）');
        }
        
        console.log('\n利用可能なエンドポイント:');
        console.log('   - http://localhost:' + PORT + ' (メインページ)');
        console.log('   - http://localhost:' + PORT + '/health (ヘルスチェック)');
        console.log('   - http://localhost:' + PORT + '/api/consultation/status (API状態)');
        console.log('\n📋 停止するには Ctrl+C を押してください');
    });
}

module.exports = app;