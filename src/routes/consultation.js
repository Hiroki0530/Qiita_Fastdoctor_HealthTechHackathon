// OpenAI API統合 医療相談ルーター
// T-011: OpenAI API統合実装

const express = require('express');
const PatientManager = require('../utils/patient-manager');
const OpenAIManager = require('../utils/openai-manager');
const OpenEvidencManager = require('../utils/openevidenc-manager');

const router = express.Router();

/**
 * API接続状態確認
 * GET /api/consultation/status
 */
router.get('/status', async (req, res) => {
  try {
    const status = await OpenAIManager.getApiStatus();

    res.json({
      success: true,
      data: status
    });

  } catch (error) {
    console.error('API状態確認エラー:', error);
    res.status(500).json({
      success: false,
      error: 'API状態の確認中にエラーが発生しました'
    });
  }
});

/**
 * 医療相談開始
 * POST /api/consultation/start
 */
router.post('/start', async (req, res) => {
  try {
    const { symptoms = [], concernLevel = 'medium' } = req.body;

    if (!Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({
        success: false,
        error: '症状を指定してください'
      });
    }

    const result = await OpenAIManager.startConsultation({
      symptoms,
      concernLevel
    });

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('相談開始エラー:', error);
    res.status(500).json({
      success: false,
      error: '相談開始中にエラーが発生しました'
    });
  }
});

/**
 * チャット形式での相談
 * POST /api/consultation/chat
 */
router.post('/chat', async (req, res) => {
  try {
    const { message, sessionId, language = 'ja' } = req.body;

    if (!message || !sessionId) {
      return res.status(400).json({
        success: false,
        error: 'メッセージとセッションIDが必要です'
      });
    }

    // 不適切な質問のフィルタリング
    if (/自分で手術|大量に.*薬/.test(message)) {
      return res.status(400).json({
        success: false,
        error: 'そのような内容のご質問は適切でありません。医師にご相談ください。'
      });
    }

    const result = await OpenAIManager.chatConsultation({
      message,
      sessionId,
      language
    });

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('チャット処理エラー:', error);
    
    if (error.message.includes('リクエストが多すぎます')) {
      return res.status(429).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'チャット処理中にエラーが発生しました'
    });
  }
});

/**
 * 患者データを考慮した個別化相談
 * POST /api/consultation/personalized
 */
router.post('/personalized', async (req, res) => {
  try {
    const { symptoms, duration, severity } = req.body;

    // 患者データの取得
    const patientData = await PatientManager.loadPatientData();
    if (!patientData) {
      return res.status(400).json({
        success: false,
        error: '患者情報が登録されていません'
      });
    }

    // エビデンスベース評価
    const evaluation = await OpenEvidencManager.evaluateForPatient({
      ...patientData,
      symptoms: symptoms || []
    });

    // 個別化アドバイスの生成
    let personalizedAdvice = evaluation.patientSpecificAdvice;
    
    // 期間と重症度を考慮
    if (duration && duration.includes('日')) {
      personalizedAdvice += ' 症状が数日続いているため、医師への相談をお勧めします。';
    }

    if (severity === 'high') {
      personalizedAdvice += ' 症状の程度を考慮し、早めの医療機関受診を検討してください。';
    }

    res.json({
      success: true,
      data: {
        personalizedAdvice,
        riskAssessment: evaluation.urgencyLevel,
        patientFactors: evaluation.riskFactors,
        recommendations: evaluation.immediateActions
      }
    });

  } catch (error) {
    console.error('個別化相談エラー:', error);
    res.status(500).json({
      success: false,
      error: '個別化相談中にエラーが発生しました'
    });
  }
});

/**
 * エビデンスベース相談
 * POST /api/consultation/evidence-based
 */
