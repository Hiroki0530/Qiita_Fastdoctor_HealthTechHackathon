// 患者情報編集ページのJavaScript

document.addEventListener('DOMContentLoaded', function() {
    console.log('患者情報編集ページ - 初期化完了');
    loadEditForm();
    setupFormValidation();
});

// 編集フォームを読み込み
async function loadEditForm() {
    const loadingElement = document.getElementById('loading');
    const errorElement = document.getElementById('error');
    
    try {
        showElement(loadingElement);
        
        const response = await fetch('/api/patient/edit');
        const result = await response.json();
        
        hideElement(loadingElement);
        
        if (result.success) {
            populateForm(result.data.formData);
            setupValidationRules(result.data.validationRules);
        } else {
            throw new Error('編集データの取得に失敗しました');
        }
    } catch (error) {
        console.error('編集フォーム読み込みエラー:', error);
        hideElement(loadingElement);
        document.getElementById('error-message').textContent = '編集フォームの読み込み中にエラーが発生しました。';
        showElement(errorElement);
    }
}

// フォームにデータを設定
function populateForm(formData) {
    if (formData.age) document.getElementById('age').value = formData.age;
    if (formData.height) document.getElementById('height').value = formData.height;
    if (formData.weight) document.getElementById('weight').value = formData.weight;
    if (formData.medicalHistory) document.getElementById('medical-history').value = formData.medicalHistory;
    if (formData.familyHistory) document.getElementById('family-history').value = formData.familyHistory;
}

// バリデーションルールを設定
function setupValidationRules(rules) {
    // バリデーションルールをグローバル変数に保存
    window.validationRules = rules;
}

// フォームバリデーションのセットアップ
function setupFormValidation() {
    const form = document.getElementById('patient-edit-form');
    
    form.addEventListener('submit', handleFormSubmit);
    
    // リアルタイムバリデーション
    const inputs = form.querySelectorAll('input[required]');
    inputs.forEach(input => {
        input.addEventListener('blur', () => validateField(input));
        input.addEventListener('input', () => clearError(input));
    });
}

// フォーム送信処理
async function handleFormSubmit(event) {
    event.preventDefault();
    
    // バリデーション実行
    if (!validateForm()) {
        return;
    }
    
    const formData = new FormData(event.target);
    const patientData = {
        age: parseInt(formData.get('age')),
        height: parseFloat(formData.get('height')),
        weight: parseFloat(formData.get('weight')),
        medicalHistory: formData.get('medicalHistory') || '',
        familyHistory: formData.get('familyHistory') || ''
    };
    
    try {
        const response = await fetch('/api/patient/update', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(patientData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert('患者情報が正常に更新されました！');
            window.location.href = 'patient-view.html';
        } else {
            alert(`更新エラー: ${result.error}`);
        }
    } catch (error) {
        console.error('更新エラー:', error);
        alert('更新中にエラーが発生しました。再度お試しください。');
    }
}

// フォーム全体のバリデーション
function validateForm() {
    const form = document.getElementById('patient-edit-form');
    const inputs = form.querySelectorAll('input[required]');
    let isValid = true;
    
    inputs.forEach(input => {
        if (!validateField(input)) {
            isValid = false;
        }
    });
    
    return isValid;
}

// 個別フィールドのバリデーション
function validateField(input) {
    const fieldName = input.name;
    const value = input.value;
    const rules = window.validationRules?.[fieldName];
    
    if (!rules) return true;
    
    let errorMessage = '';
    
    // 必須チェック
    if (rules.required && (!value || value.trim() === '')) {
        errorMessage = `${getFieldLabel(fieldName)}は必須項目です`;
    }
    // 数値範囲チェック
    else if (value && rules.min !== undefined && parseFloat(value) < rules.min) {
        errorMessage = `${getFieldLabel(fieldName)}は${rules.min}以上で入力してください`;
    }
    else if (value && rules.max !== undefined && parseFloat(value) > rules.max) {
        errorMessage = `${getFieldLabel(fieldName)}は${rules.max}以下で入力してください`;
    }
    
    // エラー表示
    const errorElement = document.getElementById(`${fieldName}-error`);
    if (errorMessage) {
        showError(input, errorMessage);
        return false;
    } else {
        clearError(input);
        return true;
    }
}

// エラー表示
function showError(input, message) {
    const errorElement = document.getElementById(`${input.name}-error`);
    if (errorElement) {
        errorElement.textContent = message;
        errorElement.style.display = 'block';
    }
    input.classList.add('error');
}

// エラークリア
function clearError(input) {
    const errorElement = document.getElementById(`${input.name}-error`);
    if (errorElement) {
        errorElement.textContent = '';
        errorElement.style.display = 'none';
    }
    input.classList.remove('error');
}

// フィールドラベルの取得
function getFieldLabel(fieldName) {
    const labels = {
        age: '年齢',
        height: '身長',
        weight: '体重',
        medicalHistory: '既往歴',
        familyHistory: '家族歴'
    };
    return labels[fieldName] || fieldName;
}

// 患者情報削除
async function deletePatient() {
    if (!confirm('患者情報を削除してもよろしいですか？この操作は取り消せません。')) {
        return;
    }
    
    try {
        const response = await fetch('/api/patient', {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert('患者情報が削除されました。');
            window.location.href = 'index.html';
        } else {
            alert(`削除エラー: ${result.error || '不明なエラー'}`);
        }
    } catch (error) {
        console.error('削除エラー:', error);
        alert('削除中にエラーが発生しました。再度お試しください。');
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
        loadEditForm,
        populateForm,
        handleFormSubmit,
        validateForm,
        validateField,
        deletePatient
    };
}