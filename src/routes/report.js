// レポート生成・表示API
// OpenEvidence.mdからreport.mdを生成・管理

const express = require('express');
const ReportGenerator = require('../utils/report-generator');

const router = express.Router();

/**
 * 個人化レポート生成
 * POST /api/report/generate
 */
router.post('/generate', async (req, res) => {
  try {
    console.log('👤 個人化レポート生成リクエスト受信');
    
    const generator = new ReportGenerator();
    const result = await generator.generatePersonalizedReport();
    
    if (result.success) {
      res.json({
        success: true,
        message: result.message,
        data: {
          generationInfo: {
            method: result.report.method,
            model: result.report.model,
            timestamp: result.report.timestamp,
            personalized: true
          },
          fileInfo: {
            path: result.file.filePath,
            size: result.file.size,
            personalized: true
          },
          patientContext: result.patientContext
        }
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
        message: '個人化レポート生成に失敗しました'
      });
    }
    
  } catch (error) {
    console.error('個人化レポート生成APIエラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '個人化レポート生成中にエラーが発生しました'
    });
  }
});

/**
 * 個人化レポート内容取得
 * GET /api/report/content
 */
router.get('/content', async (req, res) => {
  try {
    const generator = new ReportGenerator();
    const result = generator.loadPersonalizedReport();
    
    if (result.success) {
      res.json({
        success: true,
        data: {
          content: result.content,
          fileInfo: {
            path: result.filePath,
            size: result.size,
            lastModified: result.lastModified,
            created: result.created,
            personalized: true
          }
        }
      });
    } else {
      res.status(404).json({
        success: false,
        error: result.error,
        message: '個人化レポートが見つかりません'
      });
    }
    
  } catch (error) {
    console.error('個人化レポート取得APIエラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '個人化レポート取得中にエラーが発生しました'
    });
  }
});

/**
 * レポート状態確認
 * GET /api/report/status
 */
router.get('/status', async (req, res) => {
  try {
    const generator = new ReportGenerator();
    const personalizedReportExists = generator.loadPersonalizedReport().success;
    
    // 患者データの確認
    let patientDataAvailable = false;
    try {
      const patientData = await generator.loadPatientData();
      patientDataAvailable = patientData !== null;
    } catch (error) {
      patientDataAvailable = false;
    }
    
    // OpenEvidence.mdの状態も確認
    let evidenceStatus = 'not_found';
    try {
      generator.loadOpenEvidence();
      evidenceStatus = 'available';
    } catch (error) {
      evidenceStatus = 'error';
    }
    
    // API利用可能性の確認
    const apiAvailable = process.env.OPENAI_API_KEY && 
                        process.env.OPENAI_API_KEY !== 'your-openai-api-key-here';
    
    res.json({
      success: true,
      data: {
        personalizedReportExists,
        patientDataAvailable,
        evidenceStatus,
        apiAvailable,
        generationMethod: apiAvailable ? 'openai' : 'demo',
        canGenerate: evidenceStatus === 'available' && patientDataAvailable,
        lastCheck: new Date().toISOString()
      }
    });
    
  } catch (error) {
    console.error('レポート状態確認エラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'レポート状態確認中にエラーが発生しました'
    });
  }
});

/**
 * 個人化レポートHTML表示用
 * GET /api/report/html
 */
router.get('/html', async (req, res) => {
  try {
    const generator = new ReportGenerator();  
    const result = generator.loadPersonalizedReport();
    
    if (!result.success) {
      return res.status(404).json({
        success: false,
        error: '個人化レポートが存在しません',
        message: 'まずレポートを生成してください'
      });
    }
    
    // Markdownコンテンツをそのまま返す（フロントエンドでレンダリング）
    res.json({
      success: true,
      data: {
        markdown: result.content,
        metadata: {
          size: result.size,
          lastModified: result.lastModified,
          created: result.created,
          personalized: true
        }
      }
    });
    
  } catch (error) {
    console.error('個人化レポートHTML取得エラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '個人化レポートHTML取得中にエラーが発生しました'
    });
  }
});

