// FaceColorManager - 顔色設定変数システム管理クラス
// T-009: 顔色設定変数システム

const fs = require('fs');
const path = require('path');

class FaceColorManager {
  constructor() {
    this.dataDir = path.join(__dirname, '../../data');
    this.faceColorFile = path.join(this.dataDir, 'face-color.json');
    this.ensureDataDirectory();
  }

  /**
   * データディレクトリの存在確認・作成
   */
  ensureDataDirectory() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  /**
   * 顔色データの保存
   * @param {Object} faceColorData - 顔色データ
   * @returns {Object} - 保存されたデータ
   */
  static async saveFaceColor(faceColorData) {
    const manager = new FaceColorManager();
    
    // 既存データの読み込み
    let allData = [];
    if (fs.existsSync(manager.faceColorFile)) {
      const fileContent = fs.readFileSync(manager.faceColorFile, 'utf8');
      try {
        allData = JSON.parse(fileContent);
      } catch (error) {
        console.warn('顔色データファイルの読み込みに失敗、新規作成します');
        allData = [];
      }
    }

    // 新しいデータを追加
    const newEntry = {
      id: Date.now().toString(),
      ...faceColorData,
      createdAt: new Date().toISOString()
    };

    allData.push(newEntry);

    // ファイルに保存
    fs.writeFileSync(manager.faceColorFile, JSON.stringify(allData, null, 2));

    return newEntry;
  }

  /**
   * 現在の顔色状態の取得
   * @returns {Object|null} - 最新の顔色データ
   */
  static async getCurrentFaceColor() {
    const manager = new FaceColorManager();
    
    if (!fs.existsSync(manager.faceColorFile)) {
      return null;
    }

    try {
      const fileContent = fs.readFileSync(manager.faceColorFile, 'utf8');
      const allData = JSON.parse(fileContent);
      
      if (allData.length === 0) {
        return null;
      }

      // 最新のエントリーを返す（タイムスタンプ順でソート）
      const sortedData = allData.sort((a, b) => 
        new Date(b.timestamp || b.createdAt) - new Date(a.timestamp || a.createdAt)
      );

      return sortedData[0];

    } catch (error) {
      console.error('現在の顔色取得エラー:', error);
      return null;
    }
  }

  /**
   * 顔色履歴の取得
   * @param {Object} options - オプション
   * @returns {Array} - 顔色履歴
   */
  static async getFaceColorHistory(options = {}) {
    const manager = new FaceColorManager();
    const { limit = 50, offset = 0 } = options;
    
    if (!fs.existsSync(manager.faceColorFile)) {
      return [];
    }

    try {
      const fileContent = fs.readFileSync(manager.faceColorFile, 'utf8');
      const allData = JSON.parse(fileContent);
      
      // タイムスタンプ順でソート（新しい順）
      const sortedData = allData.sort((a, b) => 
        new Date(b.timestamp || b.createdAt) - new Date(a.timestamp || a.createdAt)
      );

      // ページネーション
      return sortedData.slice(offset, offset + limit);

    } catch (error) {
      console.error('顔色履歴取得エラー:', error);
      return [];
    }
  }

  /**
   * 顔色に基づく分析
   * @param {Object} faceColorData - 顔色データ
   * @returns {Object} - 分析結果
   */
  static analyzeFaceColor(faceColorData) {
    const analysis = {
      riskLevel: 'low',
      recommendations: [],
      analysis: ''
    };

    switch (faceColorData.status) {
      case 'normal':
        analysis.riskLevel = 'low';
        analysis.recommendations = ['現在の健康状態を維持してください'];
        analysis.analysis = '顔色は正常です。健康な状態を示しています。';
        break;

      case 'red':
        analysis.riskLevel = 'medium';
        analysis.recommendations = [
          '体温を確認してください',
          '水分補給を行ってください',
          '涼しい場所で休息してください'
        ];
        analysis.analysis = '顔が赤いです。体温上昇や血圧の変化の可能性があります。';
        break;

      case 'pale':
        analysis.riskLevel = 'high';
        analysis.recommendations = [
          '血圧を確認してください',
          '医師への相談を検討してください',
          '安静にしてください'
        ];
        analysis.analysis = '顔色が青白いです。貧血や血圧低下の可能性があります。';
        break;

      default:
        analysis.riskLevel = 'unknown';
        analysis.recommendations = ['顔色の状態を再確認してください'];
        analysis.analysis = '不明な顔色状態です。';
    }

    return analysis;
  }

