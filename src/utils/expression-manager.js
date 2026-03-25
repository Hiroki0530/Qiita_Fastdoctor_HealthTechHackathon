// Expression Manager - 感情状態管理モジュール
const fs = require('fs').promises;
const path = require('path');

class ExpressionManager {
    constructor() {
        this.expressionFilePath = path.join(__dirname, '../../data/expression.md');
    }

    /**
     * 感情状態を正常値に設定
     */
    async setNormal() {
        try {
            await fs.writeFile(this.expressionFilePath, '正常値です。', 'utf8');
            console.log('✅ 感情状態を正常値に設定しました');
            return { success: true, status: 'normal' };
        } catch (error) {
            console.error('❌ 感情状態の正常値設定エラー:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 感情状態を異常値に設定
     */
    async setAbnormal() {
        try {
            await fs.writeFile(this.expressionFilePath, '異常値です。', 'utf8');
            console.log('⚠️ 感情状態を異常値に設定しました');
            return { success: true, status: 'abnormal' };
        } catch (error) {
            console.error('❌ 感情状態の異常値設定エラー:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 現在の感情状態を取得
     */
    async getCurrentStatus() {
        try {
            const content = await fs.readFile(this.expressionFilePath, 'utf8');
            const isNormal = content.trim() === '正常値です。';
            
            return {
                success: true,
                status: isNormal ? 'normal' : 'abnormal',
                content: content.trim(),
                filePath: this.expressionFilePath
            };
        } catch (error) {
            console.error('❌ 感情状態の取得エラー:', error);
            // ファイルが存在しない場合は初期化
            if (error.code === 'ENOENT') {
                await this.setNormal();
                return {
                    success: true,
                    status: 'normal',
                    content: '正常値です。',
                    filePath: this.expressionFilePath
                };
            }
            return { success: false, error: error.message };
        }
    }

    /**
     * 感情状態ファイルの内容を読み込み（RAG用）
     */
    async loadExpressionData() {
        try {
            const status = await this.getCurrentStatus();
            if (!status.success) {
                throw new Error(status.error);
            }

            return {
                content: status.content,
                status: status.status,
                timestamp: new Date().toISOString(),
                source: 'expression.md'
            };
        } catch (error) {
            console.error('❌ 感情データの読み込みエラー:', error);
            throw error;
        }
    }

    /**
     * ファイルの初期化
     */
    async initialize() {
        try {
            // データディレクトリの確認
            const dataDir = path.dirname(this.expressionFilePath);
            await fs.mkdir(dataDir, { recursive: true });
            
            // ファイルが存在しない場合のみ初期化
            try {
                await fs.access(this.expressionFilePath);
                console.log('📋 expression.mdは既に存在します');
            } catch {
                await this.setNormal();
                console.log('📋 expression.mdを初期化しました');
            }
            
            return { success: true };
        } catch (error) {
            console.error('❌ Expression Manager初期化エラー:', error);
            return { success: false, error: error.message };
        }
    }
}

module.exports = ExpressionManager;