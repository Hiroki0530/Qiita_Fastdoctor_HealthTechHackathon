// T-006-TEST: 患者情報参照テスト設計
// TDD Phase: RED - 患者情報表示・編集機能の失敗するテストを作成

const request = require('supertest');
const app = require('../src/server');
const fs = require('fs');
const path = require('path');
const PatientManager = require('../src/utils/patient-manager');

describe('患者情報表示機能テスト', () => {
  const testPatientData = {
    age: 35,
    height: 172,
    weight: 68,
    medicalHistory: '軽度の高血圧',
    familyHistory: '父親：糖尿病、母親：高血圧'
  };

  beforeEach(async () => {
    // テスト前にpatient.mdファイルをクリーンアップ
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
    // 少し待機してファイルシステムの処理を確実にする
    await new Promise(resolve => setTimeout(resolve, 10));
  });

  afterEach(async () => {
    // テスト後のクリーンアップ
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
  });

  test('患者情報詳細表示APIが存在する', async () => {
    // まず患者情報を登録
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .get('/api/patient/details')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('age', 35);
    expect(response.body.data).toHaveProperty('height', 172);
    expect(response.body.data).toHaveProperty('weight', 68);
  });

  test('患者情報が存在しない場合の詳細表示処理', async () => {
    const response = await request(app)
      .get('/api/patient/details')
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBe(null);
    expect(response.body).toHaveProperty('message');
    expect(response.body.message).toContain('登録されていません');
  });

  test('患者情報のBMI計算が含まれる', async () => {
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .get('/api/patient/details')
      .expect(200);
    
    expect(response.body.data).toHaveProperty('bmi');
    expect(response.body.data).toHaveProperty('bmiCategory');
    
    // BMI = 68 / (1.72^2) ≈ 23.0
    expect(response.body.data.bmi).toBeCloseTo(23.0, 1);
    expect(response.body.data.bmiCategory).toBe('標準');
  });

  test('患者情報に健康リスク評価が含まれる', async () => {
    const riskPatientData = {
      age: 65,
      height: 165,
      weight: 85,
      medicalHistory: '糖尿病、高血圧',
      familyHistory: '心疾患の家族歴あり'
    };

    await PatientManager.savePatientData(riskPatientData);

    const response = await request(app)
      .get('/api/patient/details')
      .expect(200);
    
    expect(response.body.data).toHaveProperty('healthRisk');
    expect(response.body.data.healthRisk).toHaveProperty('level');
    expect(response.body.data.healthRisk).toHaveProperty('factors');
    expect(Array.isArray(response.body.data.healthRisk.factors)).toBe(true);
  });
});

describe('患者情報編集機能テスト', () => {
  test('患者情報編集画面データ取得APIが存在する', async () => {
    const editData = {
      age: 30,
      height: 170,
      weight: 65,
      medicalHistory: '特になし',
      familyHistory: '特になし'
    };

    await PatientManager.savePatientData(editData);

    const response = await request(app)
      .get('/api/patient/edit')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('formData');
    expect(response.body.data.formData.age).toBe(30);
  });

  test('患者情報が存在しない場合の編集画面データ', async () => {
    // 患者データが残っていないことを確認
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    
    const response = await request(app)
      .get('/api/patient/edit')
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveProperty('formData');
    expect(response.body.data.formData).toEqual({
      age: '',
      height: '',
      weight: '',
      medicalHistory: '',
      familyHistory: ''
    });
  });

  test('フォームバリデーションルールが返される', async () => {
    const response = await request(app)
      .get('/api/patient/edit')
      .expect(200);
    
    expect(response.body.data).toHaveProperty('validationRules');
    expect(response.body.data.validationRules).toHaveProperty('age');
    expect(response.body.data.validationRules.age).toHaveProperty('min', 0);
    expect(response.body.data.validationRules.age).toHaveProperty('max', 120);
  });
});

