// 患者情報管理ユーティリティ - Markdownファイルによる患者データ管理

const fs = require('fs');
const path = require('path');

class PatientManager {
  /**
   * 患者情報ファイルのパスを取得
   * @returns {string} 患者情報ファイルのパス
   */
  static getPatientFilePath() {
    return path.join(__dirname, '../../data/patient.md');
  }

  /**
   * 患者情報の存在確認
   * @returns {boolean} 患者情報が存在するかどうか
   */
  static async patientExists() {
    const filePath = this.getPatientFilePath();
    return fs.existsSync(filePath);
  }

  /**
   * 患者情報のバリデーション
   * @param {Object} patientData - 患者情報
   * @returns {Object} バリデーション結果
   */
  static validatePatientData(patientData) {
    const errors = [];

    // 必須フィールドの確認
    const requiredFields = ['age', 'height', 'weight'];
    for (const field of requiredFields) {
      if (patientData[field] === undefined || patientData[field] === null || patientData[field] === '') {
        errors.push(`${field}は必須項目です`);
      }
    }

    // 年齢の範囲確認
    if (patientData.age !== undefined) {
      const age = parseInt(patientData.age);
      if (isNaN(age) || age < 0 || age > 120) {
        errors.push('年齢は0から120の範囲で入力してください');
      }
    }

    // 身長の範囲確認
    if (patientData.height !== undefined) {
      const height = parseFloat(patientData.height);
      if (isNaN(height) || height < 100 || height > 250) {
        errors.push('身長は100から250cmの範囲で入力してください');
      }
    }

    // 体重の範囲確認
    if (patientData.weight !== undefined) {
      const weight = parseFloat(patientData.weight);
      if (isNaN(weight) || weight < 20 || weight > 200) {
        errors.push('体重は20から200kgの範囲で入力してください');
      }
    }

    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }

  /**
   * 患者情報をMarkdown形式で保存
   * @param {Object} patientData - 患者情報
   * @returns {Promise<boolean>} 保存成功可否
   */
  static async savePatientData(patientData) {
    try {
      const validation = this.validatePatientData(patientData);
      if (!validation.isValid) {
        throw new Error(validation.errors.join(', '));
      }

      const timestamp = new Date().toISOString();
      const markdownContent = this.generateMarkdown(patientData, timestamp);
      
      const filePath = this.getPatientFilePath();
      
      // ディレクトリが存在しない場合は作成
      const dirPath = path.dirname(filePath);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }

      fs.writeFileSync(filePath, markdownContent, 'utf8');
      return true;
    } catch (error) {
      throw new Error(`患者情報の保存に失敗しました: ${error.message}`);
    }
  }

  /**
   * 患者情報をMarkdown形式で生成
   * @param {Object} patientData - 患者情報
   * @param {string} timestamp - タイムスタンプ
   * @returns {string} Markdown形式の患者情報
   */
  static generateMarkdown(patientData, timestamp) {
    return `# 患者情報

## 基本情報

- **年齢**: ${patientData.age}歳
- **身長**: ${patientData.height}cm
- **体重**: ${patientData.weight}kg

## 医療情報

### 既往歴
${patientData.medicalHistory || '特に記載なし'}

### 家族歴
${patientData.familyHistory || '特に記載なし'}

## 管理情報

- **登録日時**: ${timestamp}
- **最終更新**: ${timestamp}

---

*この情報は「かかりつけLLMシステム」により管理されています。*
`;
  }

  /**
   * 患者情報を読み込み
   * @returns {Promise<Object|null>} 患者情報、存在しない場合はnull
   */
  static async loadPatientData() {
    try {
      const filePath = this.getPatientFilePath();
      
      if (!fs.existsSync(filePath)) {
        return null;
      }

      const markdownContent = fs.readFileSync(filePath, 'utf8');
      return this.parseMarkdown(markdownContent);
    } catch (error) {
      throw new Error(`患者情報の読み込みに失敗しました: ${error.message}`);
    }
  }

  /**
   * Markdownから患者情報を解析
   * @param {string} markdownContent - Markdown形式の患者情報
   * @returns {Object} 解析された患者情報
   */
  static parseMarkdown(markdownContent) {
    try {
      const patientData = {};

      // 年齢の抽出
      const ageMatch = markdownContent.match(/\*\*年齢\*\*:\s*(\d+)歳/);
      if (ageMatch) {
        patientData.age = parseInt(ageMatch[1]);
      }

      // 身長の抽出
      const heightMatch = markdownContent.match(/\*\*身長\*\*:\s*([\d.]+)cm/);
      if (heightMatch) {
        patientData.height = parseFloat(heightMatch[1]);
      }

      // 体重の抽出
      const weightMatch = markdownContent.match(/\*\*体重\*\*:\s*([\d.]+)kg/);
      if (weightMatch) {
        patientData.weight = parseFloat(weightMatch[1]);
      }

      // 既往歴の抽出
      const medicalHistoryMatch = markdownContent.match(/### 既往歴\n(.*?)\n\n### 家族歴/s);
      if (medicalHistoryMatch) {
        patientData.medicalHistory = medicalHistoryMatch[1].trim();
      }

      // 家族歴の抽出
      const familyHistoryMatch = markdownContent.match(/### 家族歴\n(.*?)\n\n## 管理情報/s);
      if (familyHistoryMatch) {
        patientData.familyHistory = familyHistoryMatch[1].trim();
      }

      // 登録日時の抽出
      const registrationMatch = markdownContent.match(/\*\*登録日時\*\*:\s*(.+)/);
      if (registrationMatch) {
        patientData.registrationDate = registrationMatch[1].trim();
      }

      return patientData;
    } catch (error) {
      throw new Error(`Markdownの解析に失敗しました: ${error.message}`);
    }
  }

  /**
   * 患者情報を更新
   * @param {Object} updateData - 更新する患者情報
   * @returns {Promise<boolean>} 更新成功可否
   */
  static async updatePatientData(updateData) {
    try {
      const existingData = await this.loadPatientData();
      
      let mergedData;
      if (existingData) {
        // 既存データとマージ
        mergedData = { ...existingData, ...updateData };
      } else {
        // 新規データとして扱う
        mergedData = updateData;
      }

      return await this.savePatientData(mergedData);
    } catch (error) {
      throw new Error(`患者情報の更新に失敗しました: ${error.message}`);
    }
  }

  /**
   * 患者情報を削除
   * @returns {Promise<boolean>} 削除成功可否
   */
  static async deletePatientData() {
    try {
      const filePath = this.getPatientFilePath();
      
      if (!fs.existsSync(filePath)) {
        return false; // ファイルが存在しない
      }

      fs.unlinkSync(filePath);
      return true;
    } catch (error) {
      throw new Error(`患者情報の削除に失敗しました: ${error.message}`);
    }
  }

  /**
   * 患者情報が存在するかチェック
   * @returns {boolean} 存在する場合はtrue
   */
  static patientDataExists() {
    const filePath = this.getPatientFilePath();
    return fs.existsSync(filePath);
  }
}

module.exports = PatientManager;