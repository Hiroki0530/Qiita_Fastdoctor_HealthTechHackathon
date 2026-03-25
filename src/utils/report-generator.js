// レポート生成ユーティリティ
// OpenEvidence.mdをOpenAI APIで要約してreport.mdを生成

const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
const PatientManager = require('./patient-manager');
const OpenEvidencManager = require('./openevidenc-manager');
const ExpressionManager = require('./expression-manager');

class ReportGenerator {
  constructor() {
    this.client = null;
    this.dataDir = path.join(__dirname, '../../data');
    this.openEvidenceFile = path.join(this.dataDir, 'openevidenc.md');
    this.patientFile = path.join(this.dataDir, 'patient.md');
    this.expressionFile = path.join(this.dataDir, 'expression.md');
    this.reportFile = path.join(this.dataDir, 'report.md');
    this.personalizedReportFile = path.join(this.dataDir, 'personalized-report.md');
    this.diseaseReportFile = path.join(this.dataDir, 'disease-report.md');
    
    this.initializeClient();
  }

  /**
   * OpenAI クライアントの初期化
   */
  initializeClient() {
    const apiKey = process.env.OPENAI_API_KEY;
    
    if (!apiKey || apiKey === 'your-openai-api-key-here') {
      console.warn('⚠️  レポート生成: OpenAI APIキーが設定されていません');
      this.client = null;
    } else {
      console.log('✅ レポート生成: OpenAI APIクライアント初期化完了');
      this.client = new OpenAI({
        apiKey: apiKey
      });
    }
  }

  /**
   * OpenEvidence.mdの内容を読み込み
   * @returns {string} - ファイルの内容
   */
  loadOpenEvidence() {
    try {
      if (!fs.existsSync(this.openEvidenceFile)) {
        throw new Error('openevidenc.mdファイルが存在しません');
      }
      
      const content = fs.readFileSync(this.openEvidenceFile, 'utf8');
      console.log(`📖 OpenEvidence読み込み完了: ${content.length}文字`);
      return content;
    } catch (error) {
      console.error('OpenEvidence読み込みエラー:', error);
      throw error;
    }
  }

  /**
   * 患者データを読み込み（RAG用）
   * @returns {Object} - 患者データとマークダウン内容
   */
  async loadPatientData() {
    try {
      // PatientManagerを使用して構造化データを取得
      const patientData = await PatientManager.loadPatientData();
      
      // マークダウンファイルも読み込み
      let patientMarkdown = '';
      if (fs.existsSync(this.patientFile)) {
        patientMarkdown = fs.readFileSync(this.patientFile, 'utf8');
      }
      
      if (!patientData && !patientMarkdown) {
        console.warn('⚠️  患者データが見つかりません');
        return null;
      }
      
      console.log(`👤 患者データ読み込み完了`);
      console.log(`- 年齢: ${patientData?.age || '不明'}歳`);
      console.log(`- 既往歴: ${patientData?.medicalHistory || '不明'}`);
      console.log(`- 家族歴: ${patientData?.familyHistory || '不明'}`);
      
      return {
        structured: patientData,
        markdown: patientMarkdown,
        bmi: this.calculateBMI(patientData?.height, patientData?.weight),
        riskFactors: this.identifyRiskFactors(patientData)
      };
      
    } catch (error) {
      console.error('患者データ読み込みエラー:', error);
      return null;
    }
  }

  /**
   * 感情状態データを読み込み（RAG用）
   * @returns {Object} - 感情状態データ
   */
  async loadExpressionData() {
    try {
      const expressionManager = new ExpressionManager();
      const expressionData = await expressionManager.loadExpressionData();
      
      console.log(`😊 感情状態データ読み込み完了: ${expressionData.status}`);
      console.log(`- 内容: ${expressionData.content}`);
      
      return expressionData;
      
    } catch (error) {
      console.error('感情状態データ読み込みエラー:', error);
      return {
        content: '正常値です。',
        status: 'normal',
        timestamp: new Date().toISOString(),
        source: 'expression.md'
      };
    }
  }

  /**
   * BMI計算
   * @param {number} height - 身長（cm）
   * @param {number} weight - 体重（kg）
   * @returns {Object} - BMI情報
   */
  calculateBMI(height, weight) {
    if (!height || !weight) return null;
    
    const heightM = height / 100;
    const bmi = weight / (heightM * heightM);
    
    let category = '';
    if (bmi < 18.5) category = '低体重';
    else if (bmi < 25) category = '普通体重';
    else if (bmi < 30) category = '肥満1度';
    else category = '肥満2度以上';
    
    return {
      value: Math.round(bmi * 10) / 10,
      category: category,
      healthRisk: bmi >= 25 ? 'やや高リスク' : '標準リスク'
    };
  }

  /**
   * リスクファクターの特定
   * @param {Object} patientData - 患者データ
   * @returns {Array} - リスクファクター配列
   */
  identifyRiskFactors(patientData) {
    if (!patientData) return [];
    
    const riskFactors = [];
    
    // 年齢によるリスク
    if (patientData.age >= 65) {
      riskFactors.push('高齢（65歳以上）');
    } else if (patientData.age >= 40) {
      riskFactors.push('中年期（40歳以上）');
    }
    
    // BMIによるリスク
    const bmi = this.calculateBMI(patientData.height, patientData.weight);
    if (bmi && bmi.value >= 25) {
      riskFactors.push(`肥満傾向（BMI ${bmi.value}）`);
    }
    
    // 既往歴によるリスク
    if (patientData.medicalHistory && patientData.medicalHistory !== '特になし') {
      const history = patientData.medicalHistory.toLowerCase();
      if (history.includes('貧血')) {
        riskFactors.push('貧血の既往');
      }
      if (history.includes('血圧') || history.includes('高血圧')) {
        riskFactors.push('高血圧の既往');
      }
      if (history.includes('糖尿病')) {
        riskFactors.push('糖尿病の既往');
      }
    }
    
    // 家族歴によるリスク
    if (patientData.familyHistory && patientData.familyHistory !== '特になし') {
      const family = patientData.familyHistory.toLowerCase();
      if (family.includes('糖尿病')) {
        riskFactors.push('糖尿病の家族歴');
      }
      if (family.includes('血圧') || family.includes('高血圧')) {
        riskFactors.push('高血圧の家族歴');
      }
      if (family.includes('心疾患') || family.includes('心臓病')) {
        riskFactors.push('心疾患の家族歴');
      }
    }
    
    return riskFactors;
  }

  /**
   * 医療要約用のシステムプロンプト生成
   * @param {Object} patientContext - 患者コンテキスト（RAG用）
   * @returns {string} - システムプロンプト
   */
  generateSummaryPrompt(patientContext = null) {
    let basePrompt = `あなたは経験豊富な医療レポート要約の専門家です。以下の指針に従って医学的エビデンスを要約してください：

【要約の目的】
- 医療従事者および一般患者の理解促進
- 重要な診断・治療情報の整理
- 実用的な医療ガイダンスの提供`;

    // 患者コンテキストがある場合は個人化情報を追加
    if (patientContext) {
      basePrompt += `
- **個別化医療**: 以下の患者情報を考慮した個人化された医療アドバイス`;
    }

    basePrompt += `

【要約形式】
1. **概要** - 文書の主要なテーマと背景`;

    if (patientContext) {
      basePrompt += `
2. **患者プロファイル分析** - 提供された患者情報に基づく個別リスク評価
3. **個別化された医学的所見** - 患者の状況に特化した症状・検査所見の解釈`;
    } else {
      basePrompt += `
2. **主要な医学的所見** - 症状、検査所見、診断の要点`;
    }

    basePrompt += `
${patientContext ? '4' : '3'}. **診断の可能性** - 考えられる疾患とその根拠`;

    if (patientContext) {
      basePrompt += `（患者の既往歴・家族歴を考慮）`;
    }

    basePrompt += `
${patientContext ? '5' : '4'}. **緊急性の評価** - 見逃してはならない重要な診断`;

    if (patientContext) {
      basePrompt += `（患者の年齢・リスクファクターを考慮）`;
    }

    basePrompt += `
${patientContext ? '6' : '5'}. **推奨される検査・対応** - 次のステップとフォローアップ`;

    if (patientContext) {
      basePrompt += `（患者の個別状況に応じた優先順位付け）
7. **個人化された生活指導** - 患者の背景を考慮した具体的な生活改善提案
8. **長期管理計画** - 既往歴・家族歴を踏まえた継続的な健康管理`;
    }

    basePrompt += `
${patientContext ? '9' : '6'}. **要点まとめ** - 実用的な3-5つのポイント

【記述スタイル】
- 日本語で分かりやすく記述
- 専門用語には適切な説明を併記
- 重要度に応じた優先順位付け
- 患者安全を最優先とした推奨事項`;

    if (patientContext) {
      basePrompt += `
- 患者の個別状況に合わせた具体的なアドバイス
- 既往歴・家族歴に基づくリスク評価の明示`;
    }

    basePrompt += `

【注意事項】
- 医学的正確性を保持
- 診断の確定的な表現は避け、可能性として記述
- 緊急性が高い症状は明確に強調
- 必ず医師への相談を推奨`;

    if (patientContext) {
      basePrompt += `
- 患者のプライバシーを尊重し、個人を特定できる情報は使用しない
- 患者の年齢・性別・体格・既往歴を考慮した個別化アドバイス

【患者情報（参考用）】`;

      if (patientContext.structured) {
        const p = patientContext.structured;
        basePrompt += `
- 年齢: ${p.age}歳
- 体格: 身長${p.height}cm、体重${p.weight}kg`;
        
        if (patientContext.bmi) {
          basePrompt += ` (BMI ${patientContext.bmi.value}, ${patientContext.bmi.category})`;
        }
        
        basePrompt += `
- 既往歴: ${p.medicalHistory || '特になし'}
- 家族歴: ${p.familyHistory || '特になし'}`;
        
        if (patientContext.riskFactors && patientContext.riskFactors.length > 0) {
          basePrompt += `
- 特定されたリスクファクター: ${patientContext.riskFactors.join('、')}`;
        }
      }
    }

    return basePrompt;
  }