describe('患者情報統計機能テスト', () => {
  test('患者情報統計APIが存在する', async () => {
    const statsData = {
      age: 45,
      height: 175,
      weight: 80,
      medicalHistory: '高血圧',
      familyHistory: '糖尿病の家族歴'
    };

    await PatientManager.savePatientData(statsData);

    const response = await request(app)
      .get('/api/patient/stats')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('basicStats');
    expect(response.body.data).toHaveProperty('healthMetrics');
  });

  test('基本統計情報が正しく計算される', async () => {
    const statsData = {
      age: 40,
      height: 170,
      weight: 70,
      medicalHistory: '特になし',
      familyHistory: '特になし'
    };

    await PatientManager.savePatientData(statsData);

    const response = await request(app)
      .get('/api/patient/stats')
      .expect(200);
    
    const basicStats = response.body.data.basicStats;
    expect(basicStats).toHaveProperty('bmi');
    expect(basicStats).toHaveProperty('idealWeight');
    expect(basicStats).toHaveProperty('ageGroup');
    
    // BMI = 70 / (1.70^2) ≈ 24.2
    expect(basicStats.bmi).toBeCloseTo(24.2, 1);
  });

  test('健康メトリクスが含まれる', async () => {
    const statsData = {
      age: 50,
      height: 165,
      weight: 75,
      medicalHistory: '軽度の高血圧',
      familyHistory: '心疾患の家族歴'
    };

    await PatientManager.savePatientData(statsData);

    const response = await request(app)
      .get('/api/patient/stats')
      .expect(200);
    
    const healthMetrics = response.body.data.healthMetrics;
    expect(healthMetrics).toHaveProperty('riskFactors');
    expect(healthMetrics).toHaveProperty('recommendations');
    expect(Array.isArray(healthMetrics.riskFactors)).toBe(true);
    expect(Array.isArray(healthMetrics.recommendations)).toBe(true);
  });

  test('患者情報が存在しない場合の統計処理', async () => {
    // 患者データが残っていないことを確認
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    
    const response = await request(app)
      .get('/api/patient/stats')
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBe(null);
    expect(response.body).toHaveProperty('message');
    expect(response.body.message).toContain('統計情報がありません');
  });
});

describe('患者情報履歴機能テスト', () => {
  test('患者情報更新履歴APIが存在する', async () => {
    // 初回登録
    await PatientManager.savePatientData({
      age: 30,
      height: 170,
      weight: 65,
      medicalHistory: '特になし',
      familyHistory: '特になし'
    });

    // 更新
    await PatientManager.updatePatientData({
      weight: 67,
      medicalHistory: '軽度の高血圧'
    });

    const response = await request(app)
      .get('/api/patient/history')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  test('履歴が存在しない場合の処理', async () => {
    // 患者データが残っていないことを確認
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    
    const response = await request(app)
      .get('/api/patient/history')
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual([]);
    expect(response.body).toHaveProperty('message');
    expect(response.body.message).toContain('履歴がありません');
  });

  test('履歴エントリーに適切な情報が含まれる', async () => {
    await PatientManager.savePatientData({
      age: 25,
      height: 160,
      weight: 55,
      medicalHistory: 'アレルギー',
      familyHistory: '特になし'
    });

    const response = await request(app)
      .get('/api/patient/history')
      .expect(200);
    
    if (response.body.data.length > 0) {
      const historyEntry = response.body.data[0];
      expect(historyEntry).toHaveProperty('timestamp');
      expect(historyEntry).toHaveProperty('action');
      expect(historyEntry).toHaveProperty('changes');
    }
  });
});

describe('患者情報表示ページテスト', () => {
  test('患者情報表示ページが存在する', async () => {
    const response = await request(app)
      .get('/patient-view.html')
      .expect(200);
    
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('患者情報表示');
  });

  test('患者編集ページが存在する', async () => {
    const response = await request(app)
      .get('/patient-edit.html')
      .expect(200);
    
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('患者情報編集');
  });
});