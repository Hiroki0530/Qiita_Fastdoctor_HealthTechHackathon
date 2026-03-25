// 健康計算ユーティリティ - BMI計算、健康リスク評価等

class HealthCalculator {
  /**
   * BMIを計算
   * @param {number} weight - 体重（kg）
   * @param {number} height - 身長（cm）
   * @returns {number} BMI値
   */
  static calculateBMI(weight, height) {
    if (!weight || !height || weight <= 0 || height <= 0) {
      throw new Error('有効な体重と身長を入力してください');
    }
    
    const heightInMeters = height / 100;
    return weight / (heightInMeters * heightInMeters);
  }

  /**
   * BMIカテゴリーを判定
   * @param {number} bmi - BMI値
   * @returns {string} BMIカテゴリー
   */
  static getBMICategory(bmi) {
    if (bmi < 18.5) return '低体重';
    if (bmi < 25) return '標準';
    if (bmi < 30) return '肥満（1度）';
    if (bmi < 35) return '肥満（2度）';
    return '肥満（3度）';
  }

  /**
   * 理想体重を計算
   * @param {number} height - 身長（cm）
   * @returns {number} 理想体重（kg）
   */
  static calculateIdealWeight(height) {
    if (!height || height <= 0) {
      throw new Error('有効な身長を入力してください');
    }
    
    const heightInMeters = height / 100;
    return 22 * (heightInMeters * heightInMeters); // BMI 22を理想とする
  }

  /**
   * 年齢グループを判定
   * @param {number} age - 年齢
   * @returns {string} 年齢グループ
   */
  static getAgeGroup(age) {
    if (age < 0) return '不明';
    if (age < 20) return '未成年';
    if (age < 30) return '20代';
    if (age < 40) return '30代';
    if (age < 50) return '40代';
    if (age < 60) return '50代';
    if (age < 70) return '60代';
    if (age < 80) return '70代';
    return '80代以上';
  }

  /**
   * 健康リスク評価
   * @param {Object} patientData - 患者データ
   * @returns {Object} リスク評価結果
   */
  static assessHealthRisk(patientData) {
    const risks = [];
    let riskLevel = 'low';

    try {
      const bmi = this.calculateBMI(patientData.weight, patientData.height);
      
      // BMIによるリスク評価
      if (bmi < 18.5) {
        risks.push('低体重による栄養不足のリスク');
        riskLevel = 'medium';
      } else if (bmi >= 25) {
        risks.push('肥満による生活習慣病のリスク');
        riskLevel = bmi >= 30 ? 'high' : 'medium';
      }

      // 年齢によるリスク評価
      if (patientData.age >= 65) {
        risks.push('高齢による健康リスク');
        if (riskLevel === 'low') riskLevel = 'medium';
      }

      // 既往歴によるリスク評価
      if (patientData.medicalHistory) {
        const medicalHistory = patientData.medicalHistory.toLowerCase();
        if (medicalHistory.includes('糖尿病') || medicalHistory.includes('高血圧') || 
            medicalHistory.includes('心疾患') || medicalHistory.includes('脳血管疾患')) {
          risks.push('既往歴による慢性疾患のリスク');
          riskLevel = 'high';
        }
      }

      // 家族歴によるリスク評価
      if (patientData.familyHistory) {
        const familyHistory = patientData.familyHistory.toLowerCase();
        if (familyHistory.includes('糖尿病') || familyHistory.includes('高血圧') || 
            familyHistory.includes('心疾患') || familyHistory.includes('がん')) {
          risks.push('遺伝的要因による疾患リスク');
          if (riskLevel === 'low') riskLevel = 'medium';
        }
      }

      return {
        level: riskLevel,
        factors: risks
      };
    } catch (error) {
      return {
        level: 'unknown',
        factors: ['リスク評価の計算中にエラーが発生しました']
      };
    }
  }

  /**
   * 健康推奨事項を生成
   * @param {Object} patientData - 患者データ
   * @returns {Array<string>} 推奨事項のリスト
   */
  static generateHealthRecommendations(patientData) {
    const recommendations = [];

    try {
      const bmi = this.calculateBMI(patientData.weight, patientData.height);
      
      // BMIに基づく推奨事項
      if (bmi < 18.5) {
        recommendations.push('栄養バランスの取れた食事で体重を増やしましょう');
        recommendations.push('必要に応じて栄養士への相談を検討してください');
      } else if (bmi >= 25) {
        recommendations.push('バランスの取れた食事と運動で減量に取り組みましょう');
        recommendations.push('定期的な有酸素運動を取り入れてください');
      } else {
        recommendations.push('現在の体重を維持するよう心がけましょう');
      }

      // 年齢に基づく推奨事項
      if (patientData.age >= 40) {
        recommendations.push('定期的な健康診断を受けましょう');
      }
      if (patientData.age >= 65) {
        recommendations.push('骨密度の維持のためカルシウムとビタミンDを摂取しましょう');
        recommendations.push('転倒予防のため筋力維持運動を行いましょう');
      }

      // 既往歴に基づく推奨事項
      if (patientData.medicalHistory) {
        const medicalHistory = patientData.medicalHistory.toLowerCase();
        if (medicalHistory.includes('高血圧')) {
          recommendations.push('塩分を控えめにし、定期的に血圧を測定しましょう');
        }
        if (medicalHistory.includes('糖尿病')) {
          recommendations.push('血糖値の管理を継続し、定期的な医師の診察を受けましょう');
        }
      }

      // 基本的な健康維持の推奨事項
      recommendations.push('十分な睡眠を取り、ストレスを適切に管理しましょう');
      recommendations.push('禁煙・節酒を心がけ、健康的な生活習慣を維持しましょう');

      return recommendations;
    } catch (error) {
      return ['健康推奨事項の生成中にエラーが発生しました'];
    }
  }

  /**
   * 包括的な健康統計を計算
   * @param {Object} patientData - 患者データ
   * @returns {Object} 健康統計情報
   */
  static calculateComprehensiveStats(patientData) {
    try {
      const bmi = this.calculateBMI(patientData.weight, patientData.height);
      const idealWeight = this.calculateIdealWeight(patientData.height);
      const ageGroup = this.getAgeGroup(patientData.age);
      const bmiCategory = this.getBMICategory(bmi);
      const healthRisk = this.assessHealthRisk(patientData);
      const recommendations = this.generateHealthRecommendations(patientData);

      return {
        basicStats: {
          bmi: Math.round(bmi * 10) / 10,
          bmiCategory: bmiCategory,
          idealWeight: Math.round(idealWeight * 10) / 10,
          ageGroup: ageGroup,
          weightDifference: Math.round((patientData.weight - idealWeight) * 10) / 10
        },
        healthMetrics: {
          riskFactors: healthRisk.factors,
          riskLevel: healthRisk.level,
          recommendations: recommendations
        }
      };
    } catch (error) {
      throw new Error(`健康統計の計算に失敗しました: ${error.message}`);
    }
  }
}

module.exports = HealthCalculator;