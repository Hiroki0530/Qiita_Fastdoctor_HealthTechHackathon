// T-010-TEST: OpenEvidence MDファイル参照システムテスト設計
// TDD Phase: RED - OpenEvidence MDファイル参照システムの失敗するテストを作成

const request = require('supertest');
const app = require('../src/server');
const fs = require('fs');
const path = require('path');
const PatientManager = require('../src/utils/patient-manager');

describe('OpenEvidence MDファイル参照システムテスト', () => {
  const testPatientData = {
    age: 30,
    height: 170,
    weight: 65,
    medicalHistory: '軽度の高血圧',
    familyHistory: '糖尿病の家族歴'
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

  test('OpenEvidence MDファイル読み込みAPIが存在する', async () => {
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .get('/api/openevidenc/load')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('evidence');
  });

  test('症状別のエビデンス検索APIが存在する', async () => {
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .get('/api/openevidenc/search')
      .query({ symptom: '血圧異常' })
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toHaveProperty('relevantEvidence');
    expect(Array.isArray(response.body.data.relevantEvidence)).toBe(true);
  });

  test('血中酸素濃度異常のエビデンス検索', async () => {
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .get('/api/openevidenc/search')
      .query({ symptom: '血中酸素濃度低下' })
      .expect(200);
    
    expect(response.body.data.relevantEvidence.length).toBeGreaterThan(0);
    expect(response.body.data.relevantEvidence[0]).toHaveProperty('title');
    expect(response.body.data.relevantEvidence[0]).toHaveProperty('description');
    expect(response.body.data.relevantEvidence[0]).toHaveProperty('recommendations');
  });

  test('顔色異常のエビデンス検索', async () => {
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .get('/api/openevidenc/search')
      .query({ symptom: '顔色青白い' })
      .expect(200);
    
    expect(response.body.data.relevantEvidence.length).toBeGreaterThan(0);
    const evidence = response.body.data.relevantEvidence[0];
    expect(evidence).toHaveProperty('title');
    expect(evidence).toHaveProperty('severity');
    expect(['low', 'medium', 'high']).toContain(evidence.severity);
  });

  test('患者の既往歴を考慮したエビデンス検索', async () => {
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .get('/api/openevidenc/search')
      .query({ 
        symptom: '血圧上昇',
        includePatientHistory: true
      })
      .expect(200);
    
    expect(response.body.data).toHaveProperty('patientSpecificAdvice');
    expect(response.body.data.patientSpecificAdvice).toContain('高血圧');
  });

  test('複数症状の組み合わせエビデンス検索', async () => {
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .post('/api/openevidenc/search-multiple')
      .send({
        symptoms: ['血中酸素濃度低下', '顔色青白い', '疲労感']
      })
      .expect(200);
    
    expect(response.body.data).toHaveProperty('combinedAnalysis');
    expect(response.body.data).toHaveProperty('priorityRecommendations');
    expect(Array.isArray(response.body.data.priorityRecommendations)).toBe(true);
  });

  test('エビデンスの重要度評価APIが存在する', async () => {
    await PatientManager.savePatientData(testPatientData);

    const response = await request(app)
      .post('/api/openevidenc/evaluate')
      .send({
        patientData: {
          age: 30,
          symptoms: ['血中酸素濃度低下'],
          medicalHistory: '軽度の高血圧'
        }
      })
      .expect(200);
    
    expect(response.body.data).toHaveProperty('urgencyLevel');
    expect(response.body.data).toHaveProperty('riskFactors');
    expect(response.body.data).toHaveProperty('immediateActions');
    expect(['low', 'medium', 'high', 'emergency']).toContain(response.body.data.urgencyLevel);
  });
});

describe('OpenEvidence MDファイル管理テスト', () => {
  test('MDファイルの存在確認APIが存在する', async () => {
    const response = await request(app)
      .get('/api/openevidenc/status')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body.data).toHaveProperty('fileExists');
    expect(response.body.data).toHaveProperty('lastUpdated');
    expect(response.body.data).toHaveProperty('totalEntries');
  });

  test('MDファイルの内容統計情報取得', async () => {
    const response = await request(app)
      .get('/api/openevidenc/statistics')
      .expect(200);
    
    expect(response.body.data).toHaveProperty('categoryCounts');
    expect(response.body.data).toHaveProperty('severityDistribution');
    expect(response.body.data).toHaveProperty('mostCommonSymptoms');
    expect(Array.isArray(response.body.data.mostCommonSymptoms)).toBe(true);
  });

  test('無効な症状クエリでエラーハンドリング', async () => {
    const response = await request(app)
      .get('/api/openevidenc/search')
      .query({ symptom: '' })
      .expect(400);
    
    expect(response.body).toHaveProperty('success', false);
    expect(response.body).toHaveProperty('error');
    expect(response.body.error).toContain('症状を指定してください');
  });

  test('MDファイルが存在しない場合のエラーハンドリング', async () => {
    // MDファイルを一時的に移動させてテスト
    const evidenceFilePath = path.join(__dirname, '../data/openevidenc.md');
    const backupPath = path.join(__dirname, '../data/openevidenc.md.backup');
    
    if (fs.existsSync(evidenceFilePath)) {
      fs.renameSync(evidenceFilePath, backupPath);
    }

    try {
      const response = await request(app)
        .get('/api/openevidenc/load')
        .expect(500);
      
      expect(response.body).toHaveProperty('success', false);
      expect(response.body.error).toContain('MDファイルが見つかりません');
    } finally {
      // ファイルを復元
      if (fs.existsSync(backupPath)) {
        fs.renameSync(backupPath, evidenceFilePath);
      }
    }
  });
});

