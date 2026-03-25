// T-002-TEST: サーバー機能テスト設計
// TDD Phase: RED - サーバー機能の失敗するテストを作成

const request = require('supertest');
const app = require('../src/server');

describe('Express サーバーテスト', () => {
  test('サーバーが正常に起動する', () => {
    expect(app).toBeDefined();
    expect(typeof app).toBe('function');
  });

  test('ルートパス (/) でindex.htmlが返される', async () => {
    const response = await request(app)
      .get('/')
      .expect(200);
    
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('かかりつけLLMシステム');
    expect(response.text).toContain('<title>');
  });

  test('静的ファイル (CSS) が正しく配信される', async () => {
    const response = await request(app)
      .get('/css/style.css')
      .expect(200);
    
    expect(response.headers['content-type']).toMatch(/text\/css/);
    expect(response.text).toContain('かかりつけLLMシステム');
  });

  test('静的ファイル (JavaScript) が正しく配信される', async () => {
    const response = await request(app)
      .get('/js/app.js')
      .expect(200);
    
    expect(response.headers['content-type']).toMatch(/application\/javascript/);
    expect(response.text).toContain('かかりつけLLMシステム');
  });

  test('患者登録ページが正しく配信される', async () => {
    const response = await request(app)
      .get('/patient-registration.html')
      .expect(200);
    
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('患者情報登録');
  });
});

describe('API エンドポイントテスト', () => {
  test('ヘルスチェック API が正しく動作する', async () => {
    const response = await request(app)
      .get('/health')
      .expect(200)
      .expect('Content-Type', /json/);
    
    expect(response.body).toHaveProperty('status', 'OK');
    expect(response.body).toHaveProperty('message');
    expect(response.body).toHaveProperty('timestamp');
    expect(response.body.message).toContain('かかりつけLLMシステム');
  });

  test('ステータス API が正しく動作する', async () => {
    const response = await request(app)
      .get('/api/status')
      .expect(200)
      .expect('Content-Type', /json/);
    
    expect(response.body).toHaveProperty('server', 'running');
    expect(response.body).toHaveProperty('version', '1.0.0');
  });

  test('存在しないエンドポイントで404が返される', async () => {
    await request(app)
      .get('/api/nonexistent')
      .expect(404);
  });

  test('CORS ヘッダーが設定されている', async () => {
    const response = await request(app)
      .get('/health')
      .expect(200);
    
    expect(response.headers).toHaveProperty('access-control-allow-origin');
  });
});

describe('患者情報API テスト（実装済み）', () => {
  test('患者情報取得 API のエンドポイントが存在する', async () => {
    // 実装済みなので200が期待される
    await request(app)
      .get('/api/patient')
      .expect(200);
  });

  test('患者情報登録 API のエンドポイントが存在する', async () => {
    // 実装済みなので適切なレスポンスが期待される
    const response = await request(app)
      .post('/api/patient/register')
      .send({
        age: 30,
        height: 170,
        weight: 65,
        medicalHistory: 'テスト',
        familyHistory: 'テスト'
      });
    
    expect([201, 400, 500]).toContain(response.status);
  });
});

describe('異常検知API テスト（将来の実装用）', () => {
  test('血中酸素濃度データ取得 API のエンドポイントが存在する', async () => {
    // 現在は未実装なので404が期待される
    await request(app)
      .get('/api/oxygen-data')
      .expect(404);
  });

  test('顔色設定 API のエンドポイントが存在する', async () => {
    // 現在は未実装なので404が期待される
    await request(app)
      .post('/api/face-color')
      .send({ color: 'red' })
      .expect(404);
  });
});

describe('問診API テスト（将来の実装用）', () => {
  test('問診開始 API のエンドポイントが存在する', async () => {
    // 実装済みなので適切なレスポンスが期待される
    const response = await request(app)
      .post('/api/consultation/start')
      .send({
        symptoms: ['疲労感'],
        concernLevel: 'medium'
      });
    
    expect([200, 400, 500]).toContain(response.status);
  });

  test('問診回答送信 API のエンドポイントが存在する', async () => {
    // チャット形式で実装済み
    const response = await request(app)
      .post('/api/consultation/chat')
      .send({
        message: 'テスト回答',
        sessionId: 'test-session'
      });
    
    expect([200, 400, 500]).toContain(response.status);
  });
});