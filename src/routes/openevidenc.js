// OpenEvidence MDファイル参照システムルーター
// T-010: OpenEvidence MDファイル参照システム

const express = require('express');
const PatientManager = require('../utils/patient-manager');
const OpenEvidencManager = require('../utils/openevidenc-manager');

const router = express.Router();

/**
 * OpenEvidence MDファイル読み込み
 * GET /api/openevidenc/load
 */
router.get('/load', async (req, res) => {
  try {
    const evidenceData = await OpenEvidencManager.loadEvidence();

    res.json({
      success: true,
      data: evidenceData
    });

  } catch (error) {
    console.error('MDファイル読み込みエラー:', error);
    res.status(500).json({
      success: false,
      error: 'MDファイルが見つかりません'
    });
  }
});

/**
 * 症状別エビデンス検索
 * GET /api/openevidenc/search?symptom=症状名
 */
router.get('/search', async (req, res) => {
  try {
    const { symptom, includePatientHistory } = req.query;

    if (!symptom || symptom.trim() === '') {
      return res.status(400).json({
        success: false,
        error: '症状を指定してください'
      });
    }

    const relevantEvidence = await OpenEvidencManager.searchBySymptom(symptom);
    let patientSpecificAdvice = '';

    // 患者履歴を考慮する場合
    if (includePatientHistory === 'true') {
      try {
        const patientData = await PatientManager.loadPatientData();
        if (patientData) {
          const evaluation = await OpenEvidencManager.evaluateForPatient({
            ...patientData,
            symptoms: [symptom]
          });
          patientSpecificAdvice = evaluation.patientSpecificAdvice;
        }
      } catch (patientError) {
        console.warn('患者データ取得エラー:', patientError);
      }
    }

    res.json({
      success: true,
      data: {
        relevantEvidence,
        searchedSymptom: symptom,
        totalResults: relevantEvidence.length,
        patientSpecificAdvice
      }
    });

  } catch (error) {
    console.error('症状検索エラー:', error);
    res.status(500).json({
      success: false,
      error: '症状検索中にエラーが発生しました'
    });
  }
});

/**
 * 複数症状の組み合わせ検索
 * POST /api/openevidenc/search-multiple
 */
router.post('/search-multiple', async (req, res) => {
  try {
    const { symptoms } = req.body;

    if (!symptoms || !Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({
        success: false,
        error: '症状の配列を指定してください'
      });
    }

    const combinedResults = await OpenEvidencManager.searchMultipleSymptoms(symptoms);

    res.json({
      success: true,
      data: combinedResults
    });

  } catch (error) {
    console.error('複数症状検索エラー:', error);
    res.status(500).json({
      success: false,
      error: '複数症状検索中にエラーが発生しました'
    });
  }
});

/**
 * 患者データに基づくエビデンス評価
 * POST /api/openevidenc/evaluate
 */
router.post('/evaluate', async (req, res) => {
  try {
    const { patientData } = req.body;

    if (!patientData) {
      return res.status(400).json({
        success: false,
        error: '患者データを指定してください'
      });
    }

    const evaluation = await OpenEvidencManager.evaluateForPatient(patientData);

    res.json({
      success: true,
      data: evaluation
    });

  } catch (error) {
    console.error('エビデンス評価エラー:', error);
    res.status(500).json({
      success: false,
      error: 'エビデンス評価中にエラーが発生しました'
    });
  }
});

/**
 * カテゴリ別フィルタリング
 * GET /api/openevidenc/filter?category=カテゴリ名
 */
router.get('/filter', async (req, res) => {
  try {
    const { category } = req.query;

    if (!category) {
      return res.status(400).json({
        success: false,
        error: 'カテゴリを指定してください'
      });
    }

    const filteredEvidence = await OpenEvidencManager.filterByCategory(category);

    res.json({
      success: true,
      data: {
        filteredEvidence,
        category,
        totalResults: filteredEvidence.length
      }
    });

  } catch (error) {
    console.error('カテゴリフィルタエラー:', error);
    res.status(500).json({
      success: false,
      error: 'カテゴリフィルタ中にエラーが発生しました'
    });
  }
});

/**
 * 年齢特化エビデンス取得
 * GET /api/openevidenc/age-specific?age=年齢
 */
router.get('/age-specific', async (req, res) => {
  try {
    const { age } = req.query;

    if (!age || isNaN(age)) {
      return res.status(400).json({
        success: false,
        error: '有効な年齢を指定してください'
      });
    }

    const ageSpecificData = await OpenEvidencManager.getAgeSpecificEvidence(parseInt(age));

    res.json({
      success: true,
      data: ageSpecificData
    });

  } catch (error) {
    console.error('年齢特化検索エラー:', error);
    res.status(500).json({
      success: false,
      error: '年齢特化検索中にエラーが発生しました'
    });
  }
});

/**
 * エビデンスソート機能
 * GET /api/openevidenc/sorted?sortBy=severity&order=desc
 */
router.get('/sorted', async (req, res) => {
  try {
    const { sortBy = 'severity', order = 'desc' } = req.query;

    const sortedEvidence = await OpenEvidencManager.getSortedEvidence(sortBy, order);

    res.json({
      success: true,
      data: {
        sortedEvidence,
        sortBy,
        order,
        totalEntries: sortedEvidence.length
      }
    });

  } catch (error) {
    console.error('エビデンスソートエラー:', error);
    res.status(500).json({
      success: false,
      error: 'エビデンスソート中にエラーが発生しました'
    });
  }
});

/**
 * MDファイル構造検証
 * GET /api/openevidenc/validate
 */
router.get('/validate', async (req, res) => {
  try {
    const validationResult = await OpenEvidencManager.validateStructure();

    res.json({
      success: true,
      data: validationResult
    });

  } catch (error) {
    console.error('MDファイル検証エラー:', error);
    res.status(500).json({
      success: false,
      error: 'MDファイル検証中にエラーが発生しました'
    });
  }
});

/**
 * MDファイル状態確認
 * GET /api/openevidenc/status
 */
router.get('/status', async (req, res) => {
  try {
    const fileStatus = await OpenEvidencManager.getFileStatus();

    res.json({
      success: true,
      data: fileStatus
    });

  } catch (error) {
    console.error('ファイル状態確認エラー:', error);
    res.status(500).json({
      success: false,
      error: 'ファイル状態確認中にエラーが発生しました'
    });
  }
});

/**
 * 統計情報取得
 * GET /api/openevidenc/statistics
 */
router.get('/statistics', async (req, res) => {
  try {
    const statistics = await OpenEvidencManager.getStatistics();

    res.json({
      success: true,
      data: statistics
    });

  } catch (error) {
    console.error('統計情報取得エラー:', error);
    res.status(500).json({
      success: false,
      error: '統計情報取得中にエラーが発生しました'
    });
  }
});

module.exports = router;