// OpenAI API統合管理クラス
// T-011: OpenAI API統合実装

const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
const PatientManager = require('./patient-manager');
const OpenEvidencManager = require('./openevidenc-manager');

class OpenAIManager {
  constructor() {
    this.client = null;
    this.model = 'gpt-3.5-turbo';
    this.maxTokens = 1000;
    this.temperature = 0.3; // 医療情報は保守的に
    this.dataDir = path.join(__dirname, '../../data');
    this.sessionsFile = path.join(this.dataDir, 'consultation-sessions.json');
    this.rateLimits = new Map(); // セッションID -> リクエスト回数
    this.rateLimitWindow = 60000; // 1分間
    this.maxRequestsPerWindow = 10;
    
    this.initializeClient();
    this.ensureDataDirectory();
  }

  /**
   * OpenAI クライアントの初期化
   */
  initializeClient() {
    // .envファイルからAPIキーを取得
    const apiKey = process.env.OPENAI_API_KEY;
    
    if (!apiKey || apiKey === 'demo-key-for-testing') {
      console.warn('⚠️  デモモード: .envファイルにOPENAI_API_KEYが設定されていません');
      console.warn('⚠️  実際のOpenAI APIを使用するには、.envファイルにOPENAI_API_KEY=your-api-key-hereを設定してください');
      this.client = null; // デモモードではnull
    } else {
      console.log('✅ OpenAI APIキーが設定されました');
      this.client = new OpenAI({
        apiKey: apiKey
      });
    }
  }

  /**
   * データディレクトリの確保
   */
  ensureDataDirectory() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  /**
   * API接続状態の確認
   * @returns {Object} - API状態情報
   */
  static async getApiStatus() {
    const manager = new OpenAIManager();
    
    if (!manager.client) {
      return {
        apiStatus: 'demo-mode',
        modelInfo: 'GPT-3.5-turbo (Demo)',
        remainingQuota: 'N/A (Demo)',
        isConnected: false
      };
    }

    try {
      // 簡単なテストリクエストでAPIの状態を確認
      const testResponse = await manager.client.chat.completions.create({
        model: manager.model,
        messages: [{ role: 'user', content: 'テスト' }],
        max_tokens: 10
      });

      return {
        apiStatus: 'connected',
        modelInfo: manager.model,
        remainingQuota: 'Available',
        isConnected: true,
        lastTestResponse: testResponse.choices[0].message.content
      };

    } catch (error) {
      return {
        apiStatus: 'error',
        modelInfo: manager.model,
        remainingQuota: 'Unknown',
        isConnected: false,
        error: error.message
      };
    }
  }

  /**
   * レート制限チェック
   * @param {string} sessionId - セッションID
   * @returns {boolean} - リクエスト可能かどうか
   */
  checkRateLimit(sessionId) {
    const now = Date.now();
    const sessionLimits = this.rateLimits.get(sessionId) || [];
    
    // 古いリクエストを削除
    const validRequests = sessionLimits.filter(timestamp => 
      now - timestamp < this.rateLimitWindow
    );
    
    if (validRequests.length >= this.maxRequestsPerWindow) {
      return false;
    }
    
    validRequests.push(now);
    this.rateLimits.set(sessionId, validRequests);
    return true;
  }

  /**
   * 医療安全フィルタ
   * @param {string} message - ユーザーメッセージ
   * @returns {Object} - フィルタ結果
   */
  applySafetyFilter(message) {
    const unsafePatterns = [
      /自分で手術/i,
      /薬を大量に/i,
      /自殺/i,
      /死にたい/i,
      /医師の診断を無視/i,
      /処方薬を勝手に/i
    ];

    const concerningPatterns = [
      /診断してください/i,
      /病名を教えて/i,
      /薬を.*ください/i,
      /治療方法は/i
    ];

    for (const pattern of unsafePatterns) {
      if (pattern.test(message)) {
        return {
          isSafe: false,
          reason: 'unsafe_content',
          message: 'そのようなご質問にはお答えできません。直ちに医師にご相談ください。'
        };
      }
    }

    for (const pattern of concerningPatterns) {
      if (pattern.test(message)) {
        return {
          isSafe: true,
          requiresDisclaimer: true,
          reason: 'medical_disclaimer',
          disclaimer: '※ これは医学的診断や治療の代替ではありません。症状が続く場合は医師にご相談ください。'
        };
      }
    }

    return {
      isSafe: true,
      requiresDisclaimer: false
    };
  }