/**
 * レポート要約統計
 * GET /api/report/stats
 */
router.get('/stats', async (req, res) => {
  try {
    const generator = new ReportGenerator();
    const reportResult = generator.loadReport();
    
    let stats = {
      reportExists: false,
      wordCount: 0,
      lineCount: 0,
      sectionCount: 0,
      lastUpdated: null
    };
    
    if (reportResult.success) {
      const content = reportResult.content;
      
      // 統計計算
      stats = {
        reportExists: true,
        wordCount: content.length,
        lineCount: content.split('\n').length,
        sectionCount: (content.match(/^#+/gm) || []).length,
        lastUpdated: reportResult.lastModified,
        fileSize: reportResult.size
      };
    }
    
    // OpenEvidence統計も追加
    try {
      const evidenceContent = generator.loadOpenEvidence();
      stats.evidenceStats = {
        wordCount: evidenceContent.length,
        lineCount: evidenceContent.split('\n').length,
        available: true
      };
    } catch (error) {
      stats.evidenceStats = {
        available: false,
        error: error.message
      };
    }
    
    res.json({
      success: true,
      data: stats
    });
    
  } catch (error) {
    console.error('レポート統計取得エラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'レポート統計取得中にエラーが発生しました'
    });
  }
});

/**
 * レポート履歴（将来の機能）
 * GET /api/report/history
 */
router.get('/history', async (req, res) => {
  try {
    // 現在は単一レポートのみサポート
    const generator = new ReportGenerator();
    const result = generator.loadReport();
    
    const history = [];
    if (result.success) {
      history.push({
        id: 1,
        timestamp: result.created,
        lastModified: result.lastModified,
        size: result.size,
        method: 'unknown', // メタデータから取得可能
        status: 'active'
      });
    }
    
    res.json({
      success: true,
      data: {
        history,
        total: history.length,
        currentReport: history.length > 0 ? history[0] : null
      }
    });
    
  } catch (error) {
    console.error('レポート履歴取得エラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'レポート履歴取得中にエラーが発生しました'
    });
  }
});

/**
 * 疾患考察レポート生成（RAG機能付き）
 * POST /api/report/generate-disease
 */
router.post('/generate-disease', async (req, res) => {
  try {
    console.log('🩺 疾患考察レポート生成リクエスト受信');
    
    const generator = new ReportGenerator();
    const result = await generator.generateDiseaseReport();
    
    if (result.success) {
      res.json({
        success: true,
        message: result.message,
        data: {
          generationInfo: {
            method: result.report.method,
            model: result.report.model,
            timestamp: result.report.timestamp,
            riskLevel: result.report.riskLevel,
            type: 'disease-analysis'
          },
          fileInfo: {
            path: result.file.filePath,
            size: result.file.size,
            type: result.file.type
          },
          context: result.context
        }
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
        message: '疾患考察レポート生成に失敗しました'
      });
    }
    
  } catch (error) {
    console.error('疾患考察レポート生成APIエラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '疾患考察レポート生成中にエラーが発生しました'
    });
  }
});

/**
 * 疾患考察レポート内容取得
 * GET /api/report/disease
 */
router.get('/disease', async (req, res) => {
  try {
    const generator = new ReportGenerator();
    const result = generator.loadDiseaseReport();
    
    if (result.success) {
      res.json({
        success: true,
        data: {
          content: result.content,
          fileInfo: {
            path: result.filePath,
            size: result.size,
            lastModified: result.lastModified,
            created: result.created,
            type: result.type
          }
        }
      });
    } else {
      res.status(404).json({
        success: false,
        error: result.error,
        message: '疾患考察レポートが見つかりません'
      });
    }
    
  } catch (error) {
    console.error('疾患考察レポート取得APIエラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '疾患考察レポート取得中にエラーが発生しました'
    });
  }
});