  /**
   * 顔色変化パターンの分析
   * @param {Array} history - 顔色履歴
   * @returns {Object} - パターン分析結果
   */
  static analyzePattern(history) {
    const result = {
      pattern: 'stable',
      trend: 'stable',
      changeCount: 0,
      analysis: ''
    };

    if (history.length < 3) {
      result.analysis = 'データが不足しているため、パターン分析できません。';
      return result;
    }

    // 履歴を時系列順にソート（古い順）
    const sortedHistory = [...history].sort((a, b) => 
      new Date(a.timestamp || a.createdAt) - new Date(b.timestamp || b.createdAt)
    );

    // 変化の回数をカウント
    let changeCount = 0;
    for (let i = 1; i < sortedHistory.length; i++) {
      if (sortedHistory[i].status !== sortedHistory[i-1].status) {
        changeCount++;
      }
    }

    result.changeCount = changeCount;

    // パターンの判定
    
    // 全て同じ状態かチェック（変化回数が0の場合、または全てのステータスが同一）
    const allSame = sortedHistory.every(entry => entry.status === sortedHistory[0].status);
    
    if (changeCount === 0 || allSame) {
      result.pattern = 'stable';
      result.trend = 'stable';
      result.analysis = '顔色が安定しています。';
    } else {
      // 急激な変化の検出（normal -> abnormal の急激な変化）
      let hasRapidChange = false;
      if (sortedHistory.length >= 3) {
        for (let i = 2; i < sortedHistory.length; i++) {
          const current = sortedHistory[i];
          const previous = sortedHistory[i-2];
          
          if (previous.status === 'normal' && (current.status === 'red' || current.status === 'pale')) {
            // 時間差をチェック（3分以内なら急激な変化）
            const timeDiff = new Date(current.timestamp || current.createdAt) - 
                           new Date(previous.timestamp || previous.createdAt);
            if (timeDiff <= 180000) { // 3分以内
              hasRapidChange = true;
              break;
            }
          }
        }
      }
      
      if (hasRapidChange) {
        result.pattern = 'rapid_change';
        result.trend = 'deteriorating';
        result.analysis = '最近、顔色に急激な変化が見られます。';
      } else if (changeCount >= sortedHistory.length * 0.6) {
        result.pattern = 'fluctuating';
        result.trend = 'unstable';
        result.analysis = '顔色が頻繁に変化しています。';
      } else {
        // 改善傾向の検出
        const latest = sortedHistory[sortedHistory.length - 1];
        const earliest = sortedHistory[0];
        
        if ((earliest.status === 'red' || earliest.status === 'pale') && latest.status === 'normal') {
          result.pattern = 'improvement';
          result.trend = 'improving';
          result.analysis = '顔色が改善傾向にあります。';
        } else {
          result.pattern = 'stable';
          result.trend = 'stable';
          result.analysis = '顔色が安定しています。';
        }
      }
    }

    return result;
  }

  /**
   * アラートの生成
   * @param {Object} currentFaceColor - 現在の顔色
   * @param {Object} patientData - 患者データ
   * @returns {Object} - アラート情報
   */
  static async generateAlert(currentFaceColor, patientData) {
    const alert = {
      hasAlert: false,
      alertLevel: 'none',
      reasons: [],
      recommendations: []
    };

    if (!currentFaceColor) {
      return alert;
    }

    // 基本的なアラート判定
    switch (currentFaceColor.status) {
      case 'normal':
        alert.hasAlert = false;
        alert.alertLevel = 'none';
        break;

      case 'red':
        alert.hasAlert = true;
        alert.alertLevel = 'medium';
        alert.reasons.push('顔色が赤い状態です');
        alert.recommendations.push('体温と血圧を確認してください');
        break;

      case 'pale':
        alert.hasAlert = true;
        alert.alertLevel = 'high';
        alert.reasons.push('顔色が青白い状態です');
        alert.recommendations.push('直ちに血圧を確認し、医師への相談を検討してください');
        break;
    }

    // 患者の既往歴を考慮したアラート調整
    if (patientData && patientData.medicalHistory) {
      const medicalHistory = patientData.medicalHistory.toLowerCase();
      
      if (medicalHistory.includes('高血圧') && currentFaceColor.status === 'red') {
        alert.alertLevel = 'high';
        alert.reasons.push('既往歴（高血圧）との関連性');
        alert.recommendations.push('高血圧の既往歴があるため、特に注意が必要です');
      }
      
      if (medicalHistory.includes('貧血') && currentFaceColor.status === 'pale') {
        alert.alertLevel = 'high';
        alert.reasons.push('既往歴（貧血）との関連性');
        alert.recommendations.push('貧血の既往歴があるため、特に注意が必要です');
      }
    }

    return alert;
  }

  /**
   * 統計情報の取得
   * @param {Object} options - オプション
   * @returns {Object} - 統計情報
   */
  static async getStatistics(options = {}) {
    const manager = new FaceColorManager();
    
    if (!fs.existsSync(manager.faceColorFile)) {
      return {
        totalRecords: 0,
        colorDistribution: {},
        period: options.from && options.to ? {
          from: options.from.toISOString(),
          to: options.to.toISOString()
        } : null
      };
    }

    try {
      const fileContent = fs.readFileSync(manager.faceColorFile, 'utf8');
      let allData = JSON.parse(fileContent);
      
      // 期間フィルタリング
      if (options.from || options.to) {
        allData = allData.filter(entry => {
          const entryDate = new Date(entry.timestamp || entry.createdAt);
          if (options.from && entryDate < options.from) return false;
          if (options.to && entryDate > options.to) return false;
          return true;
        });
      }

      // 色の分布を計算
      const colorDistribution = {};
      allData.forEach(entry => {
        const status = entry.status;
        colorDistribution[status] = (colorDistribution[status] || 0) + 1;
      });

      const statistics = {
        totalRecords: allData.length,
        colorDistribution,
        period: options.from && options.to ? {
          from: options.from.toISOString(),
          to: options.to.toISOString()
        } : null
      };

      return statistics;

    } catch (error) {
      console.error('統計情報取得エラー:', error);
      return {
        totalRecords: 0,
        colorDistribution: {},
        period: null
      };
    }
  }
}

module.exports = FaceColorManager;