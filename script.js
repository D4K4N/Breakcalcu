// ===== PHILIPPINE CURRENCY DENOMINATIONS =====
const DENOMINATIONS = [
    { value: 1000, type: 'BILL', label: '₱1,000 Bill' },
    { value: 500, type: 'BILL', label: '₱500 Bill' },
    { value: 200, type: 'BILL', label: '₱200 Bill' },
    { value: 100, type: 'BILL', label: '₱100 Bill' },
    { value: 50, type: 'BILL', label: '₱50 Bill' },
    { value: 20, type: 'BILL', label: '₱20 Bill' },
    { value: 10, type: 'COIN', label: '₱10 Coin' },
    { value: 5, type: 'COIN', label: '₱5 Coin' },
    { value: 1, type: 'COIN', label: '₱1 Coin' },
    { value: 0.25, type: 'COIN', label: '25 Centavos' },
];

// ===== STATE MANAGEMENT =====
const state = {
    currentInput: '0',
    previousInput: '',
    operator: null,
    waitingForOperand: false,
    history: [],
    coinPreference: 'optimal', // optimal, 5, 10, 20
    lastResult: 0
};

// ===== DOM ELEMENTS =====
const elements = {
    expressionDisplay: document.getElementById('expressionDisplay'),
    resultDisplay: document.getElementById('resultDisplay'),
    numberBtns: document.querySelectorAll('.number-btn'),
    operatorBtns: document.querySelectorAll('.operator-btn'),
    functionBtns: document.querySelectorAll('.function-btn'),
    equalsBtn: document.querySelector('.equals-btn'),
    breakdownList: document.getElementById('breakdownList'),
    breakdownSummary: document.getElementById('breakdownSummary'),
    viewBreakdownBtn: document.getElementById('viewBreakdownBtn'),
    modalOverlay: document.getElementById('modalOverlay'),
    modalClose: document.getElementById('modalClose'),
    historyList: document.getElementById('historyList'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
    preferenceBtns: document.querySelectorAll('.preference-btn'),
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
};

// ===== INITIALIZATION =====
function init() {
    setupEventListeners();
    updateDisplay();
    loadHistory();
    vibrate(10);
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
    // Number buttons
    elements.numberBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const number = btn.dataset.number;
            handleNumberInput(number);
        });
    });
    
    // Operator buttons
    elements.operatorBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const operator = btn.dataset.operator;
            handleOperator(operator);
        });
    });
    
    // Function buttons
    elements.functionBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const action = btn.dataset.action;
            handleFunction(action);
        });
    });
    
    // Equals button
    elements.equalsBtn.addEventListener('click', () => {
        handleEquals();
    });
    
    // Clear history button
    elements.clearHistoryBtn.addEventListener('click', clearHistory);
    
    // Coin preference buttons
    elements.preferenceBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const preference = btn.dataset.preference;
            handlePreferenceChange(preference);
        });
    });
    
    // View breakdown button
    elements.viewBreakdownBtn.addEventListener('click', openModal);
    
    // Modal close
    elements.modalClose.addEventListener('click', closeModal);
    elements.modalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.modalOverlay) {
            closeModal();
        }
    });
    
    // Keyboard support
    document.addEventListener('keydown', handleKeyboard);
}

// ===== INPUT HANDLING =====
function handleNumberInput(num) {
    vibrate(10);
    
    if (state.waitingForOperand) {
        state.currentInput = num;
        state.waitingForOperand = false;
    } else {
        if (state.currentInput === '0' && num !== '.') {
            state.currentInput = num;
        } else {
            // Prevent multiple decimals
            if (num === '.' && state.currentInput.includes('.')) {
                return;
            }
            state.currentInput += num;
        }
    }
    
    updateDisplay();
}

function handleOperator(operator) {
    vibrate(15);
    
    const inputValue = parseFloat(state.currentInput);
    
    if (state.previousInput === '') {
        state.previousInput = inputValue;
    } else if (state.operator) {
        const result = performCalculation();
        state.currentInput = String(result);
        state.previousInput = result;
    }
    
    state.waitingForOperand = true;
    state.operator = operator;
    updateDisplay();
}

