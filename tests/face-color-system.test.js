// T-009-TEST: 顔色設定変数システムテスト設計
// TDD Phase: RED - 顔色設定変数システムの失敗するテストを作成

const request = require('supertest');
const app = require('../src/server');
const fs = require('fs');
const path = require('path');
const PatientManager = require('../src/utils/patient-manager');

describe('顔色設定変数システムテスト', () => {
  const testPatientData = {
    age: 30,
    height: 170,
    weight: 65,
    medicalHistory: '特になし',
    familyHistory: '特になし'
  };

  beforeEach(async () => {
    // テスト前にpatient.mdファイルをクリーンアップ
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
    await new Promise(resolve => setTimeout(resolve, 10));
  });

  afterEach(async () => {
    // テスト後のクリーンアップ
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
  });

  test('顔色状態の設定APIが存在する', async () => {
    await PatientManager.savePatientData(testPatientData);

    const faceColorData = {
      status: 'normal',
      timestamp: new Date().toISOString(),
      notes: '顔色は健康的'
    };

    const response = await request(app)
      .post('/api/face-color/set')
      .send(faceColorData)
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('status', 'normal');
  });

  test('顔色状態の取得APIが存在する', async () => {
    await PatientManager.savePatientData(testPatientData);

    // まず顔色を設定
    await request(app)
      .post('/api/face-color/set')
      .send({
        status: 'pale',
        timestamp: new Date().toISOString(),
        notes: '顔色が青白い'
      });

    // 顔色状態を取得
    const response = await request(app)
      .get('/api/face-color/current')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('status', 'pale');
    expect(response.body.data).toHaveProperty('notes', '顔色が青白い');
  });

  test('顔色履歴の取得APIが存在する', async () => {
    await PatientManager.savePatientData(testPatientData);

    // 複数の顔色状態を設定
    const faceColorHistory = [
      { status: 'normal', notes: '健康的な顔色' },
      { status: 'red', notes: '顔が赤らんでいる' },
      { status: 'pale', notes: '顔色が青白い' }
    ];

    for (const entry of faceColorHistory) {
      await request(app)
        .post('/api/face-color/set')
        .send({
          ...entry,
          timestamp: new Date().toISOString()
        });
      await new Promise(resolve => setTimeout(resolve, 10)); // 時間差を作る
    }

    const response = await request(app)
      .get('/api/face-color/history')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThanOrEqual(3);
  });

  test('不正な顔色状態の設定で適切なエラーが返される', async () => {
    await PatientManager.savePatientData(testPatientData);

    const invalidFaceColorData = {
      status: 'invalid_color',
      timestamp: new Date().toISOString()
    };

    const response = await request(app)
      .post('/api/face-color/set')
      .send(invalidFaceColorData)
      .expect(400);
    
    expect(response.body).toHaveProperty('success', false);
    expect(response.body).toHaveProperty('error');
    expect(response.body.error).toContain('無効な顔色状態');
  });

  test('患者が未登録の場合のエラー処理', async () => {
    const faceColorData = {
      status: 'normal',
      timestamp: new Date().toISOString()
    };

    const response = await request(app)
      .post('/api/face-color/set')
      .send(faceColorData)
      .expect(400);
    
    expect(response.body).toHaveProperty('success', false);
    expect(response.body).toHaveProperty('error');
    expect(response.body.error).toContain('患者情報が登録されていません');
  });
});