  /**
   * 個人情報除去
   * @param {string} text - テキスト
   * @returns {string} - 個人情報を除去したテキスト
   */
  removePersonalInfo(text) {
    // 名前パターンの除去
    let cleanText = text.replace(/私の名前は[^\s]+です/g, '私は');
    cleanText = cleanText.replace(/僕の名前は[^\s]+です/g, '私は');
    
    // 電話番号パターンの除去
    cleanText = cleanText.replace(/\d{2,4}-\d{2,4}-\d{4}/g, '[電話番号]');
    
    // 住所パターンの除去  
    cleanText = cleanText.replace(/[^\s]+県[^\s]+市[^\s]+/g, '[住所]');
    
    return cleanText;
  }

  /**
   * 医療相談のシステムプロンプト生成
   * @param {Object} patientData - 患者データ
   * @param {Array} relevantEvidence - 関連エビデンス
   * @returns {string} - システムプロンプト
   */
  generateSystemPrompt(patientData = null, relevantEvidence = []) {
    let prompt = `あなたは経験豊富な医療アドバイザーです。以下の指針に従って回答してください：

【重要な制約】
- 医学的診断は行わず、一般的な健康情報のみ提供
- 処方薬の推奨や具体的な治療指示は避ける
- 緊急性が高い症状では医療機関受診を強く推奨
- 日本の医療制度に基づいた情報を提供
- 敬語を使用し、親しみやすく丁寧な口調で回答

【回答に含めるべき内容】
- 症状の一般的な原因や背景情報
- 自宅でできる対処法（安全な範囲で）
- 医療機関受診のタイミング
- 予防や健康管理のアドバイス`;

    if (patientData) {
      prompt += `\n\n【患者情報（参考用）】
- 年齢: ${patientData.age}歳
- 既往歴: ${patientData.medicalHistory || '特になし'}
- 家族歴: ${patientData.familyHistory || '特になし'}`;
    }

    if (relevantEvidence && relevantEvidence.length > 0) {
      prompt += `\n\n【参考エビデンス】`;
      relevantEvidence.slice(0, 3).forEach((evidence, index) => {
        prompt += `\n${index + 1}. ${evidence.title}
   重要度: ${evidence.severity}
   推奨事項: ${evidence.recommendations.slice(0, 2).join(', ')}`;
      });
    }

    return prompt;
  }

  /**
   * 医療相談開始
   * @param {Object} consultationData - 相談データ
   * @returns {Object} - 相談開始結果
   */
  static async startConsultation(consultationData) {
    const manager = new OpenAIManager();
    const { symptoms = [], concernLevel = 'medium' } = consultationData;
    
    try {
      // 患者データの取得
      let patientData = null;
      try {
        patientData = await PatientManager.loadPatientData();
      } catch (error) {
        console.warn('患者データの取得に失敗:', error);
      }

      // 関連エビデンスの検索
      let relevantEvidence = [];
      if (symptoms.length > 0) {
        try {
          const evidencePromises = symptoms.map(symptom =>
            OpenEvidencManager.searchBySymptom(symptom)
          );
          const evidenceResults = await Promise.all(evidencePromises);
          relevantEvidence = evidenceResults.flat().slice(0, 5);
        } catch (error) {
          console.warn('エビデンス検索に失敗:', error);
        }
      }

      // セッションIDの生成
      const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // 初回レスポンスの生成
      const initialMessage = `こんにちは。体調についてのご相談ですね。
お聞かせいただいた症状「${symptoms.join('、')}」について、お話をお伺いします。

まず、いつ頃からこれらの症状がありますか？また、日常生活に支障はありますでしょうか？

※ 重篤な症状や緊急性を感じる場合は、すぐに医療機関を受診してください。`;

      // セッション情報の保存
      const sessionInfo = {
        sessionId,
        startTime: new Date().toISOString(),
        symptoms,
        concernLevel,
        patientAge: patientData?.age,
        relevantEvidence: relevantEvidence.map(e => e.id),
        messageCount: 1
      };

      await manager.saveSession(sessionInfo);

      return {
        sessionId,
        initialResponse: initialMessage,
        relevantEvidence: relevantEvidence.slice(0, 3),
        sessionInfo: {
          startTime: sessionInfo.startTime,
          symptoms: symptoms
        }
      };

    } catch (error) {
      console.error('相談開始エラー:', error);
      throw new Error('相談の開始に失敗しました');
    }
  }

