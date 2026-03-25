// T-003-TEST: ダミーデータ検証テスト
// TDD Phase: RED - データ形式・内容検証の失敗するテストを作成

const fs = require('fs');
const path = require('path');
const xml2js = require('xml2js');

describe('XMLデータ解析テスト', () => {
  const xmlFilePath = path.join(__dirname, '../data/dummy_sensor.xml');
  let xmlData;

  beforeAll(async () => {
    const xmlContent = fs.readFileSync(xmlFilePath, 'utf8');
    const parser = new xml2js.Parser();
    xmlData = await parser.parseStringPromise(xmlContent);
  });

  test('XMLファイルが存在し、正しく解析できる', () => {
    expect(fs.existsSync(xmlFilePath)).toBe(true);
    expect(xmlData).toBeDefined();
    expect(xmlData.smartwatch_data).toBeDefined();
  });

  test('デバイス情報が正しく含まれている', () => {
    const deviceInfo = xmlData.smartwatch_data.device_info[0];
    
    expect(deviceInfo.model).toBeDefined();
    expect(deviceInfo.serial).toBeDefined();
    expect(deviceInfo.firmware).toBeDefined();
    
    expect(deviceInfo.model[0]).toContain('Health Watch');
    expect(deviceInfo.serial[0]).toMatch(/^HW\d{3}-\d{4}$/);
  });

  test('測定データが適切な形式で含まれている', () => {
    const readings = xmlData.smartwatch_data.readings[0].reading;
    
    expect(Array.isArray(readings)).toBe(true);
    expect(readings.length).toBeGreaterThan(0);
    
    readings.forEach(reading => {
      expect(reading.timestamp).toBeDefined();
      expect(reading.oxygen_saturation).toBeDefined();
      expect(reading.heart_rate).toBeDefined();
      expect(reading.status).toBeDefined();
    });
  });

  test('血中酸素濃度データが有効な範囲内にある', () => {
    const readings = xmlData.smartwatch_data.readings[0].reading;
    
    readings.forEach(reading => {
      const oxygenLevel = parseInt(reading.oxygen_saturation[0]);
      expect(oxygenLevel).toBeGreaterThanOrEqual(70); // 最低値
      expect(oxygenLevel).toBeLessThanOrEqual(100);   // 最高値
    });
  });

  test('心拍数データが有効な範囲内にある', () => {
    const readings = xmlData.smartwatch_data.readings[0].reading;
    
    readings.forEach(reading => {
      const heartRate = parseInt(reading.heart_rate[0]);
      expect(heartRate).toBeGreaterThanOrEqual(40);  // 最低値
      expect(heartRate).toBeLessThanOrEqual(200);    // 最高値
    });
  });

  test('異常検知用のデータが含まれている（92%以下が複数回）', () => {
    const readings = xmlData.smartwatch_data.readings[0].reading;
    
    const lowOxygenReadings = readings.filter(reading => {
      const oxygenLevel = parseInt(reading.oxygen_saturation[0]);
      return oxygenLevel <= 92;
    });
    
    expect(lowOxygenReadings.length).toBeGreaterThanOrEqual(2);
  });
});

describe('JSON質問データテスト', () => {
  const questionsFilePath = path.join(__dirname, '../data/questions.json');
  let questionsData;

  beforeAll(() => {
    const questionsContent = fs.readFileSync(questionsFilePath, 'utf8');
    questionsData = JSON.parse(questionsContent);
  });

  test('質問データファイルが存在し、正しく解析できる', () => {
    expect(fs.existsSync(questionsFilePath)).toBe(true);
    expect(questionsData).toBeDefined();
    expect(questionsData.consultation_questions).toBeDefined();
  });

  test('一般的な質問が含まれている', () => {
    const generalQuestions = questionsData.consultation_questions.general;
    
    expect(Array.isArray(generalQuestions)).toBe(true);
    expect(generalQuestions.length).toBeGreaterThan(0);
    
    generalQuestions.forEach(question => {
      expect(question.id).toBeDefined();
      expect(question.question).toBeDefined();
      expect(question.type).toBeDefined();
      expect(question.required).toBeDefined();
    });
  });

  test('血中酸素濃度関連の質問が含まれている', () => {
    const oxygenQuestions = questionsData.consultation_questions.oxygen_related;
    
    expect(Array.isArray(oxygenQuestions)).toBe(true);
    expect(oxygenQuestions.length).toBeGreaterThan(0);
    
    expect(oxygenQuestions[0].question).toContain('息苦しさ');
  });

  test('顔色関連の質問が含まれている', () => {
    const faceColorQuestions = questionsData.consultation_questions.face_color_related;
    
    expect(Array.isArray(faceColorQuestions)).toBe(true);
    expect(faceColorQuestions.length).toBeGreaterThan(0);
    
    expect(faceColorQuestions[0].question).toContain('体温');
  });

  test('質問IDが一意である', () => {
    const allQuestions = [
      ...questionsData.consultation_questions.general,
      ...questionsData.consultation_questions.oxygen_related,
      ...questionsData.consultation_questions.face_color_related
    ];
    
    const questionIds = allQuestions.map(q => q.id);
    const uniqueIds = new Set(questionIds);
    
    expect(uniqueIds.size).toBe(questionIds.length);
  });

  test('メタデータが正しく設定されている', () => {
    const metadata = questionsData.metadata;
    
    expect(metadata.version).toBeDefined();
    expect(metadata.last_updated).toBeDefined();
    expect(metadata.total_questions).toBeGreaterThan(0);
  });
});

describe('データ解析ユーティリティテスト', () => {
  test('XMLデータ解析関数が存在する', () => {
    // この関数は後で実装予定
    const DataParser = require('../src/utils/data-parser');
    expect(DataParser).toBeDefined();
    expect(typeof DataParser.parseXmlSensorData).toBe('function');
  });

  test('異常検知関数が存在する', () => {
    // この関数は後で実装予定
    const AnomalyDetector = require('../src/utils/anomaly-detector');
    expect(AnomalyDetector).toBeDefined();
    expect(typeof AnomalyDetector.detectOxygenAnomaly).toBe('function');
  });

  test('質問データ取得関数が存在する', () => {
    // この関数は後で実装予定
    const QuestionManager = require('../src/utils/question-manager');
    expect(QuestionManager).toBeDefined();
    expect(typeof QuestionManager.getQuestionsByType).toBe('function');
  });

  test('XMLデータから最新の血中酸素濃度を取得できる', () => {
    const DataParser = require('../src/utils/data-parser');
    const xmlFilePath = path.join(__dirname, '../data/dummy_sensor.xml');
    
    const latestOxygen = DataParser.getLatestOxygenLevel(xmlFilePath);
    expect(typeof latestOxygen).toBe('number');
    expect(latestOxygen).toBeGreaterThanOrEqual(70);
    expect(latestOxygen).toBeLessThanOrEqual(100);
  });

  test('異常検知が正しく動作する', () => {
    const AnomalyDetector = require('../src/utils/anomaly-detector');
    
    // 正常値のテスト
    expect(AnomalyDetector.detectOxygenAnomaly([98, 97, 96])).toBe(false);
    
    // 異常値のテスト
    expect(AnomalyDetector.detectOxygenAnomaly([91, 90, 89])).toBe(true);
    
    // 境界値のテスト
    expect(AnomalyDetector.detectOxygenAnomaly([93, 92, 91])).toBe(true);
  });
});