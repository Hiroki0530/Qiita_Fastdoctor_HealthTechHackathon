// かかりつけLLMシステム - フロントエンド JavaScript

// アプリケーション初期化
document.addEventListener('DOMContentLoaded', function() {
    console.log('かかりつけLLMシステム - 初期化完了');
    
    // 現在のページに応じて初期化処理を実行
    const currentPage = window.location.pathname.split('/').pop();
    
    switch(currentPage) {
        case 'index.html':
        case '':
            initializeDashboard();
            break;
        case 'patient-registration.html':
            initializePatientRegistration();
            break;
        default:
            console.log('不明なページ:', currentPage);
    }
});

// ダッシュボード初期化
function initializeDashboard() {
    console.log('ダッシュボード初期化中...');
    
    // 問診開始ボタンのイベントリスナー
    const consultationBtn = document.getElementById('start-consultation');
    if (consultationBtn) {
        consultationBtn.addEventListener('click', startConsultation);
    }
    
    // 患者情報確認ボタンのイベントリスナー
    const patientInfoBtn = document.getElementById('view-patient-info');
    if (patientInfoBtn) {
        patientInfoBtn.addEventListener('click', viewPatientInfo);
    }
    
    // 健康状態の更新
    updateHealthStatus();
}

// 患者登録フォーム初期化
function initializePatientRegistration() {
    console.log('患者登録フォーム初期化中...');
    
    const form = document.getElementById('patient-registration-form');
    if (form) {
        form.addEventListener('submit', handlePatientRegistration);
    }
}

// 問診開始処理
function startConsultation() {
    console.log('問診開始処理...');
    alert('問診システムは準備中です。');
}

// 患者情報確認処理
async function viewPatientInfo() {
    console.log('患者情報確認処理...');
    
    try {
        const response = await fetch('/api/patient');
        const result = await response.json();
        
        if (result.success && result.data) {
            // 患者情報が存在する場合は編集画面へ
            window.location.href = 'patient-registration.html';
        } else {
            // 患者情報が存在しない場合は新規登録へ
            alert('患者情報が登録されていません。新規登録画面に移動します。');
            window.location.href = 'patient-registration.html';
        }
    } catch (error) {
        console.error('患者情報取得エラー:', error);
        alert('患者情報の取得中にエラーが発生しました。');
    }
}

// 健康状態更新処理
function updateHealthStatus() {
    console.log('健康状態更新中...');
    
    // 血中酸素濃度の表示更新（ダミーデータ）
    const oxygenStatus = document.getElementById('oxygen-status');
    if (oxygenStatus) {
        oxygenStatus.textContent = '血中酸素濃度: 98% (正常)';
    }
    
    // 顔色状態の表示更新
    const faceColorStatus = document.getElementById('face-color-status');
    if (faceColorStatus) {
        faceColorStatus.textContent = '顔色: 正常';
    }
}

// 患者登録処理
async function handlePatientRegistration(event) {
    event.preventDefault();
    console.log('患者登録処理中...');
    
    const formData = new FormData(event.target);
    const patientData = {
        age: parseInt(formData.get('age')),
        height: parseFloat(formData.get('height')),
        weight: parseFloat(formData.get('weight')),
        medicalHistory: formData.get('medicalHistory') || '',
        familyHistory: formData.get('familyHistory') || ''
    };
    
    console.log('登録データ:', patientData);
    
    try {
        // APIエンドポイントに送信
        const response = await fetch('/api/patient/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(patientData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert('患者情報が正常に登録されました！');
            window.location.href = 'index.html';
        } else {
            alert(`登録エラー: ${result.error}`);
        }
    } catch (error) {
        console.error('登録エラー:', error);
        alert('登録中にエラーが発生しました。再度お試しください。');
    }
}

// モジュールエクスポート（テスト用）
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        initializeDashboard,
        initializePatientRegistration,
        startConsultation,
        viewPatientInfo,
        updateHealthStatus,
        handlePatientRegistration
    };
}