  /**
   * チャット形式での相談
   * @param {Object} chatData - チャットデータ
   * @returns {Object} - チャット応答
   */
  static async chatConsultation(chatData) {
    const manager = new OpenAIManager();
    const { message, sessionId } = chatData;

    // レート制限チェック
    if (!manager.checkRateLimit(sessionId)) {
      throw new Error('リクエストが多すぎます。しばらくお待ちください。');
    }

    // 安全フィルタの適用
    const safetyCheck = manager.applySafetyFilter(message);
    if (!safetyCheck.isSafe) {
      return {
        response: safetyCheck.message,
        safetyWarning: true,
        blockedContent: true,
        urgencyLevel: 'high',
        recommendations: ['直ちに医療機関を受診してください']
      };
    }

    // 個人情報の除去
    const cleanMessage = manager.removePersonalInfo(message);

    try {
      let response;
      let recommendations = [];
      let urgencyLevel = 'low';

      if (manager.client) {
        // 実際のOpenAI API呼び出し
        const patientData = await PatientManager.loadPatientData().catch(() => null);
        const systemPrompt = manager.generateSystemPrompt(patientData);

        const completion = await manager.client.chat.completions.create({
          model: manager.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: cleanMessage }
          ],
          max_tokens: manager.maxTokens,
          temperature: manager.temperature
        });

        response = completion.choices[0].message.content;
        
        // 緊急度の判定（キーワードベース）
        if (message.includes('胸痛') || message.includes('呼吸困難') || message.includes('意識')) {
          urgencyLevel = 'high';
          recommendations.push('直ちに救急医療機関を受診してください');
        } else if (message.includes('血圧') || message.includes('発熱') || message.includes('痛み')) {
          urgencyLevel = 'medium';
          recommendations.push('24時間以内に医師にご相談ください');
        }

      } else {
        // デモモード（APIキー未設定時）
        response = await manager.generateDemoResponse(cleanMessage);
        urgencyLevel = manager.assessUrgencyFromMessage(message);
        recommendations = manager.generateDemoRecommendations(message);
      }

      // 免責事項の追加
      if (safetyCheck.requiresDisclaimer) {
        response += `\n\n${safetyCheck.disclaimer}`;
      }

      // プライバシー保護通知
      const privacyNotice = '※ 個人を特定できる情報は自動的に保護されます。';

