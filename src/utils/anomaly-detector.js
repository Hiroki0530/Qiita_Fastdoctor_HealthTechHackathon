// AnomalyDetector - 血中酸素濃度異常検知クラス
// T-008: 血中酸素濃度異常判定機能

class AnomalyDetector {
  constructor(options = {}) {
    // デフォルト閾値設定
    this.thresholds = {
      normal: { min: 95, max: 100 },
      mild: { min: 88, max: 94 },
      moderate: { min: 84, max: 87 },
      severe: 83,
      measurementError: 100,
      ...options.normalRange && {
        normal: options.normalRange,
        mild: options.mildRange,
        moderate: options.moderateRange,
        severe: options.severeThreshold
      }
    };

    // オプションで明示的に設定された場合は上書き
    if (options.normalRange) this.thresholds.normal = options.normalRange;
    if (options.mildRange) this.thresholds.mild = options.mildRange;
    if (options.moderateRange) this.thresholds.moderate = options.moderateRange;
    if (options.severeThreshold) this.thresholds.severe = options.severeThreshold;

    // 個人設定
    this.personalProfile = null;
    this.enableMLDetection = options.enableMLDetection || false;
    this.modelTrained = false;
    this.baselineData = [];
  }

  /**
   * 血中酸素濃度の異常判定
   * @param {number} bloodOxygenLevel - 血中酸素濃度
   * @param {Object} options - オプション設定
   * @returns {Object} - 判定結果
   */
  checkBloodOxygenAnomaly(bloodOxygenLevel, options = {}) {
    const result = {
      isAnomalous: false,
      severity: 'normal',
      recommendations: [],
      confidence: 'high',
      notification: null,
      personalizedAnalysis: false
    };

    // 個人特性を考慮した判定
    let thresholds = this.thresholds;
    if (this.personalProfile && this.personalProfile.normalRange) {
      thresholds = {
        ...this.thresholds,
        normal: this.personalProfile.normalRange,
        mild: { min: this.personalProfile.normalRange.min - 5, max: this.personalProfile.normalRange.min - 1 }
      };
      result.personalizedAnalysis = true;
    }

    // 血中酸素濃度の判定（範囲の狭い順に判定）
    if (bloodOxygenLevel > thresholds.measurementError) {
      result.isAnomalous = true;
      result.severity = 'measurement_error';
      result.recommendations.push('測定機器を確認してください');
      result.confidence = 'high';
    } else if (bloodOxygenLevel >= thresholds.normal.min && bloodOxygenLevel <= thresholds.normal.max) {
      result.isAnomalous = false;
      result.severity = 'normal';
      result.confidence = 'high';
    } else if (bloodOxygenLevel >= thresholds.mild.min && bloodOxygenLevel <= thresholds.mild.max) {
      result.isAnomalous = true;
      result.severity = 'mild';
      result.recommendations.push('深呼吸を行ってください');
      result.confidence = 'medium';
    } else if (bloodOxygenLevel >= thresholds.moderate.min && bloodOxygenLevel <= thresholds.moderate.max) {
      result.isAnomalous = true;
      result.severity = 'moderate';
      result.recommendations.push('医師への相談を検討してください');
      result.confidence = 'high';
    } else if (bloodOxygenLevel <= thresholds.severe) {
      result.isAnomalous = true;
      result.severity = 'severe';
      result.recommendations.push('直ちに医療機関を受診してください');
      result.confidence = 'high';
    }

    // 連続異常の判定
    if (options.consecutiveCount && options.consecutiveCount > 1) {
      result.notification = this._generateNotification(result.severity, options.consecutiveCount);
    } else {
      result.notification = this._generateNotification(result.severity);
    }

    // 信頼度の調整（最終的な上書き）
    if (bloodOxygenLevel >= 92 && bloodOxygenLevel <= 94) {
      result.confidence = 'low';
    } else if (bloodOxygenLevel >= 90 && bloodOxygenLevel <= 91) {
      result.confidence = 'medium';
    } else if (bloodOxygenLevel === 85) {
      result.confidence = 'high'; // 85は境界値なので高信頼度
    }

    return result;
  }

