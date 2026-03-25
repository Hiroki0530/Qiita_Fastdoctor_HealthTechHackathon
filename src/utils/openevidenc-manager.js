// OpenEvidence MDファイル参照システム管理クラス
// T-010: OpenEvidence MDファイル参照システム

const fs = require('fs');
const path = require('path');

class OpenEvidencManager {
  constructor() {
    this.dataDir = path.join(__dirname, '../../data');
    this.evidenceFile = path.join(this.dataDir, 'openevidenc.md');
    this.cache = null;
    this.lastModified = null;
  }

  /**
   * MDファイルの存在確認・作成
   */
  ensureDataDirectory() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  /**
   * MDファイルの読み込みとパース
   * @returns {Object} - パースされたエビデンスデータ
   */
  static async loadEvidence() {
    const manager = new OpenEvidencManager();
    
    if (!fs.existsSync(manager.evidenceFile)) {
      throw new Error('OpenEvidence MDファイルが見つかりません');
    }

    try {
      const stats = fs.statSync(manager.evidenceFile);
      
      // キャッシュが有効かチェック
      if (manager.cache && manager.lastModified && 
          stats.mtime.getTime() === manager.lastModified) {
        return manager.cache;
      }

      const content = fs.readFileSync(manager.evidenceFile, 'utf8');
      const parsedData = manager.parseMarkdownContent(content);
      
      // キャッシュを更新
      manager.cache = parsedData;
      manager.lastModified = stats.mtime.getTime();
      
      return parsedData;

    } catch (error) {
      console.error('MDファイル読み込みエラー:', error);
      throw new Error('MDファイルの読み込みに失敗しました');
    }
  }

