// T-004-TEST: 患者情報登録テスト設計
// TDD Phase: RED - 患者情報登録機能の失敗するテストを作成

const request = require('supertest');
const app = require('../src/server');
const fs = require('fs');
const path = require('path');

describe('患者情報登録API テスト', () => {
  const testPatientData = {
    age: 30,
    height: 170,
    weight: 65,
    medicalHistory: '特に既往歴なし',
    familyHistory: '糖尿病の家族歴あり'
  };

  beforeEach(() => {
    // テスト前にpatient.mdファイルが存在する場合は削除
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
  });

  afterEach(() => {
    // テスト後のクリーンアップ
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    if (fs.existsSync(patientFilePath)) {
      fs.unlinkSync(patientFilePath);
    }
  });

  test('患者情報登録エンドポイントが存在する', async () => {
    const response = await request(app)
      .post('/api/patient/register')
      .send(testPatientData)
      .expect(201);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('message');
    expect(response.body.message).toContain('登録');
  });

  test('患者情報が正しいバリデーションを通過する', async () => {
    const response = await request(app)
      .post('/api/patient/register')
      .send(testPatientData)
      .expect(201);
    
    expect(response.body.success).toBe(true);
  });

  test('必須フィールドが不足している場合はエラーを返す', async () => {
    const incompleteData = {
      age: 30
      // height, weight等が不足
    };

    const response = await request(app)
      .post('/api/patient/register')
      .send(incompleteData)
      .expect(400);
    
    expect(response.body).toHaveProperty('success', false);
    expect(response.body).toHaveProperty('error');
  });

  test('年齢が有効範囲外の場合はエラーを返す', async () => {
    const invalidAgeData = {
      ...testPatientData,
      age: -5 // 無効な年齢
    };

    const response = await request(app)
      .post('/api/patient/register')
      .send(invalidAgeData)
      .expect(400);
    
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain('年齢');
  });

  test('身長が有効範囲外の場合はエラーを返す', async () => {
    const invalidHeightData = {
      ...testPatientData,
      height: 50 // 無効な身長
    };

    const response = await request(app)
      .post('/api/patient/register')
      .send(invalidHeightData)
      .expect(400);
    
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain('身長');
  });

  test('体重が有効範囲外の場合はエラーを返す', async () => {
    const invalidWeightData = {
      ...testPatientData,
      weight: 5 // 無効な体重
    };

    const response = await request(app)
      .post('/api/patient/register')
      .send(invalidWeightData)
      .expect(400);
    
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain('体重');
  });
});

describe('患者情報取得API テスト', () => {
  test('患者情報取得エンドポイントが存在する', async () => {
    const response = await request(app)
      .get('/api/patient')
      .expect(200);
    
    expect(response.body).toHaveProperty('success');
  });

  test('患者情報が存在しない場合は適切なレスポンスを返す', async () => {
    const response = await request(app)
      .get('/api/patient')
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body).toHaveProperty('data');
    expect(response.body.data).toBe(null);
  });

  test('患者情報が存在する場合は正しいデータを返す', async () => {
    // まず患者情報を登録
    await request(app)
      .post('/api/patient/register')
      .send({
        age: 25,
        height: 165,
        weight: 55,
        medicalHistory: 'アレルギーあり',
        familyHistory: '高血圧の家族歴'
      });

    // 登録した情報を取得
    const response = await request(app)
      .get('/api/patient')
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body.data).not.toBe(null);
    expect(response.body.data).toHaveProperty('age', 25);
    expect(response.body.data).toHaveProperty('height', 165);
    expect(response.body.data).toHaveProperty('weight', 55);
  });
});

describe('患者情報更新API テスト', () => {
  const updateData = {
    age: 31,
    height: 172,
    weight: 68,
    medicalHistory: '軽度の高血圧',
    familyHistory: '糖尿病、高血圧の家族歴'
  };

  test('患者情報更新エンドポイントが存在する', async () => {
    const response = await request(app)
      .put('/api/patient/update')
      .send(updateData)
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('message');
  });

  test('存在しない患者情報を更新しようとした場合の処理', async () => {
    const response = await request(app)
      .put('/api/patient/update')
      .send(updateData)
      .expect(200);
    
    // 新規作成として処理される
    expect(response.body.success).toBe(true);
  });

  test('患者情報の部分更新が正しく動作する', async () => {
    // まず患者情報を登録
    await request(app)
      .post('/api/patient/register')
      .send({
        age: 30,
        height: 170,
        weight: 65,
        medicalHistory: '既往歴なし',
        familyHistory: '家族歴なし'
      });

    // 一部のフィールドのみ更新
    const partialUpdate = {
      age: 31,
      weight: 67
    };

    const response = await request(app)
      .put('/api/patient/update')
      .send(partialUpdate)
      .expect(200);
    
    expect(response.body.success).toBe(true);

    // 更新後の情報を確認
    const getResponse = await request(app)
      .get('/api/patient')
      .expect(200);
    
    expect(getResponse.body.data.age).toBe(31);
    expect(getResponse.body.data.weight).toBe(67);
    expect(getResponse.body.data.height).toBe(170); // 変更されていない
  });
});

describe('患者情報削除API テスト', () => {
  test('患者情報削除エンドポイントが存在する', async () => {
    const response = await request(app)
      .delete('/api/patient')
      .expect(200);
    
    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('message');
  });

  test('患者情報が存在しない場合の削除処理', async () => {
    const response = await request(app)
      .delete('/api/patient')
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body.message).toContain('存在しません');
  });

  test('患者情報の削除が正しく動作する', async () => {
    // まず患者情報を登録
    await request(app)
      .post('/api/patient/register')
      .send({
        age: 25,
        height: 160,
        weight: 50,
        medicalHistory: 'テスト',
        familyHistory: 'テスト'
      });

    // 削除実行
    const deleteResponse = await request(app)
      .delete('/api/patient')
      .expect(200);
    
    expect(deleteResponse.body.success).toBe(true);

    // 削除後に取得して確認
    const getResponse = await request(app)
      .get('/api/patient')
      .expect(200);
    
    expect(getResponse.body.data).toBe(null);
  });
});

describe('患者情報ファイル管理テスト', () => {
  test('患者情報がMarkdown形式で保存される', async () => {
    const patientData = {
      age: 35,
      height: 175,
      weight: 70,
      medicalHistory: 'アレルギー性鼻炎',
      familyHistory: '父親：糖尿病、母親：高血圧'
    };

    await request(app)
      .post('/api/patient/register')
      .send(patientData)
      .expect(201);

    // Markdownファイルが作成されているか確認
    const patientFilePath = path.join(__dirname, '../data/patient.md');
    expect(fs.existsSync(patientFilePath)).toBe(true);

    // ファイル内容の確認
    const fileContent = fs.readFileSync(patientFilePath, 'utf8');
    expect(fileContent).toContain('# 患者情報');
    expect(fileContent).toContain('35');
    expect(fileContent).toContain('175');
    expect(fileContent).toContain('70');
    expect(fileContent).toContain('アレルギー性鼻炎');
  });

  test('患者情報の保存時にタイムスタンプが記録される', async () => {
    await request(app)
      .post('/api/patient/register')
      .send({
        age: 28,
        height: 168,
        weight: 58,
        medicalHistory: '特になし',
        familyHistory: '特になし'
      })
      .expect(201);

    const patientFilePath = path.join(__dirname, '../data/patient.md');
    const fileContent = fs.readFileSync(patientFilePath, 'utf8');
    
    expect(fileContent).toContain('**登録日時**:');
    expect(fileContent).toContain('2025');
  });
});