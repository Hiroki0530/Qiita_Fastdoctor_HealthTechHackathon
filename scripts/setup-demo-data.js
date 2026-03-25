// デモ用サンプルデータの設定スクリプト

const fs = require('fs');
const path = require('path');
const PatientManager = require('../src/utils/patient-manager');
const FaceColorManager = require('../src/utils/face-color-manager');

async function setupDemoData() {
  console.log('🏥 デモ用データの設定を開始します...');

  try {
    // 1. 患者情報の設定
    const patientData = {
      age: 35,
      height: 170,
      weight: 65,
      medicalHistory: '軽度の高血圧、花粉症',
      familyHistory: '父親：糖尿病、母親：高血圧、心疾患の家族歴'
    };

    await PatientManager.savePatientData(patientData);
    console.log('✅ 患者情報を設定しました');

    // 2. 顔色データのサンプル作成
    const faceColorHistory = [
      {
        status: 'normal',
        timestamp: new Date(Date.now() - 7200000).toISOString(), // 2時間前
        notes: '健康的な顔色'
      },
      {
        status: 'normal', 
        timestamp: new Date(Date.now() - 5400000).toISOString(), // 1.5時間前
        notes: '変化なし'
      },
      {
        status: 'red',
        timestamp: new Date(Date.now() - 3600000).toISOString(), // 1時間前
        notes: '少し顔が赤らんでいる'
      },
      {
        status: 'normal',
        timestamp: new Date(Date.now() - 1800000).toISOString(), // 30分前
        notes: '正常に戻った'
      },
      {
        status: 'normal',
        timestamp: new Date().toISOString(), // 現在
        notes: '健康的な状態'
      }
    ];

    for (const entry of faceColorHistory) {
      await FaceColorManager.saveFaceColor(entry);
    }
    console.log('✅ 顔色履歴データを設定しました');

    // 3. スマートウォッチ用サンプルXMLデータの作成
    const smartwatchDir = path.join(__dirname, '../data/smartwatch');
    if (!fs.existsSync(smartwatchDir)) {
      fs.mkdirSync(smartwatchDir, { recursive: true });
    }

    const sampleXmlData = `<?xml version="1.0" encoding="UTF-8"?>
<SensorDataCollection>
  <SensorData>
    <Timestamp>2025-08-02T12:00:00Z</Timestamp>
    <BloodOxygen>98</BloodOxygen>
    <HeartRate>72</HeartRate>
    <Temperature>36.5</Temperature>
    <Steps>8450</Steps>
  </SensorData>
  <SensorData>
    <Timestamp>2025-08-02T12:30:00Z</Timestamp>
    <BloodOxygen>97</BloodOxygen>
    <HeartRate>68</HeartRate>
    <Temperature>36.4</Temperature>
    <Steps>9200</Steps>
  </SensorData>
  <SensorData>
    <Timestamp>2025-08-02T13:00:00Z</Timestamp>
    <BloodOxygen>89</BloodOxygen>
    <HeartRate>85</HeartRate>
    <Temperature>36.7</Temperature>
    <Steps>9800</Steps>
  </SensorData>
  <SensorData>
    <Timestamp>2025-08-02T13:30:00Z</Timestamp>
    <BloodOxygen>96</BloodOxygen>
    <HeartRate>75</HeartRate>
    <Temperature>36.5</Temperature>
    <Steps>10500</Steps>
  </SensorData>
</SensorDataCollection>`;

    fs.writeFileSync(path.join(smartwatchDir, 'sample_data.xml'), sampleXmlData);
    console.log('✅ スマートウォッチサンプルデータを作成しました');

    console.log('\n🎉 デモ用データの設定が完了しました！');
    console.log('\n📋 設定されたデータ:');
    console.log('• 患者情報: 35歳、高血圧の既往歴あり');
    console.log('• 顔色履歴: 5件のデータ（一時的な赤み含む）');
    console.log('• センサーデータ: 血中酸素濃度の変動を含む4件');
    console.log('\n🌐 ブラウザで http://localhost:3001 にアクセスしてください');

  } catch (error) {
    console.error('❌ デモデータ設定中にエラーが発生:', error);
  }
}

// スクリプトとして実行された場合
if (require.main === module) {
  setupDemoData();
}

module.exports = setupDemoData;