function handleFunction(action) {
    vibrate(20);
    
    switch(action) {
        case 'clear':
            state.currentInput = '0';
            state.previousInput = '';
            state.operator = null;
            state.waitingForOperand = false;
            clearBreakdown();
            break;
            
        case 'backspace':
            if (state.currentInput.length > 1) {
                state.currentInput = state.currentInput.slice(0, -1);
            } else {
                state.currentInput = '0';
            }
            break;
            
        case 'percent':
            const value = parseFloat(state.currentInput);
            state.currentInput = String(value / 100);
            break;
    }
    
    updateDisplay();
}

function handleEquals() {
    vibrate(30);
    
    if (state.operator && state.previousInput !== '') {
        const result = performCalculation();
        
        // Add to history
        const expression = `${state.previousInput} ${state.operator} ${state.currentInput}`;
        addToHistory(expression, result);
        
        state.currentInput = String(result);
        state.previousInput = '';
        state.operator = null;
        state.waitingForOperand = false;
        state.lastResult = result; // Store for preference changes
        
        updateDisplay();
        
        // Show breakdown if result is positive
        if (result > 0) {
            calculateBreakdown(result);
            showToast('Breakdown calculated!');
        } else {
            clearBreakdown();
            if (result < 0) {
                showToast('Negative numbers have no breakdown');
            }
        }
    }
}

function performCalculation() {
    const prev = parseFloat(state.previousInput);
    const current = parseFloat(state.currentInput);
    
    let result = 0;
    
    switch(state.operator) {
        case '+':
            result = prev + current;
            break;
        case '-':
            result = prev - current;
            break;
        case '×':
            result = prev * current;
            break;
        case '/':
            if (current === 0) {
                showToast('Cannot divide by zero!');
                return 0;
            }
            result = prev / current;
            break;
    }
    
    // Round to 2 decimal places
    return Math.round(result * 100) / 100;
}

// ===== KEYBOARD SUPPORT =====
function handleKeyboard(e) {
    if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleNumberInput(e.key);
    } else if (e.key === '.') {
        e.preventDefault();
        handleNumberInput('.');
    } else if (e.key === '+' || e.key === '-') {
        e.preventDefault();
        handleOperator(e.key);
    } else if (e.key === '*') {
        e.preventDefault();
        handleOperator('×');
    } else if (e.key === '/') {
        e.preventDefault();
        handleOperator('/');
    } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
    } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleFunction('backspace');
    } else if (e.key === 'Escape') {
        e.preventDefault();
        handleFunction('clear');
    } else if (e.key === '%') {
        e.preventDefault();
        handleFunction('percent');
    }
}

// ===== BREAKDOWN CALCULATION =====
function calculateBreakdown(amount) {
    if (amount <= 0 || isNaN(amount)) {
        clearBreakdown();
        return;
    }
    
    const breakdown = getBreakdownByPreference(amount, state.coinPreference);
    renderBreakdown(breakdown, amount);
}

function getBreakdownByPreference(amount, preference) {
    if (preference === 'optimal') {
        return getOptimalBreakdown(amount);
    } else {
        return getPreferredCoinBreakdown(amount, parseInt(preference));
    }
}

function getOptimalBreakdown(amount) {
    const breakdown = [];
    let remaining = Math.round(amount * 100) / 100;
    
    for (const denom of DENOMINATIONS) {
        if (remaining >= denom.value) {
            const count = Math.floor(remaining / denom.value);
            if (count > 0) {
                breakdown.push({
                    ...denom,
                    count: count,
                    total: count * denom.value
                });
                remaining = Math.round((remaining - (count * denom.value)) * 100) / 100;
            }
        }
    }
    
    return breakdown;
}

function getPreferredCoinBreakdown(amount, preferredValue) {
    const breakdown = [];
    let remaining = Math.round(amount * 100) / 100;
    
    // Try to use ONLY the preferred coin/bill for the entire amount
    const preferredDenom = DENOMINATIONS.find(d => d.value === preferredValue);
    
    if (!preferredDenom) {
        return getOptimalBreakdown(amount);
    }
    
    // Calculate how many of the preferred denomination we need
    const count = Math.floor(remaining / preferredValue);
    
    if (count > 0) {
        breakdown.push({
            ...preferredDenom,
            count: count,
            total: count * preferredValue
        });
        remaining = Math.round((remaining - (count * preferredValue)) * 100) / 100;
    }
    
    // Handle any remaining amount with smaller denominations
    if (remaining > 0) {
        const smallerDenoms = DENOMINATIONS.filter(d => d.value < preferredValue);
        for (const denom of smallerDenoms) {
            if (remaining >= denom.value) {
                const smallCount = Math.floor(remaining / denom.value);
                if (smallCount > 0) {
                    breakdown.push({
                        ...denom,
                        count: smallCount,
                        total: smallCount * denom.value
                    });
                    remaining = Math.round((remaining - (smallCount * denom.value)) * 100) / 100;
                }
            }
        }
    }
    
    return breakdown;
}

