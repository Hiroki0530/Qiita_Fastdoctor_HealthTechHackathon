// 患者情報表示ページのJavaScript

document.addEventListener('DOMContentLoaded', function() {
    console.log('患者情報表示ページ - 初期化完了');
    loadPatientDetails();
});

// 患者情報詳細を読み込み
async function loadPatientDetails() {
    const loadingElement = document.getElementById('loading');
    const detailsElement = document.getElementById('patient-details');
    const noDataElement = document.getElementById('no-data');
    const errorElement = document.getElementById('error');
    
    try {
        // ローディング表示
        showElement(loadingElement);
        hideElement(detailsElement);
        hideElement(noDataElement);
        hideElement(errorElement);
        
        const response = await fetch('/api/patient/details');
        const result = await response.json();
        
        hideElement(loadingElement);
        
        if (result.success && result.data) {
            // 患者情報が存在する場合
            displayPatientDetails(result.data);
            showElement(detailsElement);
        } else {
            // 患者情報が存在しない場合
            showElement(noDataElement);
        }
    } catch (error) {
        console.error('患者情報取得エラー:', error);
        hideElement(loadingElement);
        document.getElementById('error-message').textContent = '患者情報の取得中にエラーが発生しました。';
        showElement(errorElement);
    }
}

// 患者情報を表示
function displayPatientDetails(data) {
    // 基本情報の表示
    document.getElementById('patient-age').textContent = data.age || '-';
    document.getElementById('patient-height').textContent = data.height || '-';
    document.getElementById('patient-weight').textContent = data.weight || '-';
    document.getElementById('patient-bmi').textContent = data.bmi || '-';
    document.getElementById('bmi-category').textContent = data.bmiCategory || '-';
    
    // BMIカテゴリーに応じたスタイリング
    const bmiCategoryElement = document.getElementById('bmi-category');
    if (data.bmiCategory) {
        bmiCategoryElement.className = `bmi-category ${getBMICategoryClass(data.bmiCategory)}`;
    }
    
    // 医療情報の表示
    document.getElementById('medical-history').textContent = data.medicalHistory || '特に記載なし';
    document.getElementById('family-history').textContent = data.familyHistory || '特に記載なし';
    
    // 健康リスク評価の表示
    if (data.healthRisk) {
        const riskLevelElement = document.getElementById('risk-level');
        riskLevelElement.textContent = getRiskLevelText(data.healthRisk.level);
        riskLevelElement.className = `risk-badge ${data.healthRisk.level}`;
        
        // リスク要因の表示
        const riskFactorsList = document.getElementById('risk-factors-list');
        riskFactorsList.innerHTML = '';
        
        if (data.healthRisk.factors && data.healthRisk.factors.length > 0) {
            data.healthRisk.factors.forEach(factor => {
                const listItem = document.createElement('li');
                listItem.textContent = factor;
                riskFactorsList.appendChild(listItem);
            });
        } else {
            const listItem = document.createElement('li');
            listItem.textContent = '特にリスク要因はありません';
            riskFactorsList.appendChild(listItem);
        }
    }
    
    // 管理情報の表示
    if (data.registrationDate) {
        const date = new Date(data.registrationDate);
        document.getElementById('registration-date').textContent = date.toLocaleString('ja-JP');
    }
}

// BMIカテゴリーに応じたCSSクラス
function getBMICategoryClass(category) {
    switch (category) {
        case '低体重': return 'underweight';
        case '標準': return 'normal';
        case '肥満（1度）': return 'overweight';
        case '肥満（2度）':
        case '肥満（3度）': return 'obese';
        default: return '';
    }
}

// リスクレベルのテキスト変換
function getRiskLevelText(level) {
    switch (level) {
        case 'low': return '低リスク';
        case 'medium': return '中リスク';
        case 'high': return '高リスク';
        case 'unknown': return '不明';
        default: return '-';
    }
}

// 患者情報編集ページに移動
function editPatientInfo() {
    window.location.href = 'patient-edit.html';
}

// 統計情報ページに移動
async function viewStats() {
    try {
        const response = await fetch('/api/patient/stats');
        const result = await response.json();
        
        if (result.success && result.data) {
            // 統計情報をモーダルまたは別ページで表示
            showStatsModal(result.data);
        } else {
            alert('統計情報を取得できませんでした。');
        }
    } catch (error) {
        console.error('統計情報取得エラー:', error);
        alert('統計情報の取得中にエラーが発生しました。');
    }
}

// 統計情報をモーダルで表示
function showStatsModal(stats) {
    const modalHtml = `
        <div class="modal-overlay" onclick="closeStatsModal()">
            <div class="modal-content" onclick="event.stopPropagation()">
                <div class="modal-header">
                    <h2>健康統計情報</h2>
                    <button class="modal-close" onclick="closeStatsModal()">×</button>
                </div>
                <div class="modal-body">
                    <div class="stats-section">
                        <h3>基本統計</h3>
                        <ul>
                            <li>BMI: ${stats.basicStats.bmi} (${stats.basicStats.bmiCategory})</li>
                            <li>理想体重: ${stats.basicStats.idealWeight}kg</li>
                            <li>体重差: ${stats.basicStats.weightDifference > 0 ? '+' : ''}${stats.basicStats.weightDifference}kg</li>
                            <li>年齢層: ${stats.basicStats.ageGroup}</li>
                        </ul>
                    </div>
                    <div class="stats-section">
                        <h3>健康推奨事項</h3>
                        <ul>
                            ${stats.healthMetrics.recommendations.map(rec => `<li>${rec}</li>`).join('')}
                        </ul>
                    </div>
                </div>
                <div class="modal-footer">
                    <button onclick="closeStatsModal()" class="btn-secondary">閉じる</button>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

// 統計モーダルを閉じる
function closeStatsModal() {
    const modal = document.querySelector('.modal-overlay');
    if (modal) {
        modal.remove();
    }
}

// ユーティリティ関数
function showElement(element) {
    if (element) element.style.display = 'block';
}

function hideElement(element) {
    if (element) element.style.display = 'none';
}

// モジュールエクスポート（テスト用）
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        loadPatientDetails,
        displayPatientDetails,
        getBMICategoryClass,
        getRiskLevelText,
        editPatientInfo,
        viewStats
    };
}