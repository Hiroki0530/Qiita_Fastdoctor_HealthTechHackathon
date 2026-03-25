// T-008-TEST: 血中酸素濃度異常判定テスト設計
// TDD Phase: RED - 血中酸素濃度異常検知の失敗するテストを作成

const { AnomalyDetector } = require('../src/utils');
const fs = require('fs');
const path = require('path');

describe('血中酸素濃度異常判定機能テスト', () => {
  let detector;

  beforeEach(() => {
    detector = new AnomalyDetector();
  });

  test('正常範囲の血中酸素濃度は異常判定されない', () => {
    const normalReadings = [98, 97, 99, 95, 96];
    
    normalReadings.forEach(reading => {
      const result = detector.checkBloodOxygenAnomaly(reading);
      expect(result.isAnomalous).toBe(false);
      expect(result.severity).toBe('normal');
    });
  });

  test('軽度異常の血中酸素濃度が正しく判定される', () => {
    const mildAnomalies = [89, 88, 90];
    
    mildAnomalies.forEach(reading => {
      const result = detector.checkBloodOxygenAnomaly(reading);
      expect(result.isAnomalous).toBe(true);
      expect(result.severity).toBe('mild');
      expect(result.recommendations).toContain('深呼吸を行ってください');
    });
  });

  test('中等度異常の血中酸素濃度が正しく判定される', () => {
    const moderateAnomalies = [85, 84, 86];
    
    moderateAnomalies.forEach(reading => {
      const result = detector.checkBloodOxygenAnomaly(reading);
      expect(result.isAnomalous).toBe(true);
      expect(result.severity).toBe('moderate');
      expect(result.recommendations).toContain('医師への相談を検討してください');
    });
  });

  test('重度異常の血中酸素濃度が正しく判定される', () => {
    const severeAnomalies = [80, 79, 75];
    
    severeAnomalies.forEach(reading => {
      const result = detector.checkBloodOxygenAnomaly(reading);
      expect(result.isAnomalous).toBe(true);
      expect(result.severity).toBe('severe');
      expect(result.recommendations).toContain('直ちに医療機関を受診してください');
    });
  });

  test('異常に高い血中酸素濃度も異常判定される', () => {
    const highAnomalies = [101, 105, 110];
    
    highAnomalies.forEach(reading => {
      const result = detector.checkBloodOxygenAnomaly(reading);
      expect(result.isAnomalous).toBe(true);
      expect(result.severity).toBe('measurement_error');
      expect(result.recommendations).toContain('測定機器を確認してください');
    });
  });

  test('時系列データから異常パターンを検出できる', () => {
    const timeSeriesData = [
      { timestamp: '2025-08-02T14:00:00Z', bloodOxygen: 98 },
      { timestamp: '2025-08-02T14:05:00Z', bloodOxygen: 97 },
      { timestamp: '2025-08-02T14:10:00Z', bloodOxygen: 89 }, // 急激な低下
      { timestamp: '2025-08-02T14:15:00Z', bloodOxygen: 87 }, // 継続的な低下
      { timestamp: '2025-08-02T14:20:00Z', bloodOxygen: 85 }  // さらなる低下
    ];

    const result = detector.analyzeTimeSeriesAnomaly(timeSeriesData);
    
    expect(result.hasAnomaly).toBe(true);
    expect(result.anomalyType).toBe('rapid_decline');
    expect(result.startIndex).toBe(2);
    expect(result.severity).toBe('moderate');
  });

  test('継続的な低値の検出', () => {
    const persistentLowData = [
      { timestamp: '2025-08-02T14:00:00Z', bloodOxygen: 88 },
      { timestamp: '2025-08-02T14:05:00Z', bloodOxygen: 89 },
      { timestamp: '2025-08-02T14:10:00Z', bloodOxygen: 87 },
      { timestamp: '2025-08-02T14:15:00Z', bloodOxygen: 88 },
      { timestamp: '2025-08-02T14:20:00Z', bloodOxygen: 89 }
    ];

    const result = detector.analyzeTimeSeriesAnomaly(persistentLowData);
    
    expect(result.hasAnomaly).toBe(true);
    expect(result.anomalyType).toBe('persistent_low');
    expect(result.duration).toBeGreaterThan(10); // 10分以上継続
  });

  test('一時的な異常は問題視されない', () => {
    const temporaryAnomalyData = [
      { timestamp: '2025-08-02T14:00:00Z', bloodOxygen: 98 },
      { timestamp: '2025-08-02T14:05:00Z', bloodOxygen: 97 },
      { timestamp: '2025-08-02T14:10:00Z', bloodOxygen: 89 }, // 一時的な低下
      { timestamp: '2025-08-02T14:15:00Z', bloodOxygen: 96 }, // 回復
      { timestamp: '2025-08-02T14:20:00Z', bloodOxygen: 98 }  // 正常に戻る
    ];

    const result = detector.analyzeTimeSeriesAnomaly(temporaryAnomalyData);
    
    expect(result.hasAnomaly).toBe(false);
    expect(result.anomalyType).toBe('temporary');
  });
});