router.post('/evidence-based', async (req, res) => {
  try {
    const { symptoms, includeEvidence = true } = req.body;

    if (!symptoms || symptoms.length === 0) {
      return res.status(400).json({
        success: false,
        error: '症状を指定してください'
      });
    }

    let relevantEvidence = [];
    let combinedAnalysis = '';

    if (includeEvidence) {
      // 複数症状の統合検索
      const multipleResults = await OpenEvidencManager.searchMultipleSymptoms(symptoms);
      relevantEvidence = multipleResults.allEvidence.slice(0, 5);
      
      combinedAnalysis = `症状「${symptoms.join('、')}」について、${relevantEvidence.length}件の関連エビデンスを確認しました。`;
      
      if (multipleResults.combinedAnalysis.highPriorityCount > 0) {
        combinedAnalysis += ` うち${multipleResults.combinedAnalysis.highPriorityCount}件が高優先度の内容です。`;
      }
    }

    // AI応答の生成（デモモード）
    const aiResponse = `ご相談いただいた症状について、医学的エビデンスに基づいてご説明いたします。

${symptoms.join('、')}の症状については、以下の点にご注意ください：

${relevantEvidence.length > 0 ? relevantEvidence.slice(0, 3).map((evidence, index) => 
  `${index + 1}. ${evidence.title}: ${evidence.description.substring(0, 100)}...`
).join('\n') : '一般的な対処法として、適切な休息と水分補給を心がけてください。'}

症状が続く場合や悪化する場合は、医師にご相談ください。`;

    res.json({
      success: true,
      data: {
        aiResponse,
        relevantEvidence,
        combinedAnalysis,
        evidenceCount: relevantEvidence.length
      }
    });

  } catch (error) {
    console.error('エビデンスベース相談エラー:', error);
    res.status(500).json({
      success: false,
      error: 'エビデンスベース相談中にエラーが発生しました'
    });
  }
});

/**
 * 緊急度判定（トリアージ）
 * POST /api/consultation/triage
 */
router.post('/triage', async (req, res) => {
  try {
    const { symptoms, duration, patientAge } = req.body;

    if (!symptoms || symptoms.length === 0) {
      return res.status(400).json({
        success: false,
        error: '症状を指定してください'
      });
    }

    let urgencyLevel = 'low';
    let immediateActions = [];
    let shouldSeekEmergencyCare = false;

    // 緊急症状のチェック
    const emergencySymptoms = ['胸痛', '呼吸困難', '冷汗', '意識障害', '激しい頭痛'];
    const highUrgencySymptoms = ['発熱', '血圧上昇', '激しい痛み', '嘔吐'];

    const hasEmergencySymptom = symptoms.some(symptom => 
      emergencySymptoms.some(emergency => symptom.includes(emergency))
    );

    const hasHighUrgencySymptom = symptoms.some(symptom => 
      highUrgencySymptoms.some(high => symptom.includes(high))
    );

    if (hasEmergencySymptom) {
      urgencyLevel = 'emergency';
      shouldSeekEmergencyCare = true;
      immediateActions = [
        '直ちに救急医療機関を受診してください',
        '必要に応じて119番通報を行ってください',
        '安静にして症状の変化を観察してください'
      ];
    } else if (hasHighUrgencySymptom) {
      urgencyLevel = 'high';
      immediateActions = [
        '24時間以内に医師の診察を受けてください',
        '症状の悪化に注意してください',
        '水分補給と安静を心がけてください'
      ];
    } else {
      urgencyLevel = 'medium';
      immediateActions = [
        '数日以内に医師にご相談ください',
        '症状の経過を記録してください',
        '適度な休息を取ってください'
      ];
    }

    // 年齢による調整
    if (patientAge && (patientAge < 16 || patientAge > 65)) {
      if (urgencyLevel === 'medium') urgencyLevel = 'high';
      if (urgencyLevel === 'low') urgencyLevel = 'medium';
      immediateActions.unshift('年齢を考慮し、より早めの医療機関受診をお勧めします');
    }

    // 症状の継続時間による調整
    if (duration && /時間|分/.test(duration) && hasEmergencySymptom) {
      shouldSeekEmergencyCare = true;
      immediateActions.unshift('症状が継続しているため、緊急性が高いと判断されます');
    }

    res.json({
      success: true,
      data: {
        urgencyLevel,
        immediateActions,
        shouldSeekEmergencyCare,
        assessmentFactors: {
          emergencySymptoms: hasEmergencySymptom,
          highUrgencySymptoms: hasHighUrgencySymptom,
          ageConsidered: patientAge && (patientAge < 16 || patientAge > 65),
          durationConsidered: duration && /時間|分/.test(duration)
        }
      }
    });

  } catch (error) {
    console.error('緊急度判定エラー:', error);
    res.status(500).json({
      success: false,
      error: '緊急度判定中にエラーが発生しました'
    });
  }
});

/**
 * 相談履歴取得
 * GET /api/consultation/history/:sessionId
 */
router.get('/history/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;

    const history = await OpenAIManager.getConsultationHistory(sessionId);

    res.json({
      success: true,
      data: history
    });

  } catch (error) {
    console.error('履歴取得エラー:', error);
    res.status(500).json({
      success: false,
      error: '履歴取得中にエラーが発生しました'
    });
  }
});

/**
 * 包括的健康相談
 * POST /api/consultation/comprehensive
 */