  /**
   * Markdownコンテンツのパース
   * @param {string} content - Markdownコンテンツ
   * @returns {Object} - パースされたデータ
   */
  parseMarkdownContent(content) {
    const evidence = [];
    const lines = content.split('\n');
    let currentEntry = null;
    let currentField = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // エビデンスエントリの開始
      if (line.match(/^### E\d+:/)) {
        if (currentEntry) {
          evidence.push(currentEntry);
        }
        currentEntry = {
          id: line.match(/E\d+/)[0],
          title: line.replace(/^### E\d+:\s*/, ''),
          category: '',
          symptoms: [],
          description: '',
          recommendations: [],
          severity: 'medium',
          ageGroups: [],
          relatedDiseases: [],
          urgency: '',
          references: []
        };
        currentField = null;
        continue;
      }

      if (!currentEntry) continue;

      // フィールドの解析
      if (line.startsWith('- **ID**:')) {
        currentEntry.id = line.replace('- **ID**:', '').trim();
      } else if (line.startsWith('- **タイトル**:')) {
        currentEntry.title = line.replace('- **タイトル**:', '').trim();
      } else if (line.startsWith('- **カテゴリ**:')) {
        currentEntry.category = line.replace('- **カテゴリ**:', '').trim();
      } else if (line.startsWith('- **症状**:')) {
        const symptomsText = line.replace('- **症状**:', '').trim();
        currentEntry.symptoms = symptomsText.split(',').map(s => s.trim());
      } else if (line.startsWith('- **説明**:')) {
        currentEntry.description = line.replace('- **説明**:', '').trim();
      } else if (line.startsWith('- **推奨事項**:')) {
        currentField = 'recommendations';
        continue;
      } else if (line.startsWith('- **重要度**:')) {
        currentEntry.severity = line.replace('- **重要度**:', '').trim();
      } else if (line.startsWith('- **年齢グループ**:')) {
        const ageText = line.replace('- **年齢グループ**:', '').trim();
        currentEntry.ageGroups = ageText.split(',').map(s => s.trim());
      } else if (line.startsWith('- **関連疾患**:')) {
        const diseasesText = line.replace('- **関連疾患**:', '').trim();
        currentEntry.relatedDiseases = diseasesText.split(',').map(s => s.trim());
      } else if (line.startsWith('- **緊急度**:')) {
        currentEntry.urgency = line.replace('- **緊急度**:', '').trim();
      } else if (line.match(/^\s*-\s*\d+\.\s*.+/)) { // 参考文献の行を検出
        currentEntry.references.push(line);
      } else if (currentField === 'recommendations' && line.startsWith('  -')) {
        currentEntry.recommendations.push(line.replace('  -', '').trim());
      }
    }

    // 最後のエントリーを追加
    if (currentEntry) {
      evidence.push(currentEntry);
    }

    return {
      evidence,
      totalEntries: evidence.length,
      lastUpdated: new Date().toISOString(),
      categories: [...new Set(evidence.map(e => e.category))],
      severityLevels: [...new Set(evidence.map(e => e.severity))]
    };
  }

  /**
   * 症状による検索
   * @param {string} symptom - 検索する症状
   * @param {Object} options - 検索オプション
   * @returns {Array} - 関連するエビデンス
   */
  static async searchBySymptom(symptom, options = {}) {
    const data = await OpenEvidencManager.loadEvidence();
    
    if (!symptom || symptom.trim() === '') {
      throw new Error('症状を指定してください');
    }

    const searchTerm = symptom.toLowerCase();
    const relevantEvidence = data.evidence.filter(entry => {
      // 症状配列での検索
      const symptomMatch = entry.symptoms.some(s => 
        s.toLowerCase().includes(searchTerm)
      );
      
      // タイトルでの検索
      const titleMatch = entry.title.toLowerCase().includes(searchTerm);
      
      // 説明での検索
      const descriptionMatch = entry.description.toLowerCase().includes(searchTerm);
      
      return symptomMatch || titleMatch || descriptionMatch;
    });

    // 重要度でソート
    relevantEvidence.sort((a, b) => {
      const severityOrder = { 'emergency': 4, 'high': 3, 'medium': 2, 'low': 1 };
      return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
    });

    return relevantEvidence;
  }

  /**
   * 複数症状の組み合わせ検索
   * @param {Array} symptoms - 症状配列
   * @returns {Object} - 統合分析結果
   */
  static async searchMultipleSymptoms(symptoms) {
    const allResults = await Promise.all(
      symptoms.map(symptom => OpenEvidencManager.searchBySymptom(symptom))
    );

    // 共通のエビデンスを見つける
    const commonEvidence = allResults.reduce((common, current) => {
      if (common.length === 0) return current;
      return common.filter(evidence => 
        current.some(curr => curr.id === evidence.id)
      );
    });

    // 全エビデンスを収集（重複除去）
    const allEvidence = [];
    const seenIds = new Set();
    
    allResults.forEach(results => {
      results.forEach(evidence => {
        if (!seenIds.has(evidence.id)) {
          seenIds.add(evidence.id);
          allEvidence.push(evidence);
        }
      });
    });

    // 優先度の高い推奨事項を抽出
    const priorityRecommendations = [];
    allEvidence.forEach(evidence => {
      if (evidence.severity === 'high' || evidence.severity === 'emergency') {
        priorityRecommendations.push(...evidence.recommendations);
      }
    });

    return {
      combinedAnalysis: {
        totalSymptoms: symptoms.length,
        totalEvidence: allEvidence.length,
        commonEvidence: commonEvidence.length,
        highPriorityCount: allEvidence.filter(e => 
          e.severity === 'high' || e.severity === 'emergency'
        ).length
      },
      priorityRecommendations: [...new Set(priorityRecommendations)],
      allEvidence,
      commonEvidence
    };
  }

  /**
   * 患者データを考慮したエビデンス評価
   * @param {Object} patientData - 患者データ
   * @returns {Object} - 評価結果
   */
  static async evaluateForPatient(patientData) {
    const { age, symptoms = [], medicalHistory = '' } = patientData;
    
    let urgencyLevel = 'low';
    const riskFactors = [];
    const immediateActions = [];

    // 各症状に対するエビデンス取得
    const symptomResults = await Promise.all(
      symptoms.map(symptom => OpenEvidencManager.searchBySymptom(symptom))
    );

    const allEvidence = [];
    symptomResults.forEach(results => {
      allEvidence.push(...results);
    });

    // 年齢考慮
    if (age >= 65) {
      riskFactors.push('高齢者（合併症リスク増加）');
    } else if (age <= 15) {
      riskFactors.push('小児（症状の重篤化リスク）');
    }

    // 既往歴との関連性チェック
    const historyLower = medicalHistory.toLowerCase();
    allEvidence.forEach(evidence => {
      evidence.relatedDiseases.forEach(disease => {
        if (historyLower.includes(disease.toLowerCase())) {
          riskFactors.push(`既往歴（${disease}）との関連性`);
          if (evidence.severity === 'high') {
            urgencyLevel = 'high';
          }
        }
      });

      // 緊急度判定
      if (evidence.severity === 'emergency') {
        urgencyLevel = 'emergency';
        immediateActions.push(...evidence.recommendations);
      } else if (evidence.severity === 'high' && urgencyLevel !== 'emergency') {
        urgencyLevel = 'high';
      } else if (evidence.severity === 'medium' && urgencyLevel === 'low') {
        urgencyLevel = 'medium';
      }
    });

    return {
      urgencyLevel,
      riskFactors: [...new Set(riskFactors)],
      immediateActions: [...new Set(immediateActions)],
      relevantEvidence: allEvidence,
      patientSpecificAdvice: this.generatePatientSpecificAdvice(patientData, allEvidence)
    };
  }

  /**
   * 患者固有のアドバイス生成
   * @param {Object} patientData - 患者データ
   * @param {Array} evidence - 関連エビデンス
   * @returns {string} - アドバイス文章
   */
  static generatePatientSpecificAdvice(patientData, evidence) {
    const { age, medicalHistory } = patientData;
    let advice = '';

    if (age >= 65) {
      advice += '高齢者の方は症状の変化に特に注意が必要です。';
    }

    if (medicalHistory && medicalHistory.includes('高血圧')) {
      advice += '高血圧の既往歴があるため、血圧管理により一層注意してください。';
    }

    if (medicalHistory && medicalHistory.includes('糖尿病')) {
      advice += '糖尿病があるため、感染症や血糖値の変動に注意してください。';
    }

    if (evidence.some(e => e.severity === 'high' || e.severity === 'emergency')) {
      advice += '症状の組み合わせから、医療機関での早期評価をお勧めします。';
    }

    return advice || '現在の症状に対して適切な対処を行ってください。';
  }

  /**
   * カテゴリ別フィルタリング
   * @param {string} category - カテゴリ名
   * @returns {Array} - フィルタされたエビデンス
   */
  static async filterByCategory(category) {
    const data = await OpenEvidencManager.loadEvidence();
    
    return data.evidence.filter(entry => 
      entry.category.toLowerCase().includes(category.toLowerCase())
    );
  }

  /**
   * 年齢特化エビデンス取得
   * @param {number} age - 年齢
   * @returns {Object} - 年齢特化エビデンス
   */
  static async getAgeSpecificEvidence(age) {
    const data = await OpenEvidencManager.loadEvidence();
    
    let ageGroup = '';
    if (age <= 15) {
      ageGroup = '小児';
    } else if (age >= 65) {
      ageGroup = '高齢者';
    } else {
      ageGroup = '成人';
    }

    const applicableEntries = data.evidence.filter(entry => {
      return entry.ageGroups.includes('全年齢') || 
             entry.ageGroups.some(group => group.includes(ageGroup));
    });

    return {
      ageGroup,
      ageSpecificEvidence: `${ageGroup}に特化した医療エビデンス`,
      applicableEntries,
      totalApplicable: applicableEntries.length
    };
  }

  /**
   * エビデンス統計情報取得
   * @returns {Object} - 統計情報
   */
  static async getStatistics() {
    const data = await OpenEvidencManager.loadEvidence();
    
    const categoryCounts = {};
    const severityDistribution = {};
    const symptomCounts = {};

    data.evidence.forEach(entry => {
      // カテゴリ集計
      categoryCounts[entry.category] = (categoryCounts[entry.category] || 0) + 1;
      
      // 重要度集計
      severityDistribution[entry.severity] = (severityDistribution[entry.severity] || 0) + 1;
      
      // 症状集計
      entry.symptoms.forEach(symptom => {
        symptomCounts[symptom] = (symptomCounts[symptom] || 0) + 1;
      });
    });

    // 最頻出症状
    const mostCommonSymptoms = Object.entries(symptomCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([symptom, count]) => ({ symptom, count }));

    return {
      totalEntries: data.totalEntries,
      categoryCounts,
      severityDistribution,
      mostCommonSymptoms: mostCommonSymptoms.map(item => item.symptom),
      lastUpdated: data.lastUpdated
    };
  }

  /**
   * エビデンスソート機能
   * @param {string} sortBy - ソートキー
   * @param {string} order - ソート順序
   * @returns {Array} - ソートされたエビデンス
   */
  static async getSortedEvidence(sortBy = 'severity', order = 'desc') {
    const data = await OpenEvidencManager.loadEvidence();
    
    const sortedEvidence = [...data.evidence];
    
    if (sortBy === 'severity') {
      const severityOrder = { 'emergency': 4, 'high': 3, 'medium': 2, 'low': 1 };
      sortedEvidence.sort((a, b) => {
        const aValue = severityOrder[a.severity] || 0;
        const bValue = severityOrder[b.severity] || 0;
        return order === 'desc' ? bValue - aValue : aValue - bValue;
      });
    } else if (sortBy === 'title') {
      sortedEvidence.sort((a, b) => {
        return order === 'desc' ? b.title.localeCompare(a.title) : a.title.localeCompare(b.title);
      });
    }

    return sortedEvidence;
  }

  /**
   * MDファイル構造検証
   * @returns {Object} - 検証結果
   */
  static async validateStructure() {
    try {
      const data = await OpenEvidencManager.loadEvidence();
      
      const requiredFields = ['id', 'title', 'category', 'symptoms', 'description', 'recommendations', 'severity'];
      const invalidEntries = [];

      data.evidence.forEach((entry, index) => {
        const missingFields = requiredFields.filter(field => !entry[field] || 
          (Array.isArray(entry[field]) && entry[field].length === 0));
        
        if (missingFields.length > 0) {
          invalidEntries.push({
            index,
            id: entry.id,
            missingFields
          });
        }
      });

      return {
        isValid: invalidEntries.length === 0,
        structure: {
          sections: ['概要', 'エビデンスエントリ', '年齢別特記事項', '緊急度分類'],
          entries: data.totalEntries
        },
        invalidEntries,
        validationErrors: invalidEntries.length > 0 ? 
          `${invalidEntries.length}件のエントリに不備があります` : null
      };

    } catch (error) {
      return {
        isValid: false,
        structure: null,
        validationErrors: error.message
      };
    }
  }

  /**
   * MDファイル状態確認
   * @returns {Object} - ファイル状態
   */
  static async getFileStatus() {
    const manager = new OpenEvidencManager();
    
    try {
      const fileExists = fs.existsSync(manager.evidenceFile);
      
      if (!fileExists) {
        return {
          fileExists: false,
          lastUpdated: null,
          totalEntries: 0,
          fileSize: 0
        };
      }

      const stats = fs.statSync(manager.evidenceFile);
      const data = await OpenEvidencManager.loadEvidence();

      return {
        fileExists: true,
        lastUpdated: stats.mtime.toISOString(),
        totalEntries: data.totalEntries,
        fileSize: stats.size
      };

    } catch (error) {
      return {
        fileExists: false,
        lastUpdated: null,
        totalEntries: 0,
        error: error.message
      };
    }
  }
}

module.exports = OpenEvidencManager;