describe('顔色分析機能テスト', () => {
  beforeEach(async () => {
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
    await PatientManager.savePatientData({
      age: 35,
      height: 175,
      weight: 70,
      medicalHistory: '特になし',
      familyHistory: '特になし'
    });
  });

  test('顔色に基づく健康状態分析APIが存在する', async () => {
    // 異常な顔色を設定
    await request(app)
      .post('/api/face-color/set')
      .send({
        status: 'red',
        timestamp: new Date().toISOString(),
        notes: '顔が火照っている'
      });

    const response = await request(app)
      .get('/api/face-color/analysis')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('riskLevel');
    expect(response.body.data).toHaveProperty('recommendations');
    expect(Array.isArray(response.body.data.recommendations)).toBe(true);
  });

  test('正常な顔色の分析結果', async () => {
    await request(app)
      .post('/api/face-color/set')
      .send({
        status: 'normal',
        timestamp: new Date().toISOString(),
        notes: '健康的な顔色'
      });

    const response = await request(app)
      .get('/api/face-color/analysis')
      .expect(200);
    
    expect(response.body.data.riskLevel).toBe('low');
    expect(response.body.data.recommendations).toContain('現在の健康状態を維持してください');
  });

  test('赤い顔色の分析結果', async () => {
    await request(app)
      .post('/api/face-color/set')
      .send({
        status: 'red',
        timestamp: new Date().toISOString(),
        notes: '顔が赤い'
      });

    const response = await request(app)
      .get('/api/face-color/analysis')
      .expect(200);
    
    expect(response.body.data.riskLevel).toBe('medium');
    expect(response.body.data.recommendations).toContain('体温を確認してください');
    expect(response.body.data.recommendations).toContain('水分補給を行ってください');
  });

  test('青白い顔色の分析結果', async () => {
    await request(app)
      .post('/api/face-color/set')
      .send({
        status: 'pale',
        timestamp: new Date().toISOString(),
        notes: '顔色が青白い'
      });

    const response = await request(app)
      .get('/api/face-color/analysis')
      .expect(200);
    
    expect(response.body.data.riskLevel).toBe('high');
    expect(response.body.data.recommendations).toContain('血圧を確認してください');
    expect(response.body.data.recommendations).toContain('医師への相談を検討してください');
  });
});

describe('顔色変化パターン分析テスト', () => {
  beforeEach(async () => {
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    const faceColorFilePath = path.join(__dirname, '../data/face-color.json');
    
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
    if (fs.existsSync(faceColorFilePath)) {
      fs.unlinkSync(faceColorFilePath);
    }
    
    await PatientManager.savePatientData({
      age: 40,
      height: 165,
      weight: 60,
      medicalHistory: '特になし',
      familyHistory: '特になし'
    });
  });

  test('顔色変化パターン分析APIが存在する', async () => {
    // 時系列で顔色を設定
    const colorSequence = ['normal', 'red', 'pale'];
    
    for (let i = 0; i < colorSequence.length; i++) {
      await request(app)
        .post('/api/face-color/set')
        .send({
          status: colorSequence[i],
          timestamp: new Date(Date.now() - (colorSequence.length - i) * 60000).toISOString()
        });
    }

    const response = await request(app)
      .get('/api/face-color/pattern-analysis')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('pattern');
    expect(response.body.data).toHaveProperty('trend');
  });

  test('急激な変化パターンの検出', async () => {
    const rapidChangeSequence = [
      { status: 'normal', timestamp: new Date(Date.now() - 180000).toISOString() },
      { status: 'normal', timestamp: new Date(Date.now() - 120000).toISOString() },
      { status: 'pale', timestamp: new Date(Date.now() - 60000).toISOString() }
    ];

    for (const entry of rapidChangeSequence) {
      await request(app)
        .post('/api/face-color/set')
        .send(entry);
    }

    const response = await request(app)
      .get('/api/face-color/pattern-analysis')
      .expect(200);
    
    expect(response.body.data.pattern).toBe('rapid_change');
    expect(response.body.data.trend).toBe('deteriorating');
  });

  test('安定した正常パターンの検出', async () => {
    const stableSequence = [
      { status: 'normal', timestamp: new Date(Date.now() - 600000).toISOString() },
      { status: 'normal', timestamp: new Date(Date.now() - 480000).toISOString() },
      { status: 'normal', timestamp: new Date(Date.now() - 360000).toISOString() },
      { status: 'normal', timestamp: new Date(Date.now() - 240000).toISOString() }
    ];

    for (const entry of stableSequence) {
      await request(app)
        .post('/api/face-color/set')
        .send(entry);
    }

    const response = await request(app)
      .get('/api/face-color/pattern-analysis')
      .expect(200);
    
    expect(response.body.data.pattern).toBe('stable');
    expect(response.body.data.trend).toBe('stable');
  });
});