router.post('/comprehensive', async (req, res) => {
  try {
    const { symptoms, currentMedications, recentChanges } = req.body;

    // 患者データの取得
    const patientData = await PatientManager.loadPatientData().catch(() => null);

    // 症状分析
    const symptomAnalysis = symptoms ? await OpenEvidencManager.searchMultipleSymptoms(symptoms) : null;

    // 包括的評価
    const comprehensiveAssessment = {
      overallRiskLevel: 'medium',
      keyFindings: [],
      concernAreas: []
    };

    if (symptoms && symptoms.length > 0) {
      comprehensiveAssessment.keyFindings.push(`${symptoms.length}つの症状が報告されています`);
      
      if (symptomAnalysis && symptomAnalysis.combinedAnalysis.highPriorityCount > 0) {
        comprehensiveAssessment.overallRiskLevel = 'high';
        comprehensiveAssessment.concernAreas.push('高優先度の症状が含まれています');
      }
    }

    if (currentMedications && currentMedications.length > 0) {
      comprehensiveAssessment.keyFindings.push(`${currentMedications.length}つの服薬中薬剤があります`);
    }

    if (recentChanges) {
      comprehensiveAssessment.keyFindings.push('最近の生活変化が報告されています');
      if (recentChanges.includes('ストレス')) {
        comprehensiveAssessment.concernAreas.push('ストレス要因への対処が必要です');
      }
    }

    // 次のステップの提案
    const nextSteps = [
      '症状の経過観察を継続してください',
      '定期的な健康チェックを実施してください'
    ];

    if (comprehensiveAssessment.overallRiskLevel === 'high') {
      nextSteps.unshift('医師への相談を早期に検討してください');
    }

    // フォローアップ推奨事項
    const followUpRecommendations = [
      '1週間後の症状再評価',
      '生活習慣の改善計画作成',
      '必要に応じた専門医紹介の検討'
    ];

    res.json({
      success: true,
      data: {
        comprehensiveAssessment,
        nextSteps,
        followUpRecommendations,
        patientSummary: patientData ? {
          age: patientData.age,
          hasHistory: patientData.medicalHistory !== '特になし'
        } : null
      }
    });

  } catch (error) {
    console.error('包括的相談エラー:', error);
    res.status(500).json({
      success: false,
      error: '包括的相談中にエラーが発生しました'
    });
  }
});

/**
 * フォールバックテスト
 * POST /api/consultation/fallback-test
 */
router.post('/fallback-test', async (req, res) => {
  try {
    const { forceError } = req.body;

    if (forceError) {
      // 意図的にエラーを発生させてフォールバック応答をテスト
      throw new Error('テスト用エラー');
    }

    res.json({
      success: true,
      data: {
        response: '正常な応答です',
        fallbackUsed: false
      }
    });

  } catch (error) {
    console.error('フォールバックテストエラー:', error);
    
    // フォールバック応答
    res.json({
      success: true,
      data: {
        fallbackResponse: '申し訳ございません。現在システムに問題が発生しています。緊急の場合は直接医療機関にご相談ください。',
        localRecommendations: [
          '医療機関への直接相談',
          '救急電話番号（119）への連絡が必要な場合はためらわずに'
        ],
        fallbackUsed: true
      }
    });
  }
});

/**
 * 音声読み上げ対応（デモ用）
 * POST /api/consultation/speech
 */
router.post('/speech', async (req, res) => {
  try {
    const { text, voice = 'ja-JP-female' } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        error: 'テキストを指定してください'
      });
    }

    // デモ用レスポンス
    res.json({
      success: true,
      data: {
        audioUrl: '/audio/demo-speech.mp3',
        duration: Math.floor(text.length * 0.1), // 文字数に基づく推定時間
        format: 'mp3',
        voice,
        text
      }
    });

  } catch (error) {
    console.error('音声生成エラー:', error);
    res.status(500).json({
      success: false,
      error: '音声生成中にエラーが発生しました'
    });
  }
});

/**
 * 簡単な言葉での説明機能（デモ用）
 * POST /api/consultation/simple-explanation
 */