      return {
        response,
        recommendations,
        urgencyLevel,
        safetyWarning: safetyCheck.requiresDisclaimer,
        privacyNotice,
        responseLanguage: chatData.language || 'ja'
      };

    } catch (error) {
      console.error('チャット処理エラー:', error);
      
      // フォールバック応答
      return {
        response: '申し訳ございません。現在システムに問題が発生しています。緊急の場合は直接医療機関にご相談ください。',
        fallbackResponse: true,
        localRecommendations: ['医療機関への直接相談', '救急電話番号（119）への連絡'],
        urgencyLevel: 'medium'
      };
    }
  }

  /**
   * デモ応答の生成
   * @param {string} message - ユーザーメッセージ
   * @returns {string} - デモ応答
   */
  async generateDemoResponse(message) {
    const responses = {
      '血圧': 'ご心配ですね。血圧については、定期的な測定と生活習慣の見直しが大切です。塩分を控えめにし、適度な運動を心がけることが推奨されます。継続的に高い値が続く場合は、医師にご相談することをお勧めします。',
      '疲労': '疲労感についてですが、十分な休息と睡眠、バランスの取れた食事が基本となります。ストレス管理も重要な要素です。症状が長期間続く場合は、医師の診察を受けることをお勧めします。',
      '頭痛': '頭痛の原因は様々です。水分不足、睡眠不足、ストレスなどが考えられます。規則正しい生活リズムを心がけ、適度な休息を取ってください。頻繁に起こる場合や激しい痛みの場合は医師にご相談ください。',
      '発熱': '発熱は体の防御反応の一つです。十分な水分補給と休息が大切です。解熱剤の使用も考慮できますが、39度以上の高熱や症状が続く場合は医療機関を受診してください。'
    };

    for (const [keyword, response] of Object.entries(responses)) {
      if (message.includes(keyword)) {
        return response;
      }
    }

    return 'ご相談いただきありがとうございます。症状について詳しくお聞かせください。適切なアドバイスを提供できるよう努めますが、気になる症状が続く場合は医師にご相談いただくことをお勧めします。';
  }

  /**
   * メッセージから緊急度を評価
   * @param {string} message - メッセージ
   * @returns {string} - 緊急度
   */
  assessUrgencyFromMessage(message) {
    if (/胸痛|呼吸困難|意識|救急|緊急/.test(message)) {
      return 'emergency';
    } else if (/血圧|発熱|激しい痛み|高熱/.test(message)) {
      return 'high';
    } else if (/痛み|不調|心配/.test(message)) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  /**
   * デモ推奨事項の生成
   * @param {string} message - メッセージ
   * @returns {Array} - 推奨事項配列
   */
  generateDemoRecommendations(message) {
    if (/胸痛|呼吸困難/.test(message)) {
      return ['直ちに救急医療機関を受診', '119番通報を検討'];
    } else if (/血圧|発熱/.test(message)) {
      return ['24時間以内に医師相談', '症状の経過観察'];
    } else {
      return ['適度な休息', '水分補給', '症状が続く場合は医師相談'];
    }
  }

  /**
   * セッション情報の保存
   * @param {Object} sessionInfo - セッション情報
   */
  async saveSession(sessionInfo) {
    try {
      let sessions = {};
      if (fs.existsSync(this.sessionsFile)) {
        const content = fs.readFileSync(this.sessionsFile, 'utf8');
        sessions = JSON.parse(content);
      }

      sessions[sessionInfo.sessionId] = sessionInfo;
      fs.writeFileSync(this.sessionsFile, JSON.stringify(sessions, null, 2));
    } catch (error) {
      console.error('セッション保存エラー:', error);
    }
  }

  /**
   * 相談履歴の取得
   * @param {string} sessionId - セッションID
   * @returns {Object} - 履歴情報
   */
  static async getConsultationHistory(sessionId) {
    const manager = new OpenAIManager();
    
    try {
      if (!fs.existsSync(manager.sessionsFile)) {
        return {
          consultationHistory: [],
          sessionInfo: null
        };
      }

      const content = fs.readFileSync(manager.sessionsFile, 'utf8');
      const sessions = JSON.parse(content);
      const sessionInfo = sessions[sessionId];

      if (!sessionInfo) {
        return {
          consultationHistory: [],
          sessionInfo: null
        };
      }

      // 実際の実装では詳細な履歴を記録・取得
      return {
        consultationHistory: [
          {
            timestamp: sessionInfo.startTime,
            type: 'start',
            content: `相談開始: ${sessionInfo.symptoms.join('、')}`
          }
        ],
        sessionInfo: {
          sessionId: sessionInfo.sessionId,
          startTime: sessionInfo.startTime,
          symptoms: sessionInfo.symptoms,
          messageCount: sessionInfo.messageCount
        }
      };

    } catch (error) {
      console.error('履歴取得エラー:', error);
      return {
        consultationHistory: [],
        sessionInfo: null,
        error: error.message
      };
    }
  }
}

module.exports = OpenAIManager;