function renderBreakdown(breakdown, total) {
    const list = elements.breakdownList;
    const summary = elements.breakdownSummary;
    
    if (breakdown.length === 0) {
        clearBreakdown();
        return;
    }
    
    // Get preference label and main coin count
    let preferenceLabel = 'OPTIMAL MIX';
    let mainCoinCount = 0;
    let mainCoinValue = 0;
    
    if (state.coinPreference !== 'optimal') {
        const preferredValue = parseInt(state.coinPreference);
        const preferredItem = breakdown.find(item => item.value === preferredValue);
        
        if (preferredItem) {
            mainCoinCount = preferredItem.count;
            mainCoinValue = preferredValue;
            preferenceLabel = `USING ₱${preferredValue} COINS (${mainCoinCount} PCS = ₱${mainCoinCount * preferredValue})`;
        } else {
            preferenceLabel = `USING ₱${preferredValue} COINS`;
        }
    }
    
    // Render breakdown list
    list.innerHTML = `
        <div class="breakdown-mode-label">${preferenceLabel}</div>
        ${breakdown.map(item => {
            const isMainCoin = state.coinPreference !== 'optimal' && item.value === parseInt(state.coinPreference);
            const icon = item.type === 'BILL' ? 
                `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="2" y="5" width="20" height="14" rx="2"/>
                    <circle cx="12" cy="12" r="3"/>
                </svg>` :
                `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <circle cx="12" cy="12" r="6"/>
                    <circle cx="12" cy="12" r="2"/>
                </svg>`;
            return `
                <div class="denomination-item ${isMainCoin ? 'highlighted' : ''}">
                    <div class="denom-left">
                        <div class="denom-icon">${icon}</div>
                        <div class="denom-info">
                            <div class="denom-type">${item.type}</div>
                            <div class="denom-value">${formatCurrency(item.value)}</div>
                        </div>
                    </div>
                    <div class="denom-count">
                        <div class="count-badge ${isMainCoin ? 'main-coin' : ''}">${item.count}</div>
                        <div class="count-label">×</div>
                    </div>
                </div>
            `;
        }).join('')}
    `;
    
    // Calculate total pieces
    const totalPieces = breakdown.reduce((sum, item) => sum + item.count, 0);
    
    // Render summary
    if (state.coinPreference !== 'optimal' && mainCoinCount > 0) {
        const remainderPieces = totalPieces - mainCoinCount;
        summary.innerHTML = `
            <div class="summary-left">
                <div class="summary-label">₱${mainCoinValue} Coins</div>
                <div class="summary-count highlight">${mainCoinCount} pcs</div>
                ${remainderPieces > 0 ? `<div class="summary-remainder">+ ${remainderPieces} smaller change</div>` : ''}
            </div>
            <div class="summary-right">
                <div class="summary-total-label">Total Change</div>
                <div class="summary-total">${formatCurrency(total)}</div>
            </div>
        `;
    } else {
        summary.innerHTML = `
            <div class="summary-left">
                <div class="summary-label">Total Pieces</div>
                <div class="summary-count">${totalPieces} piece${totalPieces !== 1 ? 's' : ''}</div>
            </div>
            <div class="summary-right">
                <div class="summary-total-label">Amount</div>
                <div class="summary-total">${formatCurrency(total)}</div>
            </div>
        `;
    }
}

function clearBreakdown() {
    elements.breakdownList.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M12 6v6l4 2"/>
                </svg>
            </div>
            <p>Calculate to see breakdown</p>
        </div>
    `;
    elements.breakdownSummary.innerHTML = '';
}

// ===== HISTORY MANAGEMENT =====
function addToHistory(expression, result) {
    const historyItem = {
        expression: expression,
        result: result,
        timestamp: Date.now()
    };
    
    state.history.unshift(historyItem);
    
    // Keep only last 20 items
    if (state.history.length > 20) {
        state.history = state.history.slice(0, 20);
    }
    
    saveHistory();
    renderHistory();
}

function renderHistory() {
    const list = elements.historyList;
    
    if (state.history.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <p>No calculations yet</p>
            </div>
        `;
        return;
    }
    
    list.innerHTML = state.history.map(item => `
        <div class="history-item" onclick="loadFromHistory('${item.expression}', ${item.result})">
            <div class="history-expression">${item.expression} =</div>
            <div class="history-result">${formatNumber(item.result)}</div>
        </div>
    `).join('');
}

