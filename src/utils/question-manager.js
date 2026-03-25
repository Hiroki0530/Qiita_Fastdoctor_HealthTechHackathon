// 質問管理ユーティリティ - 問診の質問データを管理

const fs = require('fs');
const path = require('path');

class QuestionManager {
  /**
   * 質問データファイルのパスを取得
   * @returns {string} 質問データファイルのパス
   */
  static getQuestionsFilePath() {
    return path.join(__dirname, '../../data/questions.json');
  }

  /**
   * 全ての質問データを読み込み
   * @returns {Object} 質問データオブジェクト
   */
  static loadQuestions() {
    try {
      const questionsPath = this.getQuestionsFilePath();
      const questionsContent = fs.readFileSync(questionsPath, 'utf8');
      return JSON.parse(questionsContent);
    } catch (error) {
      throw new Error(`質問データの読み込みに失敗しました: ${error.message}`);
    }
  }

  /**
   * 指定されたタイプの質問を取得
   * @param {string} type - 質問のタイプ ("general", "oxygen_related", "face_color_related")
   * @returns {Array<Object>} 指定されたタイプの質問配列
   */
  static getQuestionsByType(type) {
    try {
      const questionsData = this.loadQuestions();
      const questions = questionsData.consultation_questions[type];
      
      if (!questions) {
        throw new Error(`指定された質問タイプが見つかりません: ${type}`);
      }
      
      return questions;
    } catch (error) {
      throw new Error(`質問の取得に失敗しました: ${error.message}`);
    }
  }

  /**
   * 一般的な質問を取得
   * @returns {Array<Object>} 一般的な質問の配列
   */
  static getGeneralQuestions() {
    return this.getQuestionsByType('general');
  }

  /**
   * 血中酸素濃度関連の質問を取得
   * @returns {Array<Object>} 血中酸素濃度関連の質問の配列
   */
  static getOxygenRelatedQuestions() {
    return this.getQuestionsByType('oxygen_related');
  }

  /**
   * 顔色関連の質問を取得
   * @returns {Array<Object>} 顔色関連の質問の配列
   */
  static getFaceColorRelatedQuestions() {
    return this.getQuestionsByType('face_color_related');
  }

  /**
   * 特定のIDの質問を取得
   * @param {string} questionId - 質問ID
   * @returns {Object|null} 質問オブジェクト、見つからない場合はnull
   */
  static getQuestionById(questionId) {
    try {
      const questionsData = this.loadQuestions();
      const allQuestions = [
        ...questionsData.consultation_questions.general,
        ...questionsData.consultation_questions.oxygen_related,
        ...questionsData.consultation_questions.face_color_related
      ];
      
      return allQuestions.find(question => question.id === questionId) || null;
    } catch (error) {
      throw new Error(`質問の取得に失敗しました: ${error.message}`);
    }
  }

  /**
   * 症状に応じた適切な質問セットを取得
   * @param {Array<string>} detectedAnomalies - 検出された異常のタイプ配列
   * @returns {Array<Object>} 適切な質問の配列
   */
  static getRelevantQuestions(detectedAnomalies = []) {
    try {
      let relevantQuestions = [];
      
      // 常に一般的な質問を含める
      relevantQuestions.push(...this.getGeneralQuestions());
      
      // 検出された異常に応じて質問を追加
      if (detectedAnomalies.includes('oxygen')) {
        relevantQuestions.push(...this.getOxygenRelatedQuestions());
      }
      
      if (detectedAnomalies.includes('face_color')) {
        relevantQuestions.push(...this.getFaceColorRelatedQuestions());
      }
      
      // 重複を除去（同じIDの質問は除く）
      const uniqueQuestions = relevantQuestions.filter((question, index, array) => 
        array.findIndex(q => q.id === question.id) === index
      );
      
      return uniqueQuestions;
    } catch (error) {
      throw new Error(`関連質問の取得に失敗しました: ${error.message}`);
    }
  }

  /**
   * 質問の回答を検証
   * @param {string} questionId - 質問ID
   * @param {any} answer - 回答
   * @returns {Object} 検証結果
   */
  static validateAnswer(questionId, answer) {
    try {
      const question = this.getQuestionById(questionId);
      if (!question) {
        return { isValid: false, error: '質問が見つかりません' };
      }
      
      // 必須項目の確認
      if (question.required && (answer === null || answer === undefined || answer === '')) {
        return { isValid: false, error: 'この質問は必須です' };
      }
      
      // タイプ別の検証
      switch (question.type) {
        case 'number':
          const numValue = parseFloat(answer);
          if (isNaN(numValue)) {
            return { isValid: false, error: '数値を入力してください' };
          }
          if (question.min !== undefined && numValue < question.min) {
            return { isValid: false, error: `${question.min}以上の値を入力してください` };
          }
          if (question.max !== undefined && numValue > question.max) {
            return { isValid: false, error: `${question.max}以下の値を入力してください` };
          }
          break;
          
        case 'select':
          if (question.options && !question.options.includes(answer)) {
            return { isValid: false, error: '有効な選択肢を選んでください' };
          }
          break;
          
        case 'textarea':
          if (typeof answer !== 'string') {
            return { isValid: false, error: '文字列を入力してください' };
          }
          break;
      }
      
      return { isValid: true };
    } catch (error) {
      return { isValid: false, error: `回答の検証に失敗しました: ${error.message}` };
    }
  }

  /**
   * 質問データのメタデータを取得
   * @returns {Object} メタデータ
   */
  static getMetadata() {
    try {
      const questionsData = this.loadQuestions();
      return questionsData.metadata;
    } catch (error) {
      throw new Error(`メタデータの取得に失敗しました: ${error.message}`);
    }
  }
}

module.exports = QuestionManager;