// ユーティリティモジュールのエクスポート

const DataParser = require('./data-parser');
const AnomalyDetector = require('./anomaly-detector');
const QuestionManager = require('./question-manager');
const PatientManager = require('./patient-manager');
const HealthCalculator = require('./health-calculator');
const FaceColorManager = require('./face-color-manager');

module.exports = {
  DataParser,
  AnomalyDetector,
  QuestionManager,
  PatientManager,
  HealthCalculator,
  FaceColorManager
};