function loadFromHistory(expression, result) {
    vibrate(20);
    state.currentInput = String(result);
    state.previousInput = '';
    state.operator = null;
    state.waitingForOperand = false;
    state.lastResult = result;
    updateDisplay();
    calculateBreakdown(result);
    showToast('Loaded from history');
}

// ===== PREFERENCE HANDLING =====
function handlePreferenceChange(preference) {
    vibrate(15);
    state.coinPreference = preference;
    
    // Update active button
    elements.preferenceBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.preference === preference);
    });
    
    // Recalculate breakdown with new preference if we have a result
    if (state.lastResult > 0) {
        calculateBreakdown(state.lastResult);
        
        let message = 'Showing optimal mix';
        if (preference === '5') message = 'Breaking using ₱5 coins';
        if (preference === '10') message = 'Breaking using ₱10 coins';
        if (preference === '20') message = 'Breaking using ₱20 bills';
        
        showToast(message);
    }
}

function clearHistory() {
    vibrate(30);
    state.history = [];
    saveHistory();
    renderHistory();
    showToast('History cleared');
}

function saveHistory() {
    try {
        localStorage.setItem('calculatorHistory', JSON.stringify(state.history));
    } catch (e) {
        console.warn('Could not save history:', e);
    }
}

function loadHistory() {
    try {
        const saved = localStorage.getItem('calculatorHistory');
        if (saved) {
            state.history = JSON.parse(saved);
            renderHistory();
        }
    } catch (e) {
        console.warn('Could not load history:', e);
    }
}

// ===== DISPLAY UPDATES =====
function updateDisplay() {
    // Update result display
    const value = parseFloat(state.currentInput) || 0;
    elements.resultDisplay.textContent = formatNumber(value);
    
    // Update expression display
    let expression = '';
    if (state.previousInput !== '') {
        expression = `${formatNumber(state.previousInput)} ${state.operator || ''}`;
    }
    elements.expressionDisplay.textContent = expression || '0';
}

// ===== UTILITY FUNCTIONS =====
function formatCurrency(value) {
    return '₱' + value.toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatNumber(value) {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    
    if (isNaN(num)) return '0';
    
    // If it's a decimal in currentInput, preserve trailing zeros
    if (typeof value === 'string' && value.includes('.')) {
        const parts = value.split('.');
        const intPart = parseFloat(parts[0]).toLocaleString('en-PH');
        return intPart + '.' + parts[1];
    }
    
    // Check if the number has meaningful decimals
    if (num % 1 === 0) {
        return num.toLocaleString('en-PH');
    }
    
    return num.toLocaleString('en-PH', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
}

function toggleBreakdown() {
    openModal();
}

function openModal() {
    elements.modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    vibrate(15);
}

function closeModal() {
    elements.modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
    vibrate(10);
}

function showToast(message) {
    elements.toastMessage.textContent = message;
    elements.toast.classList.add('show');
    
    setTimeout(() => {
        elements.toast.classList.remove('show');
    }, 2500);
}

function vibrate(pattern) {
    if ('vibrate' in navigator) {
        navigator.vibrate(pattern);
    }
}

// ===== PREVENT ZOOM ON DOUBLE TAP =====
let lastTouchEnd = 0;
document.addEventListener('touchend', event => {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
        event.preventDefault();
    }
    lastTouchEnd = now;
}, false);

// Make loadFromHistory globally accessible
window.loadFromHistory = loadFromHistory;

// ===== INITIALIZE APP =====
document.addEventListener('DOMContentLoaded', init);

console.log('%c🧮 Calculator with Breakdown Ready!', 'color: #6366f1; font-size: 18px; font-weight: bold;');
console.log('%cKeyboard shortcuts:', 'color: #10b981; font-size: 14px;');
console.log('0-9: Numbers');
console.log('+, -, *, /: Operators');
console.log('Enter/=: Calculate');
console.log('Backspace: Delete');
console.log('Escape: Clear');
console.log('%: Percentage');