describe('顔色アラートシステムテスト', () => {
  beforeEach(async () => {
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
    await PatientManager.savePatientData({
      age: 50,
      height: 170,
      weight: 75,
      medicalHistory: '高血圧',
      familyHistory: '心疾患'
    });
  });

  test('危険な顔色変化でアラートが生成される', async () => {
    await request(app)
      .post('/api/face-color/set')
      .send({
        status: 'pale',
        timestamp: new Date().toISOString(),
        notes: '突然顔色が青白くなった'
      });

    const response = await request(app)
      .get('/api/face-color/alerts')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('hasAlert', true);
    expect(response.body.data).toHaveProperty('alertLevel');
    expect(response.body.data.alertLevel).toBe('high');
  });

  test('正常な顔色ではアラートが生成されない', async () => {
    await request(app)
      .post('/api/face-color/set')
      .send({
        status: 'normal',
        timestamp: new Date().toISOString(),
        notes: '健康的な顔色'
      });

    const response = await request(app)
      .get('/api/face-color/alerts')
      .expect(200);
    
    expect(response.body.data.hasAlert).toBe(false);
    expect(response.body.data.alertLevel).toBe('none');
  });

  test('患者の既往歴を考慮したアラート生成', async () => {
    // 高血圧患者が顔が赤くなった場合
    await request(app)
      .post('/api/face-color/set')
      .send({
        status: 'red',
        timestamp: new Date().toISOString(),
        notes: '顔が火照っている'
      });

    const response = await request(app)
      .get('/api/face-color/alerts')
      .expect(200);
    
    expect(response.body.data.hasAlert).toBe(true);
    expect(response.body.data.alertLevel).toBe('high'); // 既往歴を考慮して高リスク
    expect(response.body.data.reasons).toContain('既往歴（高血圧）との関連性');
  });
});

describe('顔色データ統計テスト', () => {
  test('顔色データの統計情報取得APIが存在する', async () => {
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
    await PatientManager.savePatientData({
      age: 25,
      height: 160,
      weight: 55,
      medicalHistory: '特になし',
      familyHistory: '特になし'
    });

    // 統計用のデータを作成
    const testData = [
      { status: 'normal', timestamp: new Date(Date.now() - 86400000).toISOString() },
      { status: 'normal', timestamp: new Date(Date.now() - 72000000).toISOString() },
      { status: 'red', timestamp: new Date(Date.now() - 43200000).toISOString() },
      { status: 'normal', timestamp: new Date(Date.now() - 21600000).toISOString() }
    ];

    for (const entry of testData) {
      await request(app)
        .post('/api/face-color/set')
        .send(entry);
    }

    const response = await request(app)
      .get('/api/face-color/statistics')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('totalRecords');
    expect(response.body.data).toHaveProperty('colorDistribution');
    expect(response.body.data.colorDistribution).toHaveProperty('normal');
    expect(response.body.data.colorDistribution).toHaveProperty('red');
  });

  test('期間指定での統計情報取得', async () => {
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
    await PatientManager.savePatientData({
      age: 25,
      height: 160,
      weight: 55,
      medicalHistory: '特になし',
      familyHistory: '特になし'
    });

    const fromDate = new Date(Date.now() - 86400000).toISOString();
    const toDate = new Date().toISOString();

    const response = await request(app)
      .get('/api/face-color/statistics')
      .query({ from: fromDate, to: toDate })
      .expect(200);
    
    expect(response.body.data).toHaveProperty('period');
    expect(response.body.data.period).toHaveProperty('from');
    expect(response.body.data.period).toHaveProperty('to');
  });
});