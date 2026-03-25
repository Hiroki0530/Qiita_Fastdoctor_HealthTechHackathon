// DataParser - スマートウォッチXMLデータ解析クラス
// T-007: スマートウォッチデータ読み込み機能

const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const xml2js = require('xml2js');
const EventEmitter = require('events');

const readFile = promisify(fs.readFile);

class DataParser {
  constructor() {
    this.parser = new xml2js.Parser({
      explicitArray: false,
      normalizeTags: true,
      mergeAttrs: true
    });
  }

  /**
   * XMLファイルからセンサーデータを解析
   * @param {string} filePath - XMLファイルのパス
   * @returns {Promise<Object>} - 解析されたセンサーデータ
   */
  static async parseXmlFile(filePath) {
    try {
      // ファイル存在チェック
      if (!fs.existsSync(filePath)) {
        throw new Error('ファイルが見つかりません');
      }

      const xmlContent = await readFile(filePath, 'utf8');
      const parser = new xml2js.Parser({
        explicitArray: false,
        normalizeTags: true
      });

      const result = await parser.parseStringPromise(xmlContent);
      
      // SensorDataノードを取得
      const sensorData = result.sensordata || result.SensorData;
      
      if (!sensorData) {
        throw new Error('XML解析エラー');
      }

      // データ変換とバリデーション
      const parsedData = DataParser._transformSensorData(sensorData);
      
      // データ妥当性チェック
      const validation = DataParser._validateSensorData(parsedData);
      
      return {
        ...parsedData,
        validationErrors: validation.errors,
        validationWarnings: validation.warnings
      };

    } catch (error) {
      if (error.message.includes('XML') || error.message.includes('Unexpected') || error.message.includes('Line:')) {
        throw new Error('XML解析エラー');
      }
      throw error;
    }
  }

  /**
   * 複数のセンサーデータエントリーを含むXMLファイルを解析
   * @param {string} filePath - XMLファイルのパス
   * @returns {Promise<Array>} - 解析されたセンサーデータの配列
   */
  static async parseXmlFileCollection(filePath) {
    try {
      if (!fs.existsSync(filePath)) {
        throw new Error('ファイルが見つかりません');
      }

      const xmlContent = await readFile(filePath, 'utf8');
      const parser = new xml2js.Parser({
        explicitArray: false,
        normalizeTags: true
      });

      const result = await parser.parseStringPromise(xmlContent);
      
      // SensorDataCollectionノードを取得
      const collection = result.sensordatacollection || result.SensorDataCollection;
      
      if (!collection || !collection.sensordata) {
        throw new Error('XML解析エラー');
      }

      // 単一要素を配列に変換
      const sensorDataArray = Array.isArray(collection.sensordata) 
        ? collection.sensordata 
        : [collection.sensordata];

      // 各データエントリーを変換
      return sensorDataArray.map(sensorData => {
        const parsedData = DataParser._transformSensorData(sensorData);
        const validation = DataParser._validateSensorData(parsedData);
        
        return {
          ...parsedData,
          validationErrors: validation.errors,
          validationWarnings: validation.warnings
        };
      });

    } catch (error) {
      if (error.message.includes('XML') || error.message.includes('Unexpected') || error.message.includes('Line:')) {
        throw new Error('XML解析エラー');
      }
      throw error;
    }
  }

  /**
   * センサーデータの変換処理
   * @private
   */
  static _transformSensorData(sensorData) {
    return {
      timestamp: sensorData.timestamp || null,
      bloodOxygen: sensorData.bloodoxygen ? parseFloat(sensorData.bloodoxygen) : null,
      heartRate: sensorData.heartrate ? parseFloat(sensorData.heartrate) : null,
      temperature: sensorData.temperature ? parseFloat(sensorData.temperature) : null,
      steps: sensorData.steps ? parseInt(sensorData.steps, 10) : null
    };
  }

  /**
   * センサーデータの妥当性チェック
   * @private
   */
  static _validateSensorData(data) {
    const errors = [];
    const warnings = [];

    // タイムスタンプ検証
    if (data.timestamp) {
      const timestampDate = new Date(data.timestamp);
      if (isNaN(timestampDate.getTime())) {
        errors.push('タイムスタンプ形式が不正です');
      }
    }

    // 血中酸素濃度検証
    if (data.bloodOxygen !== null) {
      if (data.bloodOxygen < 70 || data.bloodOxygen > 100) {
        errors.push('血中酸素濃度が正常範囲外です');
      }
    } else {
      warnings.push('血中酸素濃度データが欠損しています');
    }

    // 心拍数検証
    if (data.heartRate !== null) {
      if (data.heartRate < 30 || data.heartRate > 220) {
        errors.push('心拍数が正常範囲外です');
      }
    } else {
      warnings.push('心拍数データが欠損しています');
    }

    // 体温検証
    if (data.temperature !== null) {
      if (data.temperature < 35.0 || data.temperature > 42.0) {
        errors.push('体温が正常範囲外です');
      }
    }

    return { errors, warnings };
  }