  /**
   * OpenAI APIを使用してエビデンスを要約
   * @param {string} content - 要約対象のコンテンツ
   * @param {Object} patientContext - 患者コンテキスト（RAG用）
   * @returns {Object} - 要約結果
   */
  async summarizeWithOpenAI(content, patientContext = null) {
    if (!this.client) {
      return this.generateDemoSummary(content, patientContext);
    }

    try {
      const isPersonalized = patientContext !== null;
      console.log(`🤖 ${isPersonalized ? '個人化' : '一般'}OpenAI要約処理を開始...`);
      
      if (isPersonalized && patientContext.structured) {
        console.log(`👤 患者情報を考慮: ${patientContext.structured.age}歳、既往歴「${patientContext.structured.medicalHistory}」`);
      }
      
      const systemPrompt = this.generateSummaryPrompt(patientContext);
      let userPrompt = `以下の医学的エビデンスを要約してください:\n\n${content}`;
      
      if (isPersonalized) {
        userPrompt += `\n\n【重要】上記の患者情報を必ず考慮して、個別化された医療アドバイスを提供してください。`;
      }
      
      const completion = await this.client.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: isPersonalized ? 3000 : 2000, // 個人化レポートはより詳細
        temperature: 0.3 // 医療情報は保守的に
      });

      const summary = completion.choices[0].message.content;
      console.log(`✅ ${isPersonalized ? '個人化' : '一般'}OpenAI要約完了`);
      