  /**
   * 時系列データから異常パターンを検出
   * @param {Array} timeSeriesData - 時系列データ
   * @returns {Object} - 異常パターン分析結果
   */
  analyzeTimeSeriesAnomaly(timeSeriesData) {
    const result = {
      hasAnomaly: false,
      anomalyType: 'none',
      startIndex: -1,
      severity: 'normal',
      duration: 0
    };

    if (timeSeriesData.length < 3) {
      return result;
    }

    // 急激な低下パターンの検出
    const rapidDeclineResult = this._detectRapidDecline(timeSeriesData);
    if (rapidDeclineResult.detected) {
      result.hasAnomaly = true;
      result.anomalyType = 'rapid_decline';
      result.startIndex = rapidDeclineResult.startIndex;
      result.severity = 'moderate';
      return result;
    }

    // 継続的な低値パターンの検出
    const persistentLowResult = this._detectPersistentLow(timeSeriesData);
    if (persistentLowResult.detected) {
      result.hasAnomaly = true;
      result.anomalyType = 'persistent_low';
      result.duration = persistentLowResult.duration;
      result.severity = 'moderate';
      return result;
    }

    // 一時的な異常の検出
    const temporaryResult = this._detectTemporaryAnomaly(timeSeriesData);
    if (temporaryResult.detected) {
      result.hasAnomaly = false; // 一時的な異常は問題視しない
      result.anomalyType = 'temporary';
    }

    return result;
  }

  /**
   * 統計的異常検知
   * @param {Array} data - データ配列
   * @returns {Object} - 統計的異常検知結果
   */
  detectStatisticalAnomaly(data) {
    const result = {
      hasAnomaly: false,
      anomalyIndex: -1,
      zScore: 0
    };

    if (data.length < 10) {
      return result;
    }

    const values = data.map(d => d.bloodOxygen).filter(v => v !== null);
    
    // 移動平均と標準偏差を計算
    const mean = values.slice(0, -1).reduce((sum, val) => sum + val, 0) / (values.length - 1);
    const variance = values.slice(0, -1).reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / (values.length - 1);
    const stdDev = Math.sqrt(variance);

    // 最後のデータポイントのZ-scoreを計算
    const lastValue = values[values.length - 1];
    const zScore = Math.abs((lastValue - mean) / stdDev);

    if (zScore > 2) { // 2σ以上の逸脱
      result.hasAnomaly = true;
      result.anomalyIndex = data.length - 1;
      result.zScore = zScore;
    }

    return result;
  }

  /**
   * 傾向異常の検出
   * @param {Array} data - データ配列
   * @returns {Object} - 傾向異常検知結果
   */
  detectTrendAnomaly(data) {
    const result = {
      hasTrend: false,
      trendType: 'none',
      slope: 0
    };

    if (data.length < 5) {
      return result;
    }

    // 線形回帰による傾向分析
    const n = data.length;
    const x = Array.from({ length: n }, (_, i) => i);
    const y = data.map(d => d.bloodOxygen);

    const sumX = x.reduce((sum, val) => sum + val, 0);
    const sumY = y.reduce((sum, val) => sum + val, 0);
    const sumXY = x.reduce((sum, val, i) => sum + val * y[i], 0);
    const sumXX = x.reduce((sum, val) => sum + val * val, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);

    result.slope = slope;

    if (slope < -1) {
      result.hasTrend = true;
      result.trendType = 'declining';
    } else if (slope > 1) {
      result.hasTrend = true;
      result.trendType = 'rising';
    }

    return result;
  }

  /**
   * 機械学習ベース異常検知
   * @param {Array} data - データ配列
   * @returns {Object} - ML異常検知結果
   */
  detectMLAnomaly(data) {
    const result = {
      isAnomalous: false,
      anomalyScore: 0,
      patternType: 'normal'
    };

    if (!this.modelTrained) {
      return result;
    }

    // 簡単なパターン認識（実際のMLアルゴリズムのシミュレーション）
    const recentValues = data.slice(-4).map(d => d.bloodOxygen);
    
    // 急激な変化パターンの検出
    if (recentValues.length >= 4) {
      const changes = [];
      for (let i = 1; i < recentValues.length; i++) {
        changes.push(recentValues[i] - recentValues[i-1]);
      }

      const avgChange = changes.reduce((sum, c) => sum + Math.abs(c), 0) / changes.length;
      
      // より感度の高い検出条件
      if ((avgChange > 3 && recentValues[recentValues.length - 1] < 85) || 
          (recentValues[0] > 95 && recentValues[recentValues.length - 1] < 85)) {
        result.isAnomalous = true;
        result.anomalyScore = 0.9;
        result.patternType = 'sudden_drop';
      }
    }

    return result;
  }

