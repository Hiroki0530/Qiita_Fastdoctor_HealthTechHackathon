// 患者情報管理API ルーター

const express = require('express');
const PatientManager = require('../utils/patient-manager');
const HealthCalculator = require('../utils/health-calculator');

const router = express.Router();

/**
 * 患者情報登録
 * POST /api/patient/register
 */
router.post('/register', async (req, res) => {
  try {
    const patientData = req.body;
    
    // バリデーション
    const validation = PatientManager.validatePatientData(patientData);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: validation.errors.join(', ')
      });
    }

    // 患者情報を保存
    await PatientManager.savePatientData(patientData);
    
    res.status(201).json({
      success: true,
      message: '患者情報が正常に登録されました'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 患者情報取得
 * GET /api/patient
 */
router.get('/', async (req, res) => {
  try {
    const patientData = await PatientManager.loadPatientData();
    
    res.status(200).json({
      success: true,
      data: patientData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 患者情報更新
 * PUT /api/patient/update
 */
router.put('/update', async (req, res) => {
  try {
    const updateData = req.body;
    
    await PatientManager.updatePatientData(updateData);
    
    res.status(200).json({
      success: true,
      message: '患者情報が正常に更新されました'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 患者情報削除
 * DELETE /api/patient
 */
router.delete('/', async (req, res) => {
  try {
    const deleted = await PatientManager.deletePatientData();
    
    if (deleted) {
      res.status(200).json({
        success: true,
        message: '患者情報が正常に削除されました'
      });
    } else {
      res.status(200).json({
        success: true,
        message: '削除対象の患者情報が存在しませんでした'
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 患者情報存在チェック
 * GET /api/patient/exists
 */
router.get('/exists', (req, res) => {
  try {
    const exists = PatientManager.patientDataExists();
    
    res.status(200).json({
      success: true,
      exists: exists
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 患者情報詳細表示
 * GET /api/patient/details
 */
router.get('/details', async (req, res) => {
  try {
    const patientData = await PatientManager.loadPatientData();
    
    if (!patientData) {
      return res.status(200).json({
        success: true,
        data: null,
        message: '患者情報が登録されていません'
      });
    }

    // BMIと健康リスク評価を追加
    const bmi = HealthCalculator.calculateBMI(patientData.weight, patientData.height);
    const bmiCategory = HealthCalculator.getBMICategory(bmi);
    const healthRisk = HealthCalculator.assessHealthRisk(patientData);

    const enhancedData = {
      ...patientData,
      bmi: Math.round(bmi * 10) / 10,
      bmiCategory: bmiCategory,
      healthRisk: healthRisk
    };
    
    res.status(200).json({
      success: true,
      data: enhancedData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 患者情報編集画面データ
 * GET /api/patient/edit
 */
router.get('/edit', async (req, res) => {
  try {
    const patientData = await PatientManager.loadPatientData();
    
    const formData = patientData ? {
      age: patientData.age,
      height: patientData.height,
      weight: patientData.weight,
      medicalHistory: patientData.medicalHistory || '',
      familyHistory: patientData.familyHistory || ''
    } : {
      age: '',
      height: '',
      weight: '',
      medicalHistory: '',
      familyHistory: ''
    };

    const validationRules = {
      age: { min: 0, max: 120, required: true },
      height: { min: 100, max: 250, required: true },
      weight: { min: 20, max: 200, required: true },
      medicalHistory: { required: false },
      familyHistory: { required: false }
    };
    
    res.status(200).json({
      success: true,
      data: {
        formData: formData,
        validationRules: validationRules
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 患者情報統計
 * GET /api/patient/stats
 */
router.get('/stats', async (req, res) => {
  try {
    const patientData = await PatientManager.loadPatientData();
    
    if (!patientData) {
      return res.status(200).json({
        success: true,
        data: null,
        message: '統計情報がありません'
      });
    }

    const stats = HealthCalculator.calculateComprehensiveStats(patientData);
    
    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * 患者情報更新履歴
 * GET /api/patient/history
 */
router.get('/history', async (req, res) => {
  try {
    // 簡易実装：現在は単一ファイルなので履歴は限定的
    const patientData = await PatientManager.loadPatientData();
    
    if (!patientData) {
      return res.status(200).json({
        success: true,
        data: [],
        message: '履歴がありません'
      });
    }

    // 現在の実装では履歴機能は簡易版
    const history = [{
      timestamp: patientData.registrationDate || new Date().toISOString(),
      action: 'registration',
      changes: '患者情報が登録されました'
    }];
    
    res.status(200).json({
      success: true,
      data: history
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;