      return {
        success: true,
        summary: summary,
        method: isPersonalized ? 'openai-personalized' : 'openai',
        model: 'gpt-3.5-turbo',
        personalized: isPersonalized,
        patientInfo: isPersonalized ? {
          age: patientContext.structured?.age,
          bmi: patientContext.bmi?.value,
          riskFactors: patientContext.riskFactors?.length || 0
        } : null,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('OpenAI要約エラー:', error);
      return this.generateDemoSummary(content, patientContext);
    }
  }

  /**
   * デモモード用の要約生成
   * @param {string} content - 要約対象のコンテンツ
   * @param {Object} patientContext - 患者コンテキスト（RAG用）
   * @returns {Object} - デモ要約結果
   */
  generateDemoSummary(content, patientContext = null) {
    const isPersonalized = patientContext !== null;
    console.log(`🎭 ${isPersonalized ? '個人化' : '一般'}デモモードで要約を生成`);
    
    // コンテンツの基本分析
    const wordCount = content.length;
    const lineCount = content.split('\n').length;
    const hasOSA = content.includes('OSA') || content.includes('睡眠時無呼吸');
    const hasHyperthyroid = content.includes('甲状腺機能亢進');
    const hasPE = content.includes('肺塞栓');
    
    // 患者情報の分析
    let patientInfo = null;
    if (isPersonalized && patientContext && patientContext.structured) {
      patientInfo = patientContext.structured;
      console.log(`👤 患者情報を考慮: ${patientInfo.age}歳、既往歴「${patientInfo.medicalHistory}」、家族歴「${patientInfo.familyHistory}」`);
    }
    
    let demoSummary = isPersonalized ? 
      '# 個人化医学的エビデンス要約レポート（デモ版）' : 
      '# 医学的エビデンス要約レポート（デモ版）';
    
    demoSummary += `

## 概要
本文書は睡眠関連の呼吸障害と心血管系症状に関する医学的エビデンスを包括的に分析したものです。特に中年男性における持続的な頻脈と夜間酸素飽和度低下の症例について、複数の診断可能性を系統的に検討しています。`;

    // 個人化セクションの追加
    if (isPersonalized && patientInfo) {
      demoSummary += `

## 患者プロファイル分析
**対象患者**: ${patientInfo.age}歳`;
      
      if (patientContext.bmi) {
        demoSummary += `、BMI ${patientContext.bmi.value} (${patientContext.bmi.category})`;
      }
      
      demoSummary += `

### 個別リスクファクター
- **年齢**: ${patientInfo.age}歳${patientInfo.age >= 40 ? '（中年期以降のリスク増加）' : '（若年層）'}
- **既往歴**: ${patientInfo.medicalHistory || '特になし'}`;
      
      if (patientInfo.medicalHistory && patientInfo.medicalHistory.includes('貧血')) {
        demoSummary += `（貧血は酸素運搬能力の低下を示唆）`;
      }
      
      demoSummary += `
- **家族歴**: ${patientInfo.familyHistory || '特になし'}`;
      
      if (patientInfo.familyHistory && patientInfo.familyHistory.includes('糖尿病')) {
        demoSummary += `（糖尿病の遺伝的素因を考慮）`;
      }
      
      if (patientContext.bmi && patientContext.bmi.value >= 25) {
        demoSummary += `
- **体格**: BMI ${patientContext.bmi.value}の${patientContext.bmi.category}により、睡眠時無呼吸症のリスクが増加`;
      }
      
      if (patientContext.riskFactors && patientContext.riskFactors.length > 0) {
        demoSummary += `

### 特定されたリスクファクター
${patientContext.riskFactors.map(factor => `- ${factor}`).join('\n')}`;
      }
    }

    demoSummary += `

## ${isPersonalized ? '個別化された' : '主要な'}医学的所見`;
    
    if (isPersonalized && patientInfo) {
      demoSummary += `
この患者（${patientInfo.age}歳）の場合、以下の所見が特に重要です：
- **年齢特異的リスク**: ${patientInfo.age}歳での症状出現は${patientInfo.age >= 40 ? '典型的な年齢層' : '比較的若年での発症'}
- **既往歴との関連**: 貧血の既往は酸素飽和度低下の要因として考慮が必要`;
      
      if (patientContext.bmi && patientContext.bmi.value >= 25) {
        demoSummary += `
- **体格との関連**: BMI ${patientContext.bmi.value}は睡眠時無呼吸症の重要なリスクファクター`;
      }
    } else {
      demoSummary += `
- **患者プロファイル**: BMI 28.4の中年男性
- **主症状**: 持続的な安静時頻脈、夜間酸素飽和度低下
- **検査所見**: 睡眠関連の低酸素血症、交感神経活動亢進の兆候`;
    }

    demoSummary += `

## 診断の可能性${isPersonalized ? '（患者の既往歴・家族歴を考慮）' : ''}
### 高い可能性
1. **閉塞性睡眠時無呼吸症（OSA）** - 最も可能性の高い診断`;
    
    if (isPersonalized && patientContext.bmi && patientContext.bmi.value >= 25) {
      demoSummary += `
   - 患者のBMI ${patientContext.bmi.value}は典型的なリスクファクター`;
    }
    
    demoSummary += `
   - BMI高値、夜間低酸素血症との関連性が強い
   - 交感神経活動亢進による頻脈との整合性

2. **肥満低換気症候群（OHS）** - OSAとの重複の可能性
   - 睡眠関連の低酸素血症を伴う症例で考慮すべき`;

    if (isPersonalized && patientInfo && patientInfo.medicalHistory.includes('貧血')) {
      demoSummary += `

3. **貧血関連の低酸素状態** - 既往歴を考慮した診断
   - 患者の貧血既往歴により酸素運搬能力が低下している可能性`;
    }

    demoSummary += `

### 中程度の可能性
3. **甲状腺機能亢進症** - 頻脈の原因として`;
    
    if (isPersonalized && patientInfo && patientInfo.familyHistory.includes('糖尿病')) {
      demoSummary += `
4. **糖尿病関連合併症** - 家族歴を考慮
   - 糖尿病の家族歴があり、将来的な合併症リスクを念頭に置く必要`;
    }

    demoSummary += `
4. **不安関連の自律神経過活動** - 頻脈の説明は可能

### 見逃してはならない重要な診断
5. **肺塞栓症（PE）** - 急性の頻脈と低酸素血症
6. **急性冠症候群（ACS）** - 心不全合併時の可能性
7. **敗血症** - 全身炎症による症状`;

    if (isPersonalized) {
      demoSummary += `

## 緊急性の評価（患者の年齢・リスクファクターを考慮）
### この患者（${patientInfo.age}歳）に特化した緊急度判定
🚨 **即座に除外すべき疾患**:`;
      
      if (patientInfo.medicalHistory.includes('貧血')) {
        demoSummary += `
- 重篤な貧血の進行（既往歴を考慮）`;
      }
      
      demoSummary += `
- 肺塞栓症: D-ダイマー、胸部画像検査
- 急性冠症候群: ECG、トロポニン検査
- 敗血症: 血液検査、感染症精査

⚠️ **年齢・体格を考慮した早期評価**:
- 睡眠時無呼吸症の確定診断（BMI考慮）
- 甲状腺機能の評価`;
      
      if (patientInfo.familyHistory.includes('糖尿病')) {
        demoSummary += `
- 糖尿病スクリーニング（家族歴考慮）`;
      }
    } else {
      demoSummary += `

## 緊急性の評価
🚨 **即座に除外すべき疾患**:
- 肺塞栓症: D-ダイマー、胸部画像検査
- 急性冠症候群: ECG、トロポニン検査
- 敗血症: 血液検査、感染症精査

⚠️ **早期評価が必要**:
- 睡眠時無呼吸症の確定診断
- 甲状腺機能の評価`;
    }

    demoSummary += `

## 推奨される検査・対応${isPersonalized ? '（患者の個別状況に応じた優先順位付け）' : ''}
### 即座に実施すべき検査
- 心電図（ECG）とホルター心電図
- D-ダイマーと胸部画像検査（PE除外）
- 血液検査（CBC、乳酸値、感染症マーカー）`;
    
    if (isPersonalized && patientInfo.medicalHistory.includes('貧血')) {
      demoSummary += `
- **貧血精査の再評価**（既往歴を考慮した血液検査の詳細化）`;
    }

    demoSummary += `

### 専門的評価
- 夜間オキシメトリーまたは睡眠ポリグラフ検査
- TSHと遊離T4（甲状腺機能評価）
- 動脈血ガス分析（OHS疑いの場合）`;
    
    if (isPersonalized && patientInfo.familyHistory.includes('糖尿病')) {
      demoSummary += `
- **糖尿病スクリーニング**（HbA1c、血糖値測定）`;
    }

    if (isPersonalized) {
      demoSummary += `

## 個人化された生活指導
### この患者に特化した推奨事項`;
      
      if (patientContext.bmi && patientContext.bmi.value >= 25) {
        demoSummary += `
- **体重管理**: 現在のBMI ${patientContext.bmi.value}から適正体重への減量（5-10%の減量でも症状改善が期待）`;
      }
      
      if (patientInfo.age >= 40) {
        demoSummary += `
- **年齢を考慮した運動**: ${patientInfo.age}歳に適した有酸素運動の段階的導入`;
      }
      
      if (patientInfo.medicalHistory.includes('貧血')) {
        demoSummary += `
- **貧血管理**: 鉄分豊富な食事、定期的な血液検査による貧血状態のモニタリング`;
      }
      
      if (patientInfo.familyHistory.includes('糖尿病')) {
        demoSummary += `
- **糖尿病予防**: 家族歴を考慮した生活習慣病予防（食事療法、定期検査）`;
      }

      demoSummary += `

## 長期管理計画（既往歴・家族歴を踏まえた継続的な健康管理）
### 3ヶ月以内の目標
- 睡眠時無呼吸症の確定診断
- 貧血状態の再評価と治療最適化
- 生活習慣改善プログラムの開始

### 6ヶ月-1年の目標`;
      
      if (patientContext.bmi && patientContext.bmi.value >= 25) {
        demoSummary += `
- 体重5-10%減量の達成`;
      }
      
      demoSummary += `
- 睡眠の質の改善評価
- 家族歴リスクに対する予防策の実施

### 長期フォローアップ
- 年1回の包括的健康診断`;
      
      if (patientInfo.familyHistory.includes('糖尿病')) {
        demoSummary += `
- 糖尿病スクリーニングの定期実施`;
      }
      
      demoSummary += `
- 専門医との継続的な連携`;
    }

    demoSummary += `

## 要点まとめ
1. **最優先**: 肺塞栓症・急性冠症候群・敗血症の除外
2. **高可能性**: 閉塞性睡眠時無呼吸症の精査が最重要`;
    
    if (isPersonalized && patientInfo.medicalHistory.includes('貧血')) {
      demoSummary += `
3. **個別配慮**: 貧血既往歴を考慮した酸素飽和度評価`;
    }
    
    demoSummary += `
${isPersonalized ? '4' : '3'}. **系統的評価**: 睡眠歴、身体診察、段階的検査実施
${isPersonalized ? '5' : '4'}. **専門医連携**: 呼吸器内科、循環器内科への紹介検討`;
    
    if (isPersonalized && patientInfo.familyHistory.includes('糖尿病')) {
      demoSummary += `
6. **予防的観点**: 糖尿病家族歴を考慮した長期的な健康管理`;
    }
    
    demoSummary += `
${isPersonalized ? (patientInfo.familyHistory.includes('糖尿病') ? '7' : '6') : '5'}. **患者安全**: 症状悪化時の緊急受診指導

---
**重要**: この要約は医学的助言ではありません。実際の診断・治療は必ず医師にご相談ください。`;

    if (isPersonalized) {
      demoSummary += `
**個人化レポート注意事項**: この分析は提供された患者情報に基づいていますが、実際の医療判断は医師の診察が必要です。`;
    }

    // 統計情報は削除（患者情報から不要）

    return {
      success: true,
      summary: demoSummary,
      method: isPersonalized ? 'demo-personalized' : 'demo',
      model: 'rule-based-analysis',
      personalized: isPersonalized,
      patientInfo: isPersonalized && patientInfo ? {
        age: patientInfo.age,
        bmi: patientContext.bmi?.value,
        riskFactors: patientContext.riskFactors?.length || 0
      } : null,
      timestamp: new Date().toISOString(),
      analysis: {
        wordCount,
        lineCount,
        detectedKeywords: { hasOSA, hasHyperthyroid, hasPE }
      }
    };
  }

  /**
   * レポートをファイルに保存
   * @param {string} content - 保存するコンテンツ
   * @param {Object} metadata - メタデータ
   */
  saveReport(content, metadata = {}) {
    try {
      // メタデータ付きでファイルに保存
      const reportWithMetadata = `<!-- 
レポート生成情報:
- 生成日時: ${metadata.timestamp || new Date().toISOString()}
- 生成方法: ${metadata.method || 'unknown'}
- 使用モデル: ${metadata.model || 'unknown'}
- 成功フラグ: ${metadata.success || false}
-->

${content}`;

      fs.writeFileSync(this.reportFile, reportWithMetadata, 'utf8');
      console.log('📄 レポート保存完了:', this.reportFile);
      
      return {
        success: true,
        filePath: this.reportFile,
        size: reportWithMetadata.length
      };
    } catch (error) {
      console.error('レポート保存エラー:', error);
      throw error;
    }
  }

  /**
   * 既存のレポートを読み込み
   * @returns {Object} - レポート内容とメタデータ
   */
  loadReport() {
    try {
      if (!fs.existsSync(this.reportFile)) {
        return {
          success: false,
          error: 'レポートファイルが存在しません',
          content: null
        };
      }

      const content = fs.readFileSync(this.reportFile, 'utf8');
      const stats = fs.statSync(this.reportFile);
      
      return {
        success: true,
        content: content,
        filePath: this.reportFile,
        size: content.length,
        lastModified: stats.mtime,
        created: stats.birthtime
      };
    } catch (error) {
      console.error('レポート読み込みエラー:', error);
      return {
        success: false,
        error: error.message,
        content: null
      };
    }
  }

  /**
   * 完全なレポート生成処理
   * @returns {Object} - 生成結果
   */
  async generateReport() {
    try {
      console.log('📋 レポート生成処理を開始...');
      
      // 1. OpenEvidenceの読み込み
      const evidenceContent = this.loadOpenEvidence();
      
      // 2. LLMによる要約
      const summaryResult = await this.summarizeWithOpenAI(evidenceContent);
      
      if (!summaryResult.success) {
        throw new Error('要約処理に失敗しました');
      }
      
      // 3. レポートの保存
      const saveResult = this.saveReport(summaryResult.summary, summaryResult);
      
      console.log('✅ レポート生成完了');
      
      return {
        success: true,
        report: summaryResult,
        file: saveResult,
        message: 'レポートが正常に生成されました'
      };
      
    } catch (error) {
      console.error('レポート生成エラー:', error);
      return {
        success: false,
        error: error.message,
        report: null,
        file: null
      };
    }
  }

  /**
   * 個人化レポート生成処理（RAG機能付き）
   * @returns {Object} - 生成結果
   */
  async generatePersonalizedReport() {
    try {
      console.log('👤 個人化レポート生成処理を開始...');
      
      // 1. 患者データの読み込み（RAG用）
      const patientContext = await this.loadPatientData();
      if (!patientContext) {
        console.warn('⚠️  患者データが見つかりません。一般的なレポートを生成します。');
        return await this.generateReport();
      }
      
      // 2. OpenEvidenceの読み込み
      const evidenceContent = this.loadOpenEvidence();
      
      // 3. 患者情報を考慮したLLMによる要約
      const summaryResult = await this.summarizeWithOpenAI(evidenceContent, patientContext);
      
      if (!summaryResult.success) {
        throw new Error('個人化要約処理に失敗しました');
      }
      
      // 4. 個人化レポートの保存
      const personalizedSaveResult = this.savePersonalizedReport(summaryResult.summary, summaryResult);
      
      console.log('✅ 個人化レポート生成完了');
      
      return {
        success: true,
        report: summaryResult,
        file: personalizedSaveResult,
        patientContext: {
          age: patientContext.structured?.age,
          bmi: patientContext.bmi?.value,
          riskFactors: patientContext.riskFactors?.length || 0
        },
        message: '個人化レポートが正常に生成されました'
      };
      
    } catch (error) {
      console.error('個人化レポート生成エラー:', error);
      return {
        success: false,
        error: error.message,
        report: null,
        file: null,
        patientContext: null
      };
    }
  }

  /**
   * 個人化レポートをファイルに保存
   * @param {string} content - 保存するコンテンツ
   * @param {Object} metadata - メタデータ
   */
  savePersonalizedReport(content, metadata = {}) {
    try {
      // 個人化メタデータ付きでファイルに保存
      const reportWithMetadata = `<!-- 
個人化レポート生成情報:
- 生成日時: ${metadata.timestamp || new Date().toISOString()}
- 生成方法: ${metadata.method || 'unknown'}
- 使用モデル: ${metadata.model || 'unknown'}
-->

${content}`;

      fs.writeFileSync(this.personalizedReportFile, reportWithMetadata, 'utf8');
      console.log('📄 個人化レポート保存完了:', this.personalizedReportFile);
      
      return {
        success: true,
        filePath: this.personalizedReportFile,
        size: reportWithMetadata.length,
        personalized: true
      };
    } catch (error) {
      console.error('個人化レポート保存エラー:', error);
      throw error;
    }
  }

  /**
   * 既存の個人化レポートを読み込み
   * @returns {Object} - レポート内容とメタデータ
   */
  loadPersonalizedReport() {
    try {
      if (!fs.existsSync(this.personalizedReportFile)) {
        return {
          success: false,
          error: '個人化レポートファイルが存在しません',
          content: null
        };
      }

      const content = fs.readFileSync(this.personalizedReportFile, 'utf8');
      const stats = fs.statSync(this.personalizedReportFile);
      
      return {
        success: true,
        content: content,
        filePath: this.personalizedReportFile,
        size: content.length,
        lastModified: stats.mtime,
        created: stats.birthtime,
        personalized: true
      };
    } catch (error) {
      console.error('個人化レポート読み込みエラー:', error);
      return {
        success: false,
        error: error.message,
        content: null
      };
    }
  }

  /**
   * 疾患考察レポート生成処理（RAG機能付き - patient.md + openevidenc.md + expression.md）
   * @returns {Object} - 生成結果
   */
  async generateDiseaseReport() {
    try {
      console.log('🩺 疾患考察レポート生成処理を開始...');
      
      // 1. 全データソースの読み込み（RAG用）
      const patientContext = await this.loadPatientData();
      const expressionData = await this.loadExpressionData();
      const evidenceContent = this.loadOpenEvidence();
      
      if (!patientContext) {
        throw new Error('患者データが見つかりません。疾患考察には患者情報が必要です。');
      }
      
      console.log('📊 RAGデータ統合完了:');
      console.log(`- 患者データ: ${patientContext.structured?.age || '不明'}歳`);
      console.log(`- 感情状態: ${expressionData.status}`);
      console.log(`- エビデンス: ${evidenceContent.length}文字`);
      
      // 2. 疾患考察用のコンテキスト構築
      const diseaseContext = {
        patient: patientContext,
        expression: expressionData,
        evidence: evidenceContent
      };
      
      // 3. 疾患考察特化の要約生成
      const summaryResult = await this.summarizeForDiseaseAnalysis(diseaseContext);
      
      if (!summaryResult.success) {
        throw new Error('疾患考察処理に失敗しました');
      }
      
      // 4. 疾患考察レポートの保存
      const saveResult = this.saveDiseaseReport(summaryResult.summary, summaryResult);
      
      console.log('✅ 疾患考察レポート生成完了');
      
      return {
        success: true,
        report: summaryResult,
        file: saveResult,
        context: {
          patientAge: patientContext.structured?.age,
          expressionStatus: expressionData.status,
          riskFactors: patientContext.riskFactors?.length || 0,
          bmi: patientContext.bmi?.value
        },
        message: '疾患考察レポートが正常に生成されました'
      };
      
    } catch (error) {
      console.error('疾患考察レポート生成エラー:', error);
      return {
        success: false,
        error: error.message,
        report: null,
        file: null,
        context: null
      };
    }
  }

  /**
   * 疾患考察特化の要約生成
   * @param {Object} context - 統合されたデータコンテキスト
   * @returns {Object} - 要約結果
   */
  async summarizeForDiseaseAnalysis(context) {
    try {
      const { patient, expression, evidence } = context;
      
      // OpenAI APIが利用できる場合
      if (this.client) {
        const prompt = `以下の患者情報、感情状態、医学的エビデンスを総合的に分析し、今すぐではないが今後発病する可能性のある疾患について考察してください。

## 患者情報
- 年齢: ${patient.structured?.age || '不明'}歳
- BMI: ${patient.bmi?.value || '不明'} (${patient.bmi?.category || '不明'})
- 既往歴: ${patient.structured?.medicalHistory || '特になし'}
- 家族歴: ${patient.structured?.familyHistory || '特になし'}
- リスクファクター: ${patient.riskFactors?.join(', ') || 'なし'}

## 現在の感情状態
${expression.content} (検知時刻: ${expression.timestamp})

## 医学的エビデンス
${evidence}

## 求める分析内容
1. 患者の現在の状態から予測される将来的な疾患リスク
2. 感情状態異常が示唆する潜在的な健康問題
3. 既往歴・家族歴を考慮した長期的な健康リスク
4. 予防可能な疾患とその対策
5. 早期発見が重要な疾患の兆候

日本語で詳細な考察レポートを作成してください。`;

        const completion = await this.client.chat.completions.create({
          model: "gpt-3.5-turbo",
          messages: [
            {
              role: "system",
              content: "あなたは経験豊富な医師です。患者の総合的な情報から将来的な疾患リスクを分析し、予防医学の観点から詳細な考察を行ってください。"
            },
            {
              role: "user",
              content: prompt
            }
          ],
          max_tokens: 2000,
          temperature: 0.3
        });

        const summary = completion.choices[0].message.content;
        
        return {
          success: true,
          summary: summary,
          method: 'openai-disease-analysis',
          model: 'gpt-3.5-turbo',
          timestamp: new Date().toISOString(),
          context: context
        };
      } 
      
      // デモモード: ルールベースの疾患考察
      return this.generateDemoDiseaseAnalysis(context);
      
    } catch (error) {
      console.error('疾患考察要約生成エラー:', error);
      
      // フォールバック: デモモード
      console.log('🔄 フォールバック: デモモードで疾患考察を生成');
      return this.generateDemoDiseaseAnalysis(context);
    }
  }

  /**
   * デモ疾患考察の生成
   * @param {Object} context - データコンテキスト
   * @returns {Object} - 疾患考察結果
   */
  generateDemoDiseaseAnalysis(context) {
    const { patient, expression } = context;
    const patientInfo = patient.structured;
    const age = patientInfo?.age || 40;
    const isAbnormalExpression = expression.status === 'abnormal';
    
    let analysis = `# 疾患考察レポート - 将来的発病リスク分析

## 患者概要
- **年齢**: ${age}歳
- **BMI**: ${patient.bmi?.value || '不明'} (${patient.bmi?.category || '不明'})
- **現在の感情状態**: ${expression.content}
- **既往歴**: ${patientInfo?.medicalHistory || '特になし'}
- **家族歴**: ${patientInfo?.familyHistory || '特になし'}

## 感情状態分析からの考察`;

    if (isAbnormalExpression) {
      analysis += `
⚠️ **異常な感情状態が検知されました**

### 感情異常と関連する潜在的疾患リスク
1. **うつ病・不安障害**
   - 持続的な感情の変動は精神的な疾患の早期兆候の可能性
   - 将来的な発症リスク: 中程度
   - 推奨対策: 早期の精神科受診、ストレス管理

2. **自律神経失調症**
   - 感情の不安定さは自律神経系の異常を示唆
   - 将来的な発症リスク: 高い
   - 推奨対策: 生活リズムの改善、適度な運動

3. **心血管系疾患**
   - 慢性的なストレス状態は心疾患のリスクファクター
   - 将来的な発症リスク: 中程度（年齢・BMI依存）
   - 推奨対策: 定期的な心電図検査、血圧管理`;
    } else {
      analysis += `
✅ **正常な感情状態です**

現在の感情状態は正常範囲内ですが、以下の将来的リスクに注意が必要です。`;
    }

    // 年齢別リスク分析
    analysis += `

## 年齢を考慮した将来的疾患リスク`;

    if (age >= 50) {
      analysis += `
### 高リスク疾患（50歳以上）
1. **生活習慣病**
   - 糖尿病、高血圧、高脂血症
   - 発症予測: 今後10-15年で高い確率
   - 対策: 年次健康診断、食事療法

2. **動脈硬化関連疾患**
   - 心筋梗塞、脳梗塞
   - 発症予測: 今後15-20年で注意が必要
   - 対策: 血管年齢測定、適度な運動`;
    } else if (age >= 40) {
      analysis += `
### 中程度リスク疾患（40歳代）
1. **代謝症候群**
   - 内臓脂肪蓄積、インスリン抵抗性
   - 発症予測: 今後5-10年で要注意
   - 対策: 体重管理、定期的な血液検査

2. **更年期関連症状**（該当する場合）
   - ホルモンバランスの変化
   - 発症予測: 今後5-15年
   - 対策: ホルモン検査、生活習慣の見直し`;
    } else {
      analysis += `
### 将来的注意疾患（若年層）
1. **生活習慣病の素地形成**
   - 現在の生活習慣が将来のリスクを決定
   - 発症予測: 今後20-30年で影響が顕在化
   - 対策: 早期からの健康的な生活習慣の確立`;
    }

    // BMI関連リスク
    if (patient.bmi && patient.bmi.value >= 25) {
      analysis += `

## BMIを考慮した疾患リスク
### 肥満関連疾患（BMI ${patient.bmi.value}）
1. **睡眠時無呼吸症候群**
   - 発症予測: 現在または近い将来
   - 対策: 体重減量、睡眠検査

2. **2型糖尿病**
   - 発症予測: 今後5-10年で高リスク
   - 対策: 血糖値監視、減量プログラム

3. **関節疾患**
   - 膝・腰椎への負担増加
   - 発症予測: 今後10-20年で症状出現
   - 対策: 適度な運動、体重管理`;
    }

    // 既往歴・家族歴関連
    if (patientInfo?.medicalHistory && patientInfo.medicalHistory !== '特になし') {
      analysis += `

## 既往歴からの将来リスク
- **既往歴**: ${patientInfo.medicalHistory}`;
      
      if (patientInfo.medicalHistory.includes('貧血')) {
        analysis += `
- **貧血の進行リスク**: 鉄欠乏の悪化、潜在的な内科的疾患
- **推奨対策**: 定期的な血液検査、鉄分補充、原因精査`;
      }
    }

    if (patientInfo?.familyHistory && patientInfo.familyHistory !== '特になし') {
      analysis += `

## 家族歴からの遺伝的リスク
- **家族歴**: ${patientInfo.familyHistory}`;
      
      if (patientInfo.familyHistory.includes('糖尿病')) {
        analysis += `
- **糖尿病発症リスク**: 遺伝的素因により高リスク
- **推奨対策**: 年1回のHbA1c検査、予防的な生活習慣改善`;
      }
      
      if (patientInfo.familyHistory.includes('高血圧')) {
        analysis += `
- **高血圧発症リスク**: 遺伝的素因により中〜高リスク
- **推奨対策**: 定期的な血圧測定、塩分制限`;
      }
    }

    analysis += `

## 総合的な予防戦略

### 短期目標（1-2年）
- 定期健康診断の受診
- 生活習慣の見直し（食事・運動・睡眠）`;
    
    if (isAbnormalExpression) {
      analysis += `
- 精神的ストレスの管理・軽減`;
    }

    analysis += `

### 中期目標（3-5年）
- 疾患リスクファクターの改善
- 専門医による予防的介入`;
    
    if (patient.bmi && patient.bmi.value >= 25) {
      analysis += `
- 適正体重の達成・維持`;
    }

    analysis += `

### 長期目標（5-10年以上）
- 主要疾患の発症予防
- 健康寿命の延伸
- QOL（生活の質）の維持・向上

## 重要な注意事項
⚠️ このレポートは参考情報です。実際の診断・治療は必ず医師の診察を受けてください。
⚠️ 定期的な健康診断と専門医への相談を強く推奨します。

---
**生成日時**: ${new Date().toLocaleString('ja-JP')}
**データソース**: 患者情報 + 感情状態 + 医学的エビデンス`;

    return {
      success: true,
      summary: analysis,
      method: 'demo-disease-analysis',
      model: 'rule-based-prediction',
      timestamp: new Date().toISOString(),
      context: context,
      riskLevel: isAbnormalExpression ? 'medium-high' : 'standard'
    };
  }

  /**
   * 疾患考察レポートをファイルに保存
   * @param {string} content - 保存するコンテンツ
   * @param {Object} metadata - メタデータ
   */
  saveDiseaseReport(content, metadata = {}) {
    try {
      const reportWithMetadata = `<!-- 
疾患考察レポート生成情報:
- 生成日時: ${metadata.timestamp || new Date().toISOString()}
- 生成方法: ${metadata.method || 'unknown'}
- 使用モデル: ${metadata.model || 'unknown'}
- リスクレベル: ${metadata.riskLevel || 'unknown'}
-->

${content}`;

      fs.writeFileSync(this.diseaseReportFile, reportWithMetadata, 'utf8');
      console.log('🩺 疾患考察レポート保存完了:', this.diseaseReportFile);
      
      return {
        success: true,
        filePath: this.diseaseReportFile,
        size: reportWithMetadata.length,
        type: 'disease-analysis'
      };
    } catch (error) {
      console.error('疾患考察レポート保存エラー:', error);
      throw error;
    }
  }

  /**
   * 既存の疾患考察レポートを読み込み
   * @returns {Object} - レポート内容とメタデータ
   */
  loadDiseaseReport() {
    try {
      if (!fs.existsSync(this.diseaseReportFile)) {
        return {
          success: false,
          error: '疾患考察レポートファイルが存在しません',
          content: null
        };
      }

      const content = fs.readFileSync(this.diseaseReportFile, 'utf8');
      const stats = fs.statSync(this.diseaseReportFile);
      
      return {
        success: true,
        content: content,
        filePath: this.diseaseReportFile,
        size: content.length,
        lastModified: stats.mtime,
        created: stats.birthtime,
        type: 'disease-analysis'
      };
    } catch (error) {
      console.error('疾患考察レポート読み込みエラー:', error);
      return {
        success: false,
        error: error.message,
        content: null
      };
    }
  }

  /**
   * 簡易レポート生成処理（openevidenc.mdのみ使用）
   * @param {boolean} useExpressionData - expression.mdを参考にするかどうか
   * @returns {Object} - 生成結果
   */
  async generateSimpleReport(useExpressionData = false) {
    try {
      console.log('📋 簡易レポート生成処理を開始...');
      
      // 1. OpenEvidenceの読み込み
      const evidenceContent = this.loadOpenEvidence();
      
      // 2. 必要に応じてexpression.mdの状態を取得
      let expressionData = null;
      let patientData = null;
      
      if (useExpressionData) {
        expressionData = await this.loadExpressionData();
        patientData = await this.loadPatientData();
        console.log(`😊 感情状態: ${expressionData.status}`);
        if (patientData) {
          console.log(`👤 患者情報: ${patientData.structured?.age || '不明'}歳`);
        }
      }
      
      // 3. 簡易レポート特化の要約生成
      const summaryResult = await this.summarizeForSimpleReport(evidenceContent, expressionData, patientData);
      
      if (!summaryResult.success) {
        throw new Error('簡易レポート処理に失敗しました');
      }
      
      // 4. レポートの保存
      const saveResult = this.saveReport(summaryResult.summary, summaryResult);
      
      console.log('✅ 簡易レポート生成完了');
      
      return {
        success: true,
        report: summaryResult,
        file: saveResult,
        context: {
          expressionStatus: expressionData?.status || 'normal',
          patientAge: patientData?.structured?.age || null,
          useExpressionData: useExpressionData
        },
        message: '簡易レポートが正常に生成されました'
      };
      
    } catch (error) {
      console.error('簡易レポート生成エラー:', error);
      return {
        success: false,
        error: error.message,
        report: null,
        file: null,
        context: null
      };
    }
  }

  /**
   * 簡易レポート特化の要約生成
   * @param {string} evidenceContent - OpenEvidence.mdの内容
   * @param {Object} expressionData - 感情状態データ（任意）
   * @param {Object} patientData - 患者データ（任意）
   * @returns {Object} - 要約結果
   */
  async summarizeForSimpleReport(evidenceContent, expressionData = null, patientData = null) {
    try {
      // OpenAI APIが利用できる場合
      if (this.client) {
        let prompt = `以下の医学的エビデンス（openevidenc.md）を基に、2部構成のレポートを作成してください。

## 医学的エビデンス
${evidenceContent}`;

        if (expressionData && patientData) {
          prompt += `

## 追加情報
- 患者年齢: ${patientData.structured?.age || '不明'}歳
- 現在の感情状態: ${expressionData.content}
- 既往歴: ${patientData.structured?.medicalHistory || '特になし'}
- 家族歴: ${patientData.structured?.familyHistory || '特になし'}`;
        }

        prompt += `

## 求める内容

### 第1部【一般の方へ】
- 専門知識がない人にもわかりやすく患者の状態を説明
- 発病の可能性がある疾患を簡潔に説明（病名、症状、対策を含む）
- 絵文字を使って親しみやすく記述

### 第2部【医師の方へ】
- 上記エビデンス（openevidenc.md）の内容をそのまま完全に記述
- 専門的な医学情報として提供
- 臨床的考察を含む

日本語で2部構成の詳細なレポートを作成してください。`;

        const completion = await this.client.chat.completions.create({
          model: "gpt-3.5-turbo",
          messages: [
            {
              role: "system",
              content: "あなたは医学研究者です。一般の方向けのわかりやすい説明と、医師向けの専門的な情報の2部構成でレポートを作成してください。"
            },
            {
              role: "user",
              content: prompt
            }
          ],
          max_tokens: 2000,
          temperature: 0.3
        });

        const summary = completion.choices[0].message.content;
        
        return {
          success: true,
          summary: summary,
          method: 'openai-simple-report',
          model: 'gpt-3.5-turbo',
          timestamp: new Date().toISOString(),
          evidenceSource: 'openevidenc.md'
        };
      } 
      
      // デモモード: ルールベースの簡易レポート
      return this.generateDemoSimpleReport(evidenceContent, expressionData, patientData);
      
    } catch (error) {
      console.error('簡易レポート要約生成エラー:', error);
      
      // フォールバック: デモモード
      console.log('🔄 フォールバック: デモモードで簡易レポートを生成');
      return this.generateDemoSimpleReport(evidenceContent, expressionData, patientData);
    }
  }

  /**
   * デモ簡易レポートの生成
   * @param {string} evidenceContent - エビデンス内容
   * @param {Object} expressionData - 感情データ
   * @param {Object} patientData - 患者データ
   * @returns {Object} - 簡易レポート結果
   */
  generateDemoSimpleReport(evidenceContent, expressionData = null, patientData = null) {
    const hasAbnormalExpression = expressionData && expressionData.status === 'abnormal';
    const age = patientData?.structured?.age || 40;
    
    let report = `# 健康状態分析レポート

## 【一般の方へ】わかりやすい健康状態の説明

### あなたの現在の状況`;

    if (expressionData && patientData) {
      report += `
- **年齢**: ${age}歳
- **現在の状態**: ${expressionData.content}
- **これまでの病気**: ${patientData.structured?.medicalHistory || '特になし'}
- **ご家族の病歴**: ${patientData.structured?.familyHistory || '特になし'}`;
    } else {
      report += `
このレポートは、医学的な研究データを基に、将来かかる可能性のある病気について分析したものです。`;
    }

    report += `

### 🏥 将来注意すべき病気について

今回の分析結果から、以下の病気に注意が必要かもしれません：`;

    // エビデンス内容から疾患を抽出
    const hasOSA = evidenceContent.toLowerCase().includes('sleep apnea') || 
                   evidenceContent.includes('睡眠時無呼吸') ||
                   evidenceContent.includes('無呼吸');
    
    const hasCardiac = evidenceContent.toLowerCase().includes('cardiac') ||
                      evidenceContent.includes('心房細動') ||
                      evidenceContent.includes('心疾患');
    
    const hasDiabetes = evidenceContent.toLowerCase().includes('diabetes') ||
                       evidenceContent.includes('糖尿病');

    if (hasOSA) {
      report += `

#### 🫁 睡眠時無呼吸症候群（いびきと息止まりの病気）
**どんな病気？**: 寝ている間に何度も呼吸が止まってしまう病気
**なりやすさ**: かなり高い
**症状**: 
- いびきがうるさい
- 昼間眠くなる
- 疲れが取れない
**対策**: 
- 体重を減らす
- 横向きで寝る
- 病院で検査を受ける`;
    }

    if (hasCardiac) {
      report += `

#### ❤️ 心臓の病気
**どんな病気？**: 心臓の動きが不規則になったり、血管が詰まったりする病気
**なりやすさ**: 中程度`;
      
      if (age >= 40) {
        report += `（${age}歳なので注意が必要）`;
      }
      
      report += `
**症状**: 
- 胸が痛い、苦しい
- 動悸がする
- 息切れしやすい
**対策**: 
- 定期的な運動
- 塩分を控える
- 年1回の心電図検査`;
    }

    if (hasDiabetes) {
      report += `

#### 🍬 糖尿病（血糖値の病気）
**どんな病気？**: 血液中の糖分が多くなりすぎる病気
**なりやすさ**: 中程度`;
      
      if (patientData?.structured?.familyHistory?.includes('糖尿病')) {
        report += `（ご家族に糖尿病の方がいるので要注意）`;
      }
      
      report += `
**症状**: 
- のどが渇く
- トイレが近い
- 疲れやすい
**対策**: 
- 甘いものを控える
- 規則正しい食事
- 定期的な血液検査`;
    }

    // 感情状態に基づく追加分析
    if (hasAbnormalExpression) {
      report += `

#### 🧠 ストレスによる病気
**どんな病気？**: 心の負担が体の病気を引き起こすもの
**なりやすさ**: 中程度
**症状**: 
- 眠れない
- 食欲がない
- イライラしやすい
**対策**: 
- 十分な休息
- 趣味の時間を作る
- 必要に応じてカウンセリング`;
    }

    report += `

### 📅 これからどうすれば良いか

#### 今すぐできること
- 規則正しい生活を心がける
- バランスの良い食事を取る
- 適度な運動をする（1日30分程度の散歩でもOK）`;

    if (patientData?.bmi && patientData.bmi.value >= 25) {
      report += `
- 体重を少し減らす（現在BMI ${patientData.bmi.value}なので、5kg程度の減量を目標に）`;
    }

    report += `

#### 年1回は必ず受けたい検査
- 健康診断（血液検査、心電図など）
- 血圧測定`;
    
    if (hasOSA) {
      report += `
- 睡眠の検査（いびきがひどい場合）`;
    }
    
    if (patientData?.structured?.familyHistory?.includes('糖尿病')) {
      report += `
- 糖尿病の検査（ご家族に糖尿病の方がいるため）`;
    }

    report += `

#### 心配な症状があるときは病院へ
- 胸の痛みや息苦しさ
- 強い疲労感が続く
- いびきがひどくなった
- 体重の急激な変化

### 💡 大切なポイント
- このレポートは「可能性」を示すもので、必ず病気になるわけではありません
- 早めの対策で多くの病気は予防できます
- 気になることがあれば、遠慮なく医師に相談してください

---

## 【医師の方へ】専門的な医学情報

以下は、このレポート作成に使用した医学的エビデンス（openevidenc.md）の全内容です：

### 医学的エビデンス詳細

${evidenceContent}

---

### 分析に使用した患者データ`;

    if (expressionData && patientData) {
      report += `

**患者基本情報:**
- 年齢: ${age}歳
- 感情状態: ${expressionData.content}
- 既往歴: ${patientData.structured?.medicalHistory || '特になし'}
- 家族歴: ${patientData.structured?.familyHistory || '特になし'}`;
      
      if (patientData.bmi) {
        report += `
- BMI: ${patientData.bmi.value} (${patientData.bmi.category})`;
      }
    }

    report += `

### 臨床的考察
このレポートは、上記エビデンスと患者データを統合分析した結果に基づいています。
個別の臨床判断については、追加的な検査や専門的評価が必要な場合があります。

---
**レポート生成日時**: ${new Date().toLocaleString('ja-JP')}
**分析手法**: エビデンスベース医学的評価
**データソース**: openevidenc.md`;
    
    if (expressionData) {
      report += ` + expression.md`;
    }
    if (patientData) {
      report += ` + patient.md`;
    }

    return {
      success: true,
      summary: report,
      method: 'demo-simple-report',
      model: 'rule-based-evidence-analysis',
      timestamp: new Date().toISOString(),
      evidenceSource: 'openevidenc.md',
      riskLevel: hasAbnormalExpression ? 'medium-high' : 'standard'
    };
  }

  /**
   * 統合レポート生成（個人化・疾患考察・簡易を一つに統合）
   * 要件：一般向け説明 + openevidenc.mdの全内容記述
   * @param {boolean} useExpressionData - 感情データを使用するか
   * @returns {Object} - 統合レポート生成結果
   */
  async generateUnifiedReport(useExpressionData = false) {
    try {
      console.log('🎯 統合レポート生成処理を開始...');

      // 1. 必要なデータを読み込み
      const evidenceContent = this.loadOpenEvidence();
      const parsedEvidence = await OpenEvidencManager.loadEvidence();
      const patientData = await this.loadPatientData();
      
      let expressionData = null;
      if (useExpressionData) {
        try {
          expressionData = await ExpressionManager.loadExpressionData();
          console.log(`😊 感情状態データ読み込み完了: ${expressionData?.status || 'unknown'}`);
          if (expressionData?.content) {
            console.log(`- 内容: ${expressionData.content}`);
          }
        } catch (error) {
          console.log('⚠️ 感情状態データが見つかりません（オプション機能のためそのまま継続）');
        }
      }

      // 2. OpenAI APIまたはデモモードでレポート生成
      let reportResult;
      if (this.client) {
        try {
          console.log('🤖 統合OpenAI要約処理を開始...');
          reportResult = await this.generateUnifiedSummaryWithOpenAI(evidenceContent, expressionData, patientData, parsedEvidence);
        } catch (error) {
          console.error('統合OpenAI要約エラー:', error);
          console.log('🎭 統合デモモードで要約を生成');
          reportResult = this.generateUnifiedDemoReport(evidenceContent, expressionData, patientData, parsedEvidence);
        }
      } else {
        console.log('🎭 統合デモモードで要約を生成');
        reportResult = this.generateUnifiedDemoReport(evidenceContent, expressionData, patientData, parsedEvidence);
      }

      if (!reportResult.success) {
        throw new Error('統合レポート要約生成に失敗しました');
      }

      // 3. レポートをファイルに保存
      const saveResult = this.saveReport(reportResult.summary, {
        timestamp: reportResult.timestamp,
        method: reportResult.method,
        model: reportResult.model,
        type: 'unified-report'
      });

      console.log('✅ 統合レポート生成完了');

      return {
        success: true,
        message: '統合レポートが正常に生成されました',
        report: {
          method: reportResult.method,
          model: reportResult.model,
          timestamp: reportResult.timestamp,
          evidenceSource: 'openevidenc.md',
          type: 'unified-report'
        },
        file: saveResult,
        context: {
          expressionStatus: expressionData?.status || 'unknown',
          patientAge: patientData?.structured?.age || null,
          useExpressionData: useExpressionData,
          hasPatientData: !!patientData
        }
      };

    } catch (error) {
      console.error('統合レポート生成エラー:', error);
      return {
        success: false,
        error: error.message,
        message: '統合レポート生成中にエラーが発生しました'
      };
    }
  }

  /**
   * OpenAI APIを使用した統合レポート要約生成
   * @param {string} evidenceContent - エビデンス内容
   * @param {Object} expressionData - 感情データ
   * @param {Object} patientData - 患者データ
   * @param {Object} parsedEvidence - パースされたエビデンスデータ
   * @returns {Object} - 要約結果
   */
  async generateUnifiedSummaryWithOpenAI(evidenceContent, expressionData = null, patientData = null, parsedEvidence = null) {
    try {
      let prompt = `以下の医学的エビデンスと患者情報から健康状態分析レポートを作成してください。

## 医学的エビデンス（openevidenc.md）
${evidenceContent}

## 患者情報`;

      if (patientData?.structured) {
        const patient = patientData.structured;
        prompt += `
- 年齢: ${patient.age}歳
- 既往歴: ${patient.medicalHistory || '特になし'}
- 家族歴: ${patient.familyHistory || '特になし'}`;
        
        if (patientData.bmi) {
          prompt += `
- BMI: ${patientData.bmi.value} (${patientData.bmi.category})`;
        }
      } else {
        prompt += `
患者データが不完全ですが、エビデンスに基づいた一般的なレポートを作成してください。`;
      }

      if (expressionData) {
        prompt += `

## 感情状態データ
- 状態: ${expressionData.status}
- 詳細: ${expressionData.content}`;
      }

      prompt += `

## 求める内容

以下の2部構成で詳細なレポートを作成してください：

### 第1部【一般の方へ】わかりやすい健康状態の説明
- 専門知識がない人にもわかりやすく患者の状態を説明
- 発病の可能性がある疾患を簡潔に説明（病名、症状、対策を含む）
- 予防法や生活改善のアドバイス
- 絵文字を使って親しみやすく記述

### 第2部【医師の方へ】専門的な医学情報
- 上記エビデンス（openevidenc.md）の内容を**完全に**そのまま記述
- 患者データとの関連性について臨床的考察
- 判断根拠として、以下の参考文献リストを必ず含めてください。`;
      
      if (parsedEvidence && parsedEvidence.evidence) {
        const allReferences = parsedEvidence.evidence.flatMap(e => e.references || []);
        if (allReferences.length > 0) {
            prompt += `

### 参考文献
${[...new Set(allReferences)].join('\n')}`;
        }
      }

      prompt += `

日本語で2部構成の詳細なレポートを作成してください。特に第2部では、エビデンスの内容を省略せずに全て記載することが重要です。`;

      const completion = await this.client.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "あなたは医学研究者です。一般の方向けのわかりやすい説明と、医師向けの専門的な情報（エビデンス全文含む）の2部構成でレポートを作成してください。"
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 3000,
        temperature: 0.3
      });

      const summary = completion.choices[0].message.content;
      
      return {
        success: true,
        summary: summary,
        method: 'openai-unified-report',
        model: 'gpt-3.5-turbo',
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      console.error('統合OpenAI要約エラー:', error);
      throw error;
    }
  }

  /**
   * デモ統合レポートの生成（openevidenc.mdの全内容を含む）
   * @param {string} evidenceContent - エビデンス内容
   * @param {Object} expressionData - 感情データ
   * @param {Object} patientData - 患者データ
   * @param {Object} parsedEvidence - パースされたエビデンスデータ
   * @returns {Object} - 統合レポート結果
   */
  generateUnifiedDemoReport(evidenceContent, expressionData = null, patientData = null, parsedEvidence = null) {
    const hasAbnormalExpression = expressionData && expressionData.status === 'abnormal';
    const age = patientData?.structured?.age || 50;
    
    let report = 
`# 健康状態分析レポート

## 【一般の方へ】わかりやすい健康状態の説明

### あなたの現在の状況`;

    if (expressionData && patientData) {
      report += 
`- **年齢**: ${age}歳
- **現在の状態**: ${expressionData.content}
- **これまでの病気**: ${patientData.structured?.medicalHistory || '特になし'}
- **ご家族の病歴**: ${patientData.structured?.familyHistory || '特になし'}`;
    } else {
      report += 
`このレポートは、最新の医学的研究データを基に、将来かかる可能性のある病気について分析したものです。`;
    }

    report += 
`

### 🏥 将来注意すべき病気について

今回の分析結果から、以下の病気に注意が必要かもしれません：`;

    // エビデンス内容から主要疾患を抽出して説明
    const hasOSA = evidenceContent.toLowerCase().includes('sleep apnea') || 
                   evidenceContent.includes('睡眠時無呼吸') ||
                   evidenceContent.includes('無呼吸');
    
    const hasCardiac = evidenceContent.toLowerCase().includes('cardiac') ||
                      evidenceContent.includes('心房細動') ||
                      evidenceContent.includes('心疾患') ||
                      evidenceContent.includes('心不全');
    
    const hasPulmonary = evidenceContent.toLowerCase().includes('pulmonary') ||
                        evidenceContent.includes('肺塞栓') ||
                        evidenceContent.includes('肺疾患');

    const hasThyroid = evidenceContent.toLowerCase().includes('thyroid') ||
                      evidenceContent.includes('甲状腺');

    if (hasOSA) {
      report += 
`

#### 🫁 睡眠時無呼吸症候群（いびきと息止まりの病気）
**どんな病気？**: 寝ている間に何度も呼吸が止まってしまう病気
**なりやすさ**: かなり高い
**症状**: 
- いびきがうるさい
- 昼間眠くなる
- 疲れが取れない
- 朝起きた時に頭痛がする
**対策**: 
- 体重を減らす
- 横向きで寝る
- アルコールを控える
- 病院で睡眠検査を受ける`;
    }

    if (hasCardiac) {
      report += 
`

#### ❤️ 心臓の病気（不整脈・心不全など）
**どんな病気？**: 心臓の動きが不規則になったり、ポンプ機能が低下する病気
**なりやすさ**: 中程度`;
      
      if (age >= 40) {
        report += `（${age}歳なので注意が必要）`;
      }
      
      report += `
**症状**: 
- 胸が痛い、苦しい
- 動悸がする
- 息切れしやすい
- 足がむくむ
**対策**: 
- 定期的な運動
- 塩分を控える
- 年1回の心電図検査
- ストレス管理`;
    }

    if (hasPulmonary) {
      report += 
`

#### 🫁 肺の病気（肺塞栓症など）
**どんな病気？**: 血管が詰まったり、肺の機能が低下する病気
**なりやすさ**: 低～中程度
**症状**: 
- 急な息切れ
- 胸の痛み
- 咳が出る
**対策**: 
- 長時間の座位を避ける
- 適度な運動
- 禁煙
- 定期的な胸部レントゲン検査`;
    }

    if (hasThyroid) {
      report += 
`

#### 🦋 甲状腺の病気
**どんな病気？**: 甲状腺ホルモンのバランスが崩れる病気
**なりやすさ**: 中程度
**症状**: 
- 動悸がする
- 体重の変化
- 疲れやすい
- 汗をかきやすい
**対策**: 
- 定期的な血液検査
- ストレス管理
- バランスの良い食事`;
    }

    // 感情状態に基づく追加分析
    if (hasAbnormalExpression) {
      report += 
`

#### 🧠 ストレス関連の病気
**どんな病気？**: 心の負担が体の病気を引き起こすもの
**なりやすさ**: 中程度（現在の感情状態を考慮）
**症状**: 
- 眠れない
- 食欲がない
- イライラしやすい
- 集中力の低下
**対策**: 
- 十分な休息
- 趣味の時間を作る
- 適度な運動
- 必要に応じてカウンセリング`;
    }

    report += 
`

### 📅 これからどうすれば良いか

#### 今すぐできること
- 規則正しい生活を心がける
- バランスの良い食事を取る
- 適度な運動をする（1日30分程度の散歩でもOK）
- 禁煙・禁酒（もしくは適量）`;

    if (patientData?.bmi && patientData.bmi.value >= 25) {
      report += `
- 体重を少し減らす（現在BMI ${patientData.bmi.value}なので、5kg程度の減量を目標に）`;
    }

    report += 
`

#### 年1回は必ず受けたい検査
- 健康診断（血液検査、心電図など）
- 血圧測定
- 胸部レントゲン`;
    
    if (hasOSA) {
      report += `
- 睡眠の検査（いびきがひどい場合）`;
    }
    
    if (patientData?.structured?.familyHistory?.includes('糖尿病')) {
      report += `
- 糖尿病の検査（ご家族に糖尿病の方がいるため）`;
    }

    if (hasThyroid) {
      report += `
- 甲状腺機能検査（TSH、FT4など）`;
    }

    report += `

#### 心配な症状があるときは病院へ
- 胸の痛みや息苦しさ
- 強い疲労感が続く
- いびきがひどくなった
- 体重の急激な変化
- 動悸が続く
- 発熱や咳が長引く

### 💡 大切なポイント
- このレポートは「可能性」を示すもので、必ず病気になるわけではありません
- 早めの対策で多くの病気は予防できます
- 気になることがあれば、遠慮なく医師に相談してください
- 定期的な健康診断が最も重要な予防策です

---

## 【医師の方へ】専門的な医学情報

以下は、このレポート作成に使用した医学的エビデンス（openevidenc.md）の**全内容**です：

### 医学的エビデンス詳細

${evidenceContent}

---

### 分析に使用した患者データ`;

    if (expressionData && patientData) {
      report += `

**患者基本情報:**
- 年齢: ${age}歳
- 感情状態: ${expressionData.content}
- 既往歴: ${patientData.structured?.medicalHistory || '特になし'}
- 家族歴: ${patientData.structured?.familyHistory || '特になし'}`;
      
      if (patientData.bmi) {
        report += `
- BMI: ${patientData.bmi.value} (${patientData.bmi.category})`;
      }
    } else {
      report += `

**患者基本情報:**
- 患者データは限定的ですが、エビデンスベースの一般的な分析を実施`;
    }

    report += `

### 臨床的考察
このレポートは、上記エビデンスと利用可能な患者データを統合分析した結果に基づいています。
上記のopenevidenc.mdに記載された医学的エビデンスを参考に、患者の年齢、既往歴、家族歴を考慮した個別化分析を実施しました。
個別の臨床判断については、追加的な検査や専門的評価が必要な場合があります。`;

    if (parsedEvidence && parsedEvidence.evidence) {
      const allReferences = parsedEvidence.evidence.flatMap(e => e.references || []);
      if (allReferences.length > 0) {
          report += `

### 参考文献
${[...new Set(allReferences)].join('\n')}`;
      }
    }

    report += `

### 推奨される追加検査・評価
エビデンスに基づき、以下の検査・評価を推奨します：
- 基本的な血液検査（CBC、生化学、甲状腺機能）
- 心電図・心エコー検査
- 胸部画像検査
- 睡眠時無呼吸症候群のスクリーニング
- 必要に応じて専門医への紹介

---
**レポート生成日時**: ${new Date().toLocaleString('ja-JP')}
**分析手法**: エビデンスベース統合医学的評価
**データソース**: openevidenc.md（全文）`;
    
    if (expressionData) {
      report += ` + expression.md`;
    }
    if (patientData) {
      report += ` + patient.md`;
    }

    return {
      success: true,
      summary: report,
      method: 'demo-unified-report',
      model: 'rule-based-evidence-analysis',
      timestamp: new Date().toISOString(),
      evidenceSource: 'openevidenc.md-complete',
      riskLevel: hasAbnormalExpression ? 'medium-high' : 'standard'
    };
  }
}

module.exports = ReportGenerator;