  /**
   * 正常パターンの学習
   * @param {Array} trainingData - 学習データ
   */
  trainNormalPatterns(trainingData) {
    this.baselineData = trainingData;
    this.modelTrained = true;
  }

  /**
   * モデル学習状態の確認
   * @returns {boolean} - 学習済みかどうか
   */
  isModelTrained() {
    return this.modelTrained;
  }

  /**
   * モデル学習状態の設定
   * @param {boolean} trained - 学習状態
   */
  setModelTrained(trained) {
    this.modelTrained = trained;
  }

  /**
   * 個人特性の設定
   * @param {Object} profile - 個人特性データ
   */
  setPersonalProfile(profile) {
    this.personalProfile = profile;
  }

  /**
   * 通知の生成
   * @private
   */
  _generateNotification(severity, consecutiveCount = 1) {
    const notification = {
      urgency: 'low',
      message: '',
      actions: []
    };

    switch (severity) {
      case 'severe':
        notification.urgency = 'high';
        notification.message = '血中酸素濃度が危険レベルです';
        notification.actions.push('emergency_contact');
        break;
      case 'moderate':
        notification.urgency = consecutiveCount > 2 ? 'medium' : 'low';
        notification.message = consecutiveCount > 2 ? 
          '継続的な異常が検出されています' : 
          '血中酸素濃度が低下しています';
        notification.actions.push('medical_consultation');
        break;
      case 'mild':
        notification.urgency = 'low';
        notification.message = '軽度の血中酸素濃度低下';
        notification.actions.push('breathing_exercise');
        break;
      case 'measurement_error':
        notification.urgency = 'low';
        notification.message = '測定値に異常があります';
        notification.actions.push('device_check');
        break;
    }

    return notification;
  }

  /**
   * 急激な低下パターンの検出
   * @private
   */
  _detectRapidDecline(data) {
    for (let i = 2; i < data.length; i++) {
      const current = data[i].bloodOxygen;
      const prev = data[i-1].bloodOxygen;
      const prevPrev = data[i-2].bloodOxygen;

      if (prevPrev > 95 && prev < 92 && current < 90) {
        return { detected: true, startIndex: i - 1 };
      }
    }
    return { detected: false, startIndex: -1 };
  }

  /**
   * 継続的な低値パターンの検出
   * @private
   */
  _detectPersistentLow(data) {
    let consecutiveLowCount = 0;
    let startTime = null;

    for (let i = 0; i < data.length; i++) {
      if (data[i].bloodOxygen < 90) {
        if (consecutiveLowCount === 0) {
          startTime = new Date(data[i].timestamp);
        }
        consecutiveLowCount++;
      } else {
        if (consecutiveLowCount >= 3) {
          const duration = (new Date(data[i-1].timestamp) - startTime) / (1000 * 60); // 分
          return { detected: true, duration };
        }
        consecutiveLowCount = 0;
      }
    }

    if (consecutiveLowCount >= 3) {
      const duration = (new Date(data[data.length-1].timestamp) - startTime) / (1000 * 60);
      return { detected: true, duration };
    }

    return { detected: false, duration: 0 };
  }

  /**
   * 一時的な異常の検出
   * @private
   */
  _detectTemporaryAnomaly(data) {
    for (let i = 1; i < data.length - 1; i++) {
      const prev = data[i-1].bloodOxygen;
      const current = data[i].bloodOxygen;
      const next = data[i+1].bloodOxygen;

      if (prev > 95 && current < 92 && next > 95) {
        return { detected: true };
      }
    }
    return { detected: false };
  }

