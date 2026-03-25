// T-001-TEST: プロジェクト構造テスト設計
// TDD Phase: RED - 失敗するテストを先に作成

const fs = require('fs');
const path = require('path');

describe('プロジェクト構造テスト', () => {
  const projectRoot = path.join(__dirname, '..');

  test('package.jsonが存在し、必要な設定が含まれている', () => {
    const packageJsonPath = path.join(projectRoot, 'package.json');
    expect(fs.existsSync(packageJsonPath)).toBe(true);

    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    
    // 基本情報の確認
    expect(packageJson.name).toBe('kakarituke-llm');
    expect(packageJson.version).toBeDefined();
    expect(packageJson.description).toContain('かかりつけLLM');
    
    // 必要なスクリプトの確認
    expect(packageJson.scripts.test).toBeDefined();
    expect(packageJson.scripts.start).toBeDefined();
    
    // 必要な依存関係の確認
    expect(packageJson.dependencies.express).toBeDefined();
    expect(packageJson.devDependencies.jest).toBeDefined();
  });

  test('必要なディレクトリ構造が存在する', () => {
    const requiredDirs = [
      'src',
      'tests', 
      'public',
      'data'
    ];

    requiredDirs.forEach(dir => {
      const dirPath = path.join(projectRoot, dir);
      expect(fs.existsSync(dirPath)).toBe(true);
      expect(fs.statSync(dirPath).isDirectory()).toBe(true);
    });
  });

  test('基本HTMLファイルが存在する', () => {
    const htmlFiles = [
      'public/index.html',
      'public/patient-registration.html'
    ];

    htmlFiles.forEach(file => {
      const filePath = path.join(projectRoot, file);
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  test('基本CSSファイルが存在する', () => {
    const cssFile = path.join(projectRoot, 'public/css/style.css');
    expect(fs.existsSync(cssFile)).toBe(true);
  });

  test('基本JavaScriptファイルが存在する', () => {
    const jsFiles = [
      'public/js/app.js',
      'src/server.js'
    ];

    jsFiles.forEach(file => {
      const filePath = path.join(projectRoot, file);
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  test('データディレクトリに必要なファイルが存在する', () => {
    const dataFiles = [
      'data/dummy_sensor.xml',
      'data/questions.json'
    ];

    dataFiles.forEach(file => {
      const filePath = path.join(projectRoot, file);
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  test('設定ファイルが存在する', () => {
    const configFiles = [
      'requirement.md',
      'task.md',
      'CLAUDE.md'
    ];

    configFiles.forEach(file => {
      const filePath = path.join(projectRoot, file);
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  test('server.jsが適切にエクスポートされている', () => {
    const serverPath = path.join(projectRoot, 'src/server.js');
    
    // ファイルが存在することを確認
    expect(fs.existsSync(serverPath)).toBe(true);
    
    // ファイルの内容確認（基本構造）
    const serverContent = fs.readFileSync(serverPath, 'utf8');
    expect(serverContent).toContain('express');
    expect(serverContent).toContain('module.exports');
  });
});

describe('テスト環境設定テスト', () => {
  test('Jestが正しく設定されている', () => {
    const packageJsonPath = path.join(__dirname, '..', 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    
    expect(packageJson.jest).toBeDefined();
    expect(packageJson.jest.testEnvironment).toBe('node');
    expect(packageJson.jest.collectCoverageFrom).toBeDefined();
  });

  test('テストディレクトリが適切に設定されている', () => {
    const testsDir = path.join(__dirname, '..');
    expect(fs.existsSync(testsDir)).toBe(true);
  });
});