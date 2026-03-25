// 顔色設定変数システムルーター
// T-009: 顔色設定変数システム

const express = require('express');
const PatientManager = require('../utils/patient-manager');
const FaceColorManager = require('../utils/face-color-manager');
const ExpressionManager = require('../utils/expression-manager');
const { AnomalyDetector } = require('../utils');

const router = express.Router();

/**
 * 顔色状態の設定
 * POST /api/face-color/set
 */
router.post('/set', async (req, res) => {
  try {
    const { status, timestamp, notes } = req.body;

    // 患者情報の存在確認
    const patientExists = await PatientManager.patientExists();
    if (!patientExists) {
      return res.status(400).json({
        success: false,
        error: '患者情報が登録されていません'
      });
    }

    // 顔色状態のバリデーション
    const validStatuses = ['normal', 'red', 'pale'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: '無効な顔色状態です。有効な値: normal, red, pale'
      });
    }

    // 顔色データの保存
    const faceColorData = {
      status,
      timestamp: timestamp || new Date().toISOString(),
      notes: notes || ''
    };

    const savedData = await FaceColorManager.saveFaceColor(faceColorData);

    res.json({
      success: true,
      data: savedData
    });

  } catch (error) {
    console.error('顔色設定エラー:', error);
    res.status(500).json({
      success: false,
      error: '顔色の設定中にエラーが発生しました'
    });
  }
});

/**
 * 現在の顔色状態の取得
 * GET /api/face-color/current
 */
router.get('/current', async (req, res) => {
  try {
    const currentFaceColor = await FaceColorManager.getCurrentFaceColor();

    res.json({
      success: true,
      data: currentFaceColor
    });

  } catch (error) {
    console.error('現在の顔色取得エラー:', error);
    res.status(500).json({
      success: false,
      error: '現在の顔色の取得中にエラーが発生しました'
    });
  }
});

/**
 * 顔色履歴の取得
 * GET /api/face-color/history
 */
router.get('/history', async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    
    const history = await FaceColorManager.getFaceColorHistory({
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      data: history
    });

  } catch (error) {
    console.error('顔色履歴取得エラー:', error);
    res.status(500).json({
      success: false,
      error: '顔色履歴の取得中にエラーが発生しました'
    });
  }
});

/**
 * 顔色に基づく健康状態分析
 * GET /api/face-color/analysis
 */
router.get('/analysis', async (req, res) => {
  try {
    const currentFaceColor = await FaceColorManager.getCurrentFaceColor();
    
    if (!currentFaceColor) {
      return res.json({
        success: true,
        data: {
          riskLevel: 'unknown',
          recommendations: ['顔色データが登録されていません'],
          analysis: '分析できません'
        }
      });
    }

    const analysis = FaceColorManager.analyzeFaceColor(currentFaceColor);

    res.json({
      success: true,
      data: analysis
    });

  } catch (error) {
    console.error('顔色分析エラー:', error);
    res.status(500).json({
      success: false,
      error: '顔色分析中にエラーが発生しました'
    });
  }
});

/**
 * 顔色変化パターン分析
 * GET /api/face-color/pattern-analysis
 */
router.get('/pattern-analysis', async (req, res) => {
  try {
    const history = await FaceColorManager.getFaceColorHistory({ limit: 20 });
    const patternAnalysis = FaceColorManager.analyzePattern(history);

    res.json({
      success: true,
      data: patternAnalysis
    });

  } catch (error) {
    console.error('パターン分析エラー:', error);
    res.status(500).json({
      success: false,
      error: 'パターン分析中にエラーが発生しました'
    });
  }
});

/**
 * 顔色アラート
 * GET /api/face-color/alerts
 */
router.get('/alerts', async (req, res) => {
  try {
    const currentFaceColor = await FaceColorManager.getCurrentFaceColor();
    const patientData = await PatientManager.loadPatientData();
    
    const alertData = await FaceColorManager.generateAlert(currentFaceColor, patientData);

    res.json({
      success: true,
      data: alertData
    });

  } catch (error) {
    console.error('アラート生成エラー:', error);
    res.status(500).json({
      success: false,
      error: 'アラート生成中にエラーが発生しました'
    });
  }
});

/**
 * 顔色統計情報
 * GET /api/face-color/statistics
 */
router.get('/statistics', async (req, res) => {
  try {
    const { from, to } = req.query;
    
    const options = {};
    if (from) options.from = new Date(from);
    if (to) options.to = new Date(to);

    const statistics = await FaceColorManager.getStatistics(options);

    res.json({
      success: true,
      data: statistics
    });

  } catch (error) {
    console.error('統計情報取得エラー:', error);
    res.status(500).json({
      success: false,
      error: '統計情報の取得中にエラーが発生しました'
    });
  }
});

/**
 * 感情状態の設定（異常検知用）
 * POST /api/face-color/expression
 */
router.post('/expression', async (req, res) => {
  try {
    const { status, notes } = req.body;
    const expressionManager = new ExpressionManager();
    
    let result;
    if (status === 'abnormal') {
      result = await expressionManager.setAbnormal();
    } else {
      result = await expressionManager.setNormal();
    }
    
    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: result.error
      });
    }
    
    // 顔色データとしても記録
    const faceColorData = {
      status: status === 'abnormal' ? 'pale' : 'normal',
      timestamp: new Date().toISOString(),
      notes: notes || `感情認識による${status === 'abnormal' ? '異常' : '正常'}値検知`
    };
    
    await FaceColorManager.saveFaceColor(faceColorData);
    
    res.json({
      success: true,
      data: {
        expressionStatus: result.status,
        timestamp: new Date().toISOString(),
        notes: notes || ''
      }
    });
    
  } catch (error) {
    console.error('感情状態設定エラー:', error);
    res.status(500).json({
      success: false,
      error: '感情状態の設定中にエラーが発生しました'
    });
  }
});

/**
 * 現在の感情状態取得
 * GET /api/face-color/expression
 */
router.get('/expression', async (req, res) => {
  try {
    const expressionManager = new ExpressionManager();
    const currentStatus = await expressionManager.getCurrentStatus();
    
    res.json({
      success: true,
      data: currentStatus
    });
    
  } catch (error) {
    console.error('感情状態取得エラー:', error);
    res.status(500).json({
      success: false,
      error: '感情状態の取得中にエラーが発生しました'
    });
  }
});

module.exports = router;