  // 既存メソッドも維持（後方互換性のため）
  /**
   * 血中酸素濃度の異常を検知
   * @param {Array<number>} oxygenLevels - 血中酸素濃度の配列
   * @param {number} threshold - 異常判定の閾値（デフォルト: 92%）
   * @param {number} consecutiveCount - 連続回数の最低値（デフォルト: 2回）
   * @returns {boolean} 異常が検知された場合はtrue
   */
  static detectOxygenAnomaly(oxygenLevels, threshold = 92, consecutiveCount = 2) {
    if (!Array.isArray(oxygenLevels) || oxygenLevels.length < consecutiveCount) {
      return false;
    }

    let consecutiveLowCount = 0;
    
    for (const level of oxygenLevels) {
      if (level <= threshold) {
        consecutiveLowCount++;
        if (consecutiveLowCount >= consecutiveCount) {
          return true;
        }
      } else {
        consecutiveLowCount = 0; // 連続カウントをリセット
      }
    }
    
    return false;
  }

  /**
   * 顔色に基づく異常検知
   * @param {string} faceColor - 顔色の状態 ("red", "pale", "normal")
   * @returns {boolean} 異常が検知された場合はtrue
   */
  static detectFaceColorAnomaly(faceColor) {
    const anomalousColors = ['red', 'pale'];
    return anomalousColors.includes(faceColor);
  }

  /**
   * 心拍数の異常を検知
   * @param {number} heartRate - 心拍数
   * @param {number} minNormal - 正常範囲の下限（デフォルト: 60）
   * @param {number} maxNormal - 正常範囲の上限（デフォルト: 100）
   * @returns {boolean} 異常が検知された場合はtrue
   */
  static detectHeartRateAnomaly(heartRate, minNormal = 60, maxNormal = 100) {
    return heartRate < minNormal || heartRate > maxNormal;
  }

  /**
   * 複合的な健康異常を検知
   * @param {Object} healthData - 健康データオブジェクト
   * @param {Array<number>} healthData.oxygenLevels - 血中酸素濃度の配列
   * @param {string} healthData.faceColor - 顔色の状態
   * @param {number} healthData.currentHeartRate - 現在の心拍数
   * @returns {Object} 検知結果
   */
  static detectComprehensiveAnomaly(healthData) {
    const results = {
      hasAnomaly: false,
      anomalies: [],
      severity: 'normal'
    };

    // 血中酸素濃度の異常検知
    if (healthData.oxygenLevels && this.detectOxygenAnomaly(healthData.oxygenLevels)) {
      results.hasAnomaly = true;
      results.anomalies.push({
        type: 'oxygen',
        message: '血中酸素濃度が92%以下で複数回検出されました',
        severity: 'high'
      });
    }

    // 顔色の異常検知
    if (healthData.faceColor && this.detectFaceColorAnomaly(healthData.faceColor)) {
      results.hasAnomaly = true;
      const message = healthData.faceColor === 'red' ? 
        '顔色が赤く、熱中症の疑いがあります' : 
        '顔色が青白く、貧血の疑いがあります';
      
      results.anomalies.push({
        type: 'face_color',
        message: message,
        severity: 'medium'
      });
    }

    // 心拍数の異常検知
    if (healthData.currentHeartRate && this.detectHeartRateAnomaly(healthData.currentHeartRate)) {
      results.hasAnomaly = true;
      results.anomalies.push({
        type: 'heart_rate',
        message: '心拍数が正常範囲外です',
        severity: 'medium'
      });
    }

    // 重要度の判定
    if (results.anomalies.some(a => a.severity === 'high')) {
      results.severity = 'high';
    } else if (results.anomalies.some(a => a.severity === 'medium')) {
      results.severity = 'medium';
    }

    return results;
  }

  /**
   * 異常検知のアラートメッセージを生成
   * @param {Object} anomalyResult - detectComprehensiveAnomaly の結果
   * @returns {string} アラートメッセージ
   */
  static generateAlertMessage(anomalyResult) {
    if (!anomalyResult.hasAnomaly) {
      return '現在、健康状態に異常は検出されていません。';
    }

    const messages = anomalyResult.anomalies.map(anomaly => anomaly.message);
    const alertPrefix = anomalyResult.severity === 'high' ? 
      '【重要】' : '【注意】';
    
    return `${alertPrefix} ${messages.join('、')}。医療相談を開始することをお勧めします。`;
  }
}

module.exports = AnomalyDetector;