  /**
   * 時系列データの集約処理
   * @param {Array} timeSeriesData - 時系列データ配列
   * @param {string} interval - 集約間隔 ('30min', '1h', etc.)
   * @returns {Object} - 集約されたデータ
   */
  static aggregateTimeSeriesData(timeSeriesData, interval) {
    const intervals = [];
    const intervalMinutes = DataParser._parseInterval(interval);
    
    // データを時刻でソート
    const sortedData = timeSeriesData.sort((a, b) => 
      new Date(a.timestamp) - new Date(b.timestamp)
    );

    let currentInterval = {
      startTime: null,
      endTime: null,
      dataPoints: [],
      averageBloodOxygen: 0,
      minBloodOxygen: Infinity,
      maxBloodOxygen: -Infinity
    };

    for (const dataPoint of sortedData) {
      const timestamp = new Date(dataPoint.timestamp);
      
      // 最初のデータポイントの場合、または指定間隔を超えた場合
      if (!currentInterval.startTime) {
        // 最初の間隔を開始
        currentInterval.startTime = timestamp;
        currentInterval.endTime = new Date(timestamp.getTime() + intervalMinutes * 60000);
      } else if (timestamp >= currentInterval.endTime) {
        // 現在の間隔を完了
        DataParser._finalizeInterval(currentInterval);
        intervals.push(currentInterval);
        
        // 新しい間隔を開始
        currentInterval = {
          startTime: timestamp,
          endTime: new Date(timestamp.getTime() + intervalMinutes * 60000),
          dataPoints: [],
          averageBloodOxygen: 0,
          minBloodOxygen: Infinity,
          maxBloodOxygen: -Infinity
        };
      }
      
      // データポイントを追加
      currentInterval.dataPoints.push(dataPoint);
      
      if (dataPoint.bloodOxygen !== null) {
        currentInterval.minBloodOxygen = Math.min(currentInterval.minBloodOxygen, dataPoint.bloodOxygen);
        currentInterval.maxBloodOxygen = Math.max(currentInterval.maxBloodOxygen, dataPoint.bloodOxygen);
      }
    }

    // 最後の間隔を完了
    if (currentInterval.dataPoints.length > 0) {
      DataParser._finalizeInterval(currentInterval);
      intervals.push(currentInterval);
    }

    return { intervals };
  }

  /**
   * 間隔の最終処理
   * @private
   */
  static _finalizeInterval(interval) {
    const validBloodOxygenData = interval.dataPoints
      .filter(dp => dp.bloodOxygen !== null)
      .map(dp => dp.bloodOxygen);
    
    if (validBloodOxygenData.length > 0) {
      interval.averageBloodOxygen = validBloodOxygenData.reduce((sum, val) => sum + val, 0) / validBloodOxygenData.length;
    } else {
      interval.averageBloodOxygen = null;
      interval.minBloodOxygen = null;
      interval.maxBloodOxygen = null;
    }
  }

  /**
   * 間隔文字列を分に変換
   * @private
   */
  static _parseInterval(interval) {
    const match = interval.match(/^(\d+)(min|h)$/);
    if (!match) return 30; // デフォルト30分
    
    const value = parseInt(match[1], 10);
    const unit = match[2];
    
    return unit === 'h' ? value * 60 : value;
  }

  /**
   * 異常値の検出と除外
   * @param {Array} data - データ配列
   * @param {string} field - 検査対象フィールド名
   * @returns {Object} - 正常データと異常値に分離した結果
   */
  static removeOutliers(data, field) {
    const values = data.filter(item => item[field] !== null && item[field] !== undefined)
                      .map(item => item[field]);
    
    if (values.length === 0) {
      return { validData: [], outliers: [] };
    }

    // 四分位数を計算
    const sortedValues = values.sort((a, b) => a - b);
    const q1Index = Math.floor(sortedValues.length * 0.25);
    const q3Index = Math.floor(sortedValues.length * 0.75);
    const q1 = sortedValues[q1Index];
    const q3 = sortedValues[q3Index];
    const iqr = q3 - q1;
    
    // 異常値の閾値
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;
    
    const validData = [];
    const outliers = [];
    
    data.forEach(item => {
      const value = item[field];
      if (value === null || value === undefined) {
        validData.push(item);
      } else if (value >= lowerBound && value <= upperBound) {
        validData.push(item);
      } else {
        outliers.push(item);
      }
    });
    
    return { validData, outliers };
  }

  /**
   * データ品質レポートの生成
   * @param {Array} data - データ配列
   * @returns {Object} - データ品質レポート
   */
  static generateDataQualityReport(data) {
    const totalRecords = data.length;
    const fields = ['timestamp', 'bloodOxygen', 'heartRate', 'temperature', 'steps'];
    const missingDataFields = {};
    
    // 各フィールドの欠損データを計数
    fields.forEach(field => {
      const missingCount = data.filter(item => 
        item[field] === null || item[field] === undefined
      ).length;
      missingDataFields[field] = missingCount;
    });
    
    // 完全性レートを計算
    const totalDataPoints = totalRecords * fields.length;
    const totalMissing = Object.values(missingDataFields).reduce((sum, count) => sum + count, 0);
    const completenessRate = ((totalDataPoints - totalMissing) / totalDataPoints) * 100;
    
    return {
      totalRecords,
      completenessRate: parseFloat(completenessRate.toFixed(2)),
      missingDataFields
    };
  }