describe('OpenEvidence MDファイルパース機能テスト', () => {
  test('MDファイルの構造検証', async () => {
    const response = await request(app)
      .get('/api/openevidenc/validate')
      .expect(200);
    
    expect(response.body.data).toHaveProperty('isValid');
    expect(response.body.data).toHaveProperty('structure');
    expect(response.body.data.structure).toHaveProperty('sections');
    expect(response.body.data.structure).toHaveProperty('entries');
  });

  test('MDファイル内のエビデンスエントリ形式確認', async () => {
    const response = await request(app)
      .get('/api/openevidenc/load')
      .expect(200);
    
    if (response.body.data.evidence.length > 0) {
      const firstEntry = response.body.data.evidence[0];
      expect(firstEntry).toHaveProperty('id');
      expect(firstEntry).toHaveProperty('title');
      expect(firstEntry).toHaveProperty('category');
      expect(firstEntry).toHaveProperty('symptoms');
      expect(firstEntry).toHaveProperty('description');
      expect(firstEntry).toHaveProperty('recommendations');
      expect(firstEntry).toHaveProperty('severity');
      expect(firstEntry).toHaveProperty('ageGroups');
    }
  });

  test('症状カテゴリ別フィルタリング', async () => {
    const response = await request(app)
      .get('/api/openevidenc/filter')
      .query({ category: '循環器系' })
      .expect(200);
    
    expect(response.body.data).toHaveProperty('filteredEvidence');
    expect(Array.isArray(response.body.data.filteredEvidence)).toBe(true);
    
    if (response.body.data.filteredEvidence.length > 0) {
      response.body.data.filteredEvidence.forEach(entry => {
        expect(entry.category).toContain('循環器系');
      });
    }
  });

  test('年齢グループ別エビデンス取得', async () => {
    const response = await request(app)
      .get('/api/openevidenc/age-specific')
      .query({ age: 30 })
      .expect(200);
    
    expect(response.body.data).toHaveProperty('ageSpecificEvidence');
    expect(response.body.data).toHaveProperty('applicableEntries');
    expect(Array.isArray(response.body.data.applicableEntries)).toBe(true);
  });

  test('エビデンスの重要度ソート機能', async () => {
    const response = await request(app)
      .get('/api/openevidenc/sorted')
      .query({ sortBy: 'severity', order: 'desc' })
      .expect(200);
    
    expect(response.body.data).toHaveProperty('sortedEvidence');
    const evidence = response.body.data.sortedEvidence;
    
    if (evidence.length > 1) {
      // 重要度順にソートされているか確認
      const severityOrder = { 'emergency': 4, 'high': 3, 'medium': 2, 'low': 1 };
      for (let i = 0; i < evidence.length - 1; i++) {
        const currentSeverity = severityOrder[evidence[i].severity] || 0;
        const nextSeverity = severityOrder[evidence[i + 1].severity] || 0;
        expect(currentSeverity).toBeGreaterThanOrEqual(nextSeverity);
      }
    }
  });
});