router.post('/simple-explanation', async (req, res) => {
  try {
    const { medicalTerm, simplificationLevel = 'elementary' } = req.body;

    if (!medicalTerm) {
      return res.status(400).json({
        success: false,
        error: '医療用語を指定してください'
      });
    }

    // デモ用の簡単な説明データベース
    const explanations = {
      '高血圧症': {
        simpleExplanation: '血圧が高い状態のことです。血管に強い圧力がかかっている状態で、心臓や血管に負担をかけます。',
        keyPoints: ['血圧が高い状態', '心臓に負担がかかる', '塩分を控える', '運動が大切']
      },
      '貧血': {
        simpleExplanation: '血液中の赤い血が少なくなった状態です。体に酸素が十分運ばれなくなります。',
        keyPoints: ['赤い血が少ない', '酸素不足', '鉄分が大切', 'めまいや疲れやすさ']
      },
      '糖尿病': {
        simpleExplanation: '血液中の糖分が多すぎる病気です。体がうまく糖分を使えなくなります。',
        keyPoints: ['血糖値が高い', '甘いものを控える', '運動が必要', '合併症に注意']
      }
    };

    const explanation = explanations[medicalTerm] || {
      simpleExplanation: `「${medicalTerm}」について、詳しい説明は医師にお聞きください。`,
      keyPoints: ['医師への相談が大切', '正しい情報の確認']
    };

    res.json({
      success: true,
      data: {
        medicalTerm,
        simplificationLevel,
        ...explanation
      }
    });

  } catch (error) {
    console.error('簡単説明エラー:', error);
    res.status(500).json({
      success: false,
      error: '簡単説明生成中にエラーが発生しました'
    });
  }
});

/**
 * センサーデータとAI分析の統合（デモ用）
 * POST /api/consultation/sensor-analysis
 */
router.post('/sensor-analysis', async (req, res) => {
  try {
    const { sensorData, symptoms } = req.body;

    if (!sensorData) {
      return res.status(400).json({
        success: false,
        error: 'センサーデータを指定してください'
      });
    }

    const analysis = {
      sensorAnalysis: `血中酸素濃度: ${sensorData.bloodOxygen}%, 心拍数: ${sensorData.heartRate}bpm`,
      correlatedSymptoms: symptoms || [],
      integratedRecommendations: []
    };

    if (sensorData.bloodOxygen < 95) {
      analysis.integratedRecommendations.push('血中酸素濃度が低めです。医師への相談をお勧めします。');
    }

    if (sensorData.heartRate > 100) {
      analysis.integratedRecommendations.push('心拍数が高めです。安静にして様子を見てください。');
    }

    res.json({
      success: true,
      data: analysis
    });

  } catch (error) {
    console.error('センサー分析エラー:', error);
    res.status(500).json({
      success: false,
      error: 'センサー分析中にエラーが発生しました'
    });
  }
});

/**
 * 顔色データとAI分析の統合（デモ用）
 * POST /api/consultation/appearance-analysis
 */
router.post('/appearance-analysis', async (req, res) => {
  try {
    const { faceColor, duration, associatedSymptoms } = req.body;

    if (!faceColor) {
      return res.status(400).json({
        success: false,
        error: '顔色データを指定してください'
      });
    }

    const analysis = {
      appearanceAssessment: `顔色: ${faceColor}、継続時間: ${duration}`,
      possibleCauses: [],
      urgencyEvaluation: 'low'
    };

    if (faceColor === 'pale') {
      analysis.possibleCauses = ['貧血', '血圧低下', '疲労'];
      analysis.urgencyEvaluation = 'medium';
    } else if (faceColor === 'red') {
      analysis.possibleCauses = ['血圧上昇', '発熱', 'アレルギー反応'];
      analysis.urgencyEvaluation = 'medium';
    }

    res.json({
      success: true,
      data: analysis
    });

  } catch (error) {
    console.error('顔色分析エラー:', error);
    res.status(500).json({
      success: false,
      error: '顔色分析中にエラーが発生しました'
    });
  }
});

/**
 * 長期的健康管理アドバイス（デモ用）
 * POST /api/consultation/long-term-care
 */
router.post('/long-term-care', async (req, res) => {
  try {
    const { healthGoals, currentStatus } = req.body;

    if (!healthGoals || !Array.isArray(healthGoals)) {
      return res.status(400).json({
        success: false,
        error: '健康目標を指定してください'
      });
    }

    const plan = {
      longTermPlan: `${healthGoals.join('、')}の達成に向けた長期計画`,
      milestones: [
        '1ヶ月後: 生活習慣の改善',
        '3ヶ月後: 数値の改善確認',
        '6ヶ月後: 目標値への到達'
      ],
      trackingRecommendations: [
        '毎日の血圧測定',
        '週1回の体重測定',
        '月1回の医師相談'
      ]
    };

    res.json({
      success: true,
      data: plan
    });

  } catch (error) {
    console.error('長期管理アドバイスエラー:', error);
    res.status(500).json({
      success: false,
      error: '長期管理アドバイス生成中にエラーが発生しました'
    });
  }
});

module.exports = router;