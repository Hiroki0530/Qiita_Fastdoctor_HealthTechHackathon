// T-007-TEST: スマートウォッチデータ読み込みテスト設計
// TDD Phase: RED - スマートウォッチデータ処理の失敗するテストを作成

const fs = require('fs');
const path = require('path');
const { DataParser } = require('../src/utils');

describe('スマートウォッチデータ読み込み機能テスト', () => {
  const testDataDir = path.join(__dirname, '../data/smartwatch');
  const sampleXmlPath = path.join(testDataDir, 'sample_data.xml');

  beforeEach(() => {
    // テスト用XMLデータディレクトリの準備
    if (!fs.existsSync(testDataDir)) {
      fs.mkdirSync(testDataDir, { recursive: true });
    }
  });

  afterEach(() => {
    // テスト後のクリーンアップ
    if (fs.existsSync(sampleXmlPath)) {
      fs.unlinkSync(sampleXmlPath);
    }
  });

  test('XMLファイルからセンサーデータを読み込める', async () => {
    // サンプルXMLデータを作成
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<SensorData>
  <Timestamp>2025-08-02T14:30:00Z</Timestamp>
  <BloodOxygen>98</BloodOxygen>
  <HeartRate>72</HeartRate>
  <Temperature>36.5</Temperature>
  <Steps>8450</Steps>
</SensorData>`;
    
    fs.writeFileSync(sampleXmlPath, sampleXml);

    // XMLデータを解析
    const parsedData = await DataParser.parseXmlFile(sampleXmlPath);
    
    expect(parsedData).toHaveProperty('timestamp');
    expect(parsedData).toHaveProperty('bloodOxygen', 98);
    expect(parsedData).toHaveProperty('heartRate', 72);
    expect(parsedData).toHaveProperty('temperature', 36.5);
    expect(parsedData).toHaveProperty('steps', 8450);
  });

  test('複数のセンサーデータエントリーを処理できる', async () => {
    const multiEntryXml = `<?xml version="1.0" encoding="UTF-8"?>
<SensorDataCollection>
  <SensorData>
    <Timestamp>2025-08-02T14:00:00Z</Timestamp>
    <BloodOxygen>97</BloodOxygen>
    <HeartRate>68</HeartRate>
  </SensorData>
  <SensorData>
    <Timestamp>2025-08-02T14:30:00Z</Timestamp>
    <BloodOxygen>98</BloodOxygen>
    <HeartRate>72</HeartRate>
  </SensorData>
  <SensorData>
    <Timestamp>2025-08-02T15:00:00Z</Timestamp>
    <BloodOxygen>96</BloodOxygen>
    <HeartRate>75</HeartRate>
  </SensorData>
</SensorDataCollection>`;

    fs.writeFileSync(sampleXmlPath, multiEntryXml);

    const parsedData = await DataParser.parseXmlFileCollection(sampleXmlPath);
    
    expect(Array.isArray(parsedData)).toBe(true);
    expect(parsedData).toHaveLength(3);
    expect(parsedData[0]).toHaveProperty('bloodOxygen', 97);
    expect(parsedData[1]).toHaveProperty('bloodOxygen', 98);
    expect(parsedData[2]).toHaveProperty('bloodOxygen', 96);
  });

  test('不正なXMLファイルの処理でエラーが発生する', async () => {
    const invalidXml = `<?xml version="1.0" encoding="UTF-8"?>
<SensorData>
  <Timestamp>2025-08-02T14:30:00Z</Timestamp>
  <BloodOxygen>98</BloodOxygen>
  <!-- 閉じタグが不正 -->
</InvalidData>`;

    fs.writeFileSync(sampleXmlPath, invalidXml);

    await expect(DataParser.parseXmlFile(sampleXmlPath))
      .rejects
      .toThrow('XML解析エラー');
  });

  test('存在しないファイルの処理でエラーが発生する', async () => {
    const nonExistentPath = path.join(testDataDir, 'nonexistent.xml');
    
    await expect(DataParser.parseXmlFile(nonExistentPath))
      .rejects
      .toThrow('ファイルが見つかりません');
  });

  test('血中酸素濃度データの妥当性チェック', async () => {
    const validationXml = `<?xml version="1.0" encoding="UTF-8"?>
<SensorData>
  <Timestamp>2025-08-02T14:30:00Z</Timestamp>
  <BloodOxygen>150</BloodOxygen>
  <HeartRate>72</HeartRate>
</SensorData>`;

    fs.writeFileSync(sampleXmlPath, validationXml);

    const parsedData = await DataParser.parseXmlFile(sampleXmlPath);
    
    expect(parsedData).toHaveProperty('validationErrors');
    expect(parsedData.validationErrors).toContain('血中酸素濃度が正常範囲外です');
  });

  test('タイムスタンプ形式の検証', async () => {
    const timestampXml = `<?xml version="1.0" encoding="UTF-8"?>
<SensorData>
  <Timestamp>invalid-timestamp</Timestamp>
  <BloodOxygen>98</BloodOxygen>
</SensorData>`;

    fs.writeFileSync(sampleXmlPath, timestampXml);

    const parsedData = await DataParser.parseXmlFile(sampleXmlPath);
    
    expect(parsedData).toHaveProperty('validationErrors');
    expect(parsedData.validationErrors).toContain('タイムスタンプ形式が不正です');
  });

  test('欠損データの処理', async () => {
    const incompleteXml = `<?xml version="1.0" encoding="UTF-8"?>
<SensorData>
  <Timestamp>2025-08-02T14:30:00Z</Timestamp>
  <HeartRate>72</HeartRate>
  <!-- BloodOxygenが欠損 -->
</SensorData>`;

    fs.writeFileSync(sampleXmlPath, incompleteXml);

    const parsedData = await DataParser.parseXmlFile(sampleXmlPath);
    
    expect(parsedData).toHaveProperty('bloodOxygen', null);
    expect(parsedData).toHaveProperty('heartRate', 72);
    expect(parsedData).toHaveProperty('validationWarnings');
    expect(parsedData.validationWarnings).toContain('血中酸素濃度データが欠損しています');
  });
});

describe('リアルタイムデータストリーミングテスト', () => {
  test('データストリームの監視が開始できる', () => {
    const streamWatcher = new DataParser.StreamWatcher();
    const testDataDir = path.join(__dirname, '../data/smartwatch/test');
    
    expect(streamWatcher.isWatching()).toBe(false);
    
    streamWatcher.startWatching(testDataDir);
    expect(streamWatcher.isWatching()).toBe(true);
    
    streamWatcher.stopWatching();
  });

  test('新しいデータファイルの検出', (done) => {
    const streamWatcher = new DataParser.StreamWatcher();
    const testDataDir = path.join(__dirname, '../data/smartwatch/stream');
    
    if (!fs.existsSync(testDataDir)) {
      fs.mkdirSync(testDataDir, { recursive: true });
    }

    streamWatcher.on('newData', (data) => {
      expect(data).toHaveProperty('filePath');
      expect(data).toHaveProperty('timestamp');
      streamWatcher.stopWatching();
      done();
    });

    streamWatcher.startWatching(testDataDir);

    // 新しいファイルを作成してイベントをトリガー
    setTimeout(() => {
      const newFilePath = path.join(testDataDir, `data_${Date.now()}.xml`);
      fs.writeFileSync(newFilePath, `<?xml version="1.0"?>
<SensorData>
  <Timestamp>2025-08-02T15:00:00Z</Timestamp>
  <BloodOxygen>99</BloodOxygen>
</SensorData>`);
    }, 100);
  });

  test('データストリームの停止', () => {
    const streamWatcher = new DataParser.StreamWatcher();
    const testDataDir = path.join(__dirname, '../data/smartwatch/test');
    
    streamWatcher.startWatching(testDataDir);
    expect(streamWatcher.isWatching()).toBe(true);
    
    streamWatcher.stopWatching();
    expect(streamWatcher.isWatching()).toBe(false);
  });
});

describe('データ集約・統計機能テスト', () => {
  test('時系列データの集約処理', () => {
    const timeSeriesData = [
      { timestamp: '2025-08-02T14:00:00Z', bloodOxygen: 97 },
      { timestamp: '2025-08-02T14:15:00Z', bloodOxygen: 98 },
      { timestamp: '2025-08-02T14:30:00Z', bloodOxygen: 96 },
      { timestamp: '2025-08-02T14:45:00Z', bloodOxygen: 99 }
    ];

    const aggregatedData = DataParser.aggregateTimeSeriesData(timeSeriesData, '30min');
    
    expect(aggregatedData).toHaveProperty('intervals');
    expect(aggregatedData.intervals).toHaveLength(2);
    expect(aggregatedData.intervals[0]).toHaveProperty('averageBloodOxygen');
    expect(aggregatedData.intervals[0]).toHaveProperty('minBloodOxygen');
    expect(aggregatedData.intervals[0]).toHaveProperty('maxBloodOxygen');
  });

  test('異常値の検出と除外', () => {
    const dataWithOutliers = [
      { bloodOxygen: 98 },
      { bloodOxygen: 97 },
      { bloodOxygen: 45 }, // 異常値
      { bloodOxygen: 99 },
      { bloodOxygen: 150 } // 異常値
    ];

    const cleanedData = DataParser.removeOutliers(dataWithOutliers, 'bloodOxygen');
    
    expect(cleanedData.validData).toHaveLength(3);
    expect(cleanedData.outliers).toHaveLength(2);
    expect(cleanedData.outliers[0]).toHaveProperty('bloodOxygen', 45);
    expect(cleanedData.outliers[1]).toHaveProperty('bloodOxygen', 150);
  });

  test('データ品質レポートの生成', () => {
    const sampleData = [
      { timestamp: '2025-08-02T14:00:00Z', bloodOxygen: 98, heartRate: 72 },
      { timestamp: '2025-08-02T14:30:00Z', bloodOxygen: null, heartRate: 75 },
      { timestamp: '2025-08-02T15:00:00Z', bloodOxygen: 97, heartRate: null }
    ];

    const qualityReport = DataParser.generateDataQualityReport(sampleData);
    
    expect(qualityReport).toHaveProperty('totalRecords', 3);
    expect(qualityReport).toHaveProperty('completenessRate');
    expect(qualityReport).toHaveProperty('missingDataFields');
    expect(qualityReport.missingDataFields).toHaveProperty('bloodOxygen', 1);
    expect(qualityReport.missingDataFields).toHaveProperty('heartRate', 1);
  });
});