/**
 * 疾患考察レポートHTML表示用
 * GET /api/report/disease-html
 */
router.get('/disease-html', async (req, res) => {
  try {
    const generator = new ReportGenerator();  
    const result = generator.loadDiseaseReport();
    
    if (!result.success) {
      return res.status(404).json({
        success: false,
        error: '疾患考察レポートが存在しません',
        message: 'まず感情認識で異常を検知してください'
      });
    }
    
    // Markdownコンテンツをそのまま返す（フロントエンドでレンダリング）
    res.json({
      success: true,
      data: {
        markdown: result.content,
        metadata: {
          size: result.size,
          lastModified: result.lastModified,
          created: result.created,
          type: result.type
        }
      }
    });
    
  } catch (error) {
    console.error('疾患考察レポートHTML取得エラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '疾患考察レポートHTML取得中にエラーが発生しました'
    });
  }
});

/**
 * 統合レポート生成（メイン機能・openevidenc.md全文含む）
 * POST /api/report/generate-unified
 */
router.post('/generate-unified', async (req, res) => {
  try {
    console.log('🎯 統合レポート生成リクエスト受信');
    
    const { useExpressionData = false } = req.body;
    
    const generator = new ReportGenerator();
    const result = await generator.generateUnifiedReport(useExpressionData);
    
    if (result.success) {
      res.json({
        success: true,
        message: result.message,
        data: {
          generationInfo: {
            method: result.report.method,
            model: result.report.model,
            timestamp: result.report.timestamp,
            evidenceSource: result.report.evidenceSource,
            type: result.report.type
          },
          fileInfo: {
            path: result.file.filePath,
            size: result.file.size,
            type: 'unified-report'
          },
          context: result.context
        }
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
        message: '統合レポート生成に失敗しました'
      });
    }
    
  } catch (error) {
    console.error('統合レポート生成APIエラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '統合レポート生成中にエラーが発生しました'
    });
  }
});

/**
 * 簡易レポート生成（openevidenc.mdベース）- 互換性のため残存
 * POST /api/report/generate-simple
 */
router.post('/generate-simple', async (req, res) => {
  try {
    console.log('📋 簡易レポート生成リクエスト受信');
    
    const { useExpressionData = false } = req.body;
    
    const generator = new ReportGenerator();
    const result = await generator.generateSimpleReport(useExpressionData);
    
    if (result.success) {
      res.json({
        success: true,
        message: result.message,
        data: {
          generationInfo: {
            method: result.report.method,
            model: result.report.model,
            timestamp: result.report.timestamp,
            evidenceSource: result.report.evidenceSource,
            type: 'simple-evidence-based'
          },
          fileInfo: {
            path: result.file.filePath,
            size: result.file.size,
            type: 'simple-report'
          },
          context: result.context
        }
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
        message: '簡易レポート生成に失敗しました'
      });
    }
    
  } catch (error) {
    console.error('簡易レポート生成APIエラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '簡易レポート生成中にエラーが発生しました'
    });
  }
});

/**
 * 標準レポートHTML表示用（簡易レポート対応）
 * GET /api/report/simple-html
 */
router.get('/simple-html', async (req, res) => {
  try {
    const generator = new ReportGenerator();  
    const result = generator.loadReport();
    
    if (!result.success) {
      return res.status(404).json({
        success: false,
        error: '簡易レポートが存在しません',
        message: 'まずカメラ機能を使用してレポートを生成してください'
      });
    }
    
    // Markdownコンテンツをそのまま返す（フロントエンドでレンダリング）
    res.json({
      success: true,
      data: {
        markdown: result.content,
        metadata: {
          size: result.size,
          lastModified: result.lastModified,
          created: result.created,
          type: 'simple-evidence-based'
        }
      }
    });
    
  } catch (error) {
    console.error('簡易レポートHTML取得エラー:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: '簡易レポートHTML取得中にエラーが発生しました'
    });
  }
});

module.exports = router;