  // 既存メソッドも維持（後方互換性のため）
  /**
   * XMLセンサーデータを解析してJSONオブジェクトに変換
   * @param {string} xmlFilePath - XMLファイルのパス
   * @returns {Promise<Object>} 解析されたデータ
   */
  static async parseXmlSensorData(xmlFilePath) {
    try {
      const xmlContent = fs.readFileSync(xmlFilePath, 'utf8');
      const parser = new xml2js.Parser();
      const parsedData = await parser.parseStringPromise(xmlContent);
      return parsedData;
    } catch (error) {
      throw new Error(`XMLデータの解析に失敗しました: ${error.message}`);
    }
  }

  /**
   * XMLファイルから最新の血中酸素濃度を取得
   * @param {string} xmlFilePath - XMLファイルのパス
   * @returns {number} 最新の血中酸素濃度
   */
  static getLatestOxygenLevel(xmlFilePath) {
    try {
      const xmlContent = fs.readFileSync(xmlFilePath, 'utf8');
      const parser = new xml2js.Parser({ explicitArray: false });
      
      // 同期的な解析（テスト用の簡易実装）
      let parsedData;
      parser.parseString(xmlContent, (err, result) => {
        if (err) throw err;
        parsedData = result;
      });

      const readings = parsedData.smartwatch_data.readings.reading;
      
      // 配列の場合は最後の要素、単一要素の場合はそのまま
      const latestReading = Array.isArray(readings) ? readings[readings.length - 1] : readings;
      
      return parseInt(latestReading.oxygen_saturation);
    } catch (error) {
      throw new Error(`最新酸素濃度の取得に失敗しました: ${error.message}`);
    }
  }

  /**
   * XMLファイルから全ての血中酸素濃度データを取得
   * @param {string} xmlFilePath - XMLファイルのパス
   * @returns {Array<Object>} 血中酸素濃度データの配列
   */
  static getAllOxygenReadings(xmlFilePath) {
    try {
      const xmlContent = fs.readFileSync(xmlFilePath, 'utf8');
      const parser = new xml2js.Parser({ explicitArray: false });
      
      let parsedData;
      parser.parseString(xmlContent, (err, result) => {
        if (err) throw err;
        parsedData = result;
      });

      const readings = parsedData.smartwatch_data.readings.reading;
      const readingsArray = Array.isArray(readings) ? readings : [readings];
      
      return readingsArray.map(reading => ({
        timestamp: reading.timestamp,
        oxygenLevel: parseInt(reading.oxygen_saturation),
        heartRate: parseInt(reading.heart_rate),
        status: reading.status
      }));
    } catch (error) {
      throw new Error(`酸素濃度データの取得に失敗しました: ${error.message}`);
    }
  }

  /**
   * デバイス情報を取得
   * @param {string} xmlFilePath - XMLファイルのパス
   * @returns {Object} デバイス情報
   */
  static getDeviceInfo(xmlFilePath) {
    try {
      const xmlContent = fs.readFileSync(xmlFilePath, 'utf8');
      const parser = new xml2js.Parser({ explicitArray: false });
      
      let parsedData;
      parser.parseString(xmlContent, (err, result) => {
        if (err) throw err;
        parsedData = result;
      });

      const deviceInfo = parsedData.smartwatch_data.device_info;
      
      return {
        model: deviceInfo.model,
        serial: deviceInfo.serial,
        firmware: deviceInfo.firmware
      };
    } catch (error) {
      throw new Error(`デバイス情報の取得に失敗しました: ${error.message}`);
    }
  }
}

/**
 * リアルタイムデータストリーム監視クラス
 */
class StreamWatcher extends EventEmitter {
  constructor() {
    super();
    this.watching = false;
    this.watcher = null;
  }

  /**
   * データストリームの監視を開始
   * @param {string} directoryPath - 監視対象ディレクトリ
   */
  startWatching(directoryPath) {
    if (this.watching) {
      return;
    }

    this.watching = true;
    
    // ディレクトリが存在しない場合は作成
    if (!fs.existsSync(directoryPath)) {
      fs.mkdirSync(directoryPath, { recursive: true });
    }

    // ファイルシステム監視
    this.watcher = fs.watch(directoryPath, (eventType, filename) => {
      if (eventType === 'rename' && filename && filename.endsWith('.xml')) {
        const filePath = path.join(directoryPath, filename);
        
        // ファイルが作成されたかチェック
        if (fs.existsSync(filePath)) {
          this.emit('newData', {
            filePath,
            filename,
            timestamp: new Date().toISOString()
          });
        }
      }
    });
  }

  /**
   * データストリームの監視を停止
   */
  stopWatching() {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }
    this.watching = false;
  }

  /**
   * 監視状態を確認
   * @returns {boolean} - 監視中かどうか
   */
  isWatching() {
    return this.watching;
  }
}

// StreamWatcherをDataParserの静的プロパティとして追加
DataParser.StreamWatcher = StreamWatcher;

module.exports = DataParser;