describe('異常検知アルゴリズムテスト', () => {
  let detector;

  beforeEach(() => {
    detector = new AnomalyDetector({
      normalRange: { min: 95, max: 100 },
      mildRange: { min: 88, max: 94 },
      moderateRange: { min: 85, max: 87 },
      severeThreshold: 84
    });
  });

  test('カスタム閾値での異常判定', () => {
    const testValues = [
      { value: 97, expected: 'normal' },
      { value: 92, expected: 'mild' },
      { value: 86, expected: 'moderate' },
      { value: 82, expected: 'severe' }
    ];

    testValues.forEach(({ value, expected }) => {
      const result = detector.checkBloodOxygenAnomaly(value);
      expect(result.severity).toBe(expected);
    });
  });

  test('統計的異常検知（移動平均からの逸脱）', () => {
    const baselineData = new Array(20).fill(null).map((_, i) => ({
      timestamp: new Date(Date.now() - (20 - i) * 60000).toISOString(),
      bloodOxygen: 97 + Math.sin(i * 0.1) * 2 // 正常な変動
    }));

    // 突然の異常値
    const anomalyData = {
      timestamp: new Date().toISOString(),
      bloodOxygen: 85
    };

    const result = detector.detectStatisticalAnomaly([...baselineData, anomalyData]);
    
    expect(result.hasAnomaly).toBe(true);
    expect(result.anomalyIndex).toBe(20);
    expect(result.zScore).toBeGreaterThan(2); // 2σ以上の逸脱
  });

  test('傾向異常の検出（継続的な低下）', () => {
    const decliningData = new Array(10).fill(null).map((_, i) => ({
      timestamp: new Date(Date.now() - (10 - i) * 60000).toISOString(),
      bloodOxygen: 98 - i * 1.5 // 段階的な低下
    }));

    const result = detector.detectTrendAnomaly(decliningData);
    
    expect(result.hasTrend).toBe(true);
    expect(result.trendType).toBe('declining');
    expect(result.slope).toBeLessThan(-1); // 負の傾き
  });

  test('異常検知の信頼度計算', () => {
    const testCases = [
      { reading: 85, expectedConfidence: 'high' },
      { reading: 90, expectedConfidence: 'medium' },
      { reading: 94, expectedConfidence: 'low' }
    ];

    testCases.forEach(({ reading, expectedConfidence }) => {
      const result = detector.checkBloodOxygenAnomaly(reading);
      expect(result.confidence).toBe(expectedConfidence);
    });
  });
});

describe('異常通知システムテスト', () => {
  let detector;

  beforeEach(() => {
    detector = new AnomalyDetector();
  });

  test('異常検知時の通知生成', () => {
    const severeReading = 80;
    const result = detector.checkBloodOxygenAnomaly(severeReading);
    
    expect(result.notification).toBeDefined();
    expect(result.notification.urgency).toBe('high');
    expect(result.notification.message).toContain('血中酸素濃度が危険レベル');
    expect(result.notification.actions).toContain('emergency_contact');
  });

  test('軽度異常での適切な通知レベル', () => {
    const mildReading = 90;
    const result = detector.checkBloodOxygenAnomaly(mildReading);
    
    expect(result.notification).toBeDefined();
    expect(result.notification.urgency).toBe('low');
    expect(result.notification.actions).not.toContain('emergency_contact');
  });

  test('連続異常での通知エスカレーション', () => {
    const consecutiveAnomalies = [88, 87, 86, 85];
    let lastResult;

    consecutiveAnomalies.forEach((reading, index) => {
      lastResult = detector.checkBloodOxygenAnomaly(reading, { 
        consecutiveCount: index + 1 
      });
    });
    
    expect(lastResult.notification.urgency).toBe('medium');
    expect(lastResult.notification.message).toContain('継続的な異常');
  });
});

describe('機械学習ベース異常検知テスト', () => {
  let detector;

  beforeEach(() => {
    detector = new AnomalyDetector({ enableMLDetection: true });
  });

  test('パターン学習機能', () => {
    // 正常パターンの学習データ
    const trainingData = [];
    for (let i = 0; i < 100; i++) {
      trainingData.push({
        timestamp: new Date(Date.now() - i * 60000).toISOString(),
        bloodOxygen: 97 + Math.sin(i * 0.1) * 2 + Math.random() * 1
      });
    }

    detector.trainNormalPatterns(trainingData);
    expect(detector.isModelTrained()).toBe(true);
  });

  test('学習済みモデルでの異常検知', () => {
    // モデルが学習済みと仮定
    detector.setModelTrained(true);
    
    const anomalousPattern = [
      { bloodOxygen: 97 },
      { bloodOxygen: 85 }, // 突然の低下
      { bloodOxygen: 84 },
      { bloodOxygen: 83 }
    ];

    const result = detector.detectMLAnomaly(anomalousPattern);
    
    expect(result.isAnomalous).toBe(true);
    expect(result.anomalyScore).toBeGreaterThan(0.8);
    expect(result.patternType).toBe('sudden_drop');
  });

  test('個人特性の学習', () => {
    const personalData = {
      age: 65,
      conditions: ['高血圧', '糖尿病'],
      normalRange: { min: 93, max: 98 } // 個人の正常範囲
    };

    detector.setPersonalProfile(personalData);
    
    const reading = 94; // 一般的には軽度異常だが、この人には正常
    const result = detector.checkBloodOxygenAnomaly(reading);
    
    expect(result.severity).toBe('normal');
    expect(result.personalizedAnalysis).toBe(true);
  });
});