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

// ===== PURE CALCULATION ENGINE =====
function cleanFloat(num) {
    if (!Number.isFinite(num)) return num;
    if (Object.is(num, -0) || num === 0) return 0;
    return parseFloat(num.toPrecision(12));
}

function parseInputValue(input) {
    if (typeof input === 'number') {
        return Number.isFinite(input) ? input : 0;
    }
    if (!input || input === '.' || input === '-' || input === '-.') {
        return 0;
    }
    const parsed = parseFloat(input);
    return Number.isFinite(parsed) ? parsed : 0;
}

function computeOperation(prev, current, operator) {
    let result = 0;

    switch (operator) {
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
                return { ok: false, error: 'Cannot divide by zero!' };
            }
            result = prev / current;
            break;
        default:
            return { ok: false, error: 'Invalid operator' };
    }

    if (!Number.isFinite(result)) {
        return { ok: false, error: 'Result is out of range' };
    }

    return { ok: true, value: cleanFloat(result) };
}

function roundToCentavos(amount) {
    return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function getOptimalBreakdown(amount) {
    const breakdown = [];
    let remainingCentavos = Math.round(roundToCentavos(amount) * 100);

    for (const denom of DENOMINATIONS) {
        const denomCentavos = Math.round(denom.value * 100);
        if (remainingCentavos >= denomCentavos) {
            const count = Math.floor(remainingCentavos / denomCentavos);
            if (count > 0) {
                breakdown.push({
                    ...denom,
                    count: count,
                    total: cleanFloat((count * denomCentavos) / 100)
                });
                remainingCentavos -= count * denomCentavos;
            }
        }
    }

    return {
        items: breakdown,
        remaining: cleanFloat(remainingCentavos / 100)
    };
}

function getPreferredCoinBreakdown(amount, preferredValue) {
    const breakdown = [];
    let remainingCentavos = Math.round(roundToCentavos(amount) * 100);

    const preferredDenom = DENOMINATIONS.find(d => d.value === preferredValue);
    if (!preferredDenom) {
        return getOptimalBreakdown(amount);
    }

    const preferredCentavos = Math.round(preferredValue * 100);
    const count = Math.floor(remainingCentavos / preferredCentavos);

    if (count > 0) {
        breakdown.push({
            ...preferredDenom,
            count: count,
            total: cleanFloat((count * preferredCentavos) / 100)
        });
        remainingCentavos -= count * preferredCentavos;
    }

    if (remainingCentavos > 0) {
        const smallerDenoms = DENOMINATIONS.filter(d => d.value < preferredValue);
        for (const denom of smallerDenoms) {
            const denomCentavos = Math.round(denom.value * 100);
            if (remainingCentavos >= denomCentavos) {
                const smallCount = Math.floor(remainingCentavos / denomCentavos);
                if (smallCount > 0) {
                    breakdown.push({
                        ...denom,
                        count: smallCount,
                        total: cleanFloat((smallCount * denomCentavos) / 100)
                    });
                    remainingCentavos -= smallCount * denomCentavos;
                }
            }
        }
    }

    return {
        items: breakdown,
        remaining: cleanFloat(remainingCentavos / 100)
    };
}

function getBreakdownByPreference(amount, preference) {
    if (preference === 'optimal') {
        return getOptimalBreakdown(amount);
    }
    return getPreferredCoinBreakdown(amount, parseInt(preference, 10));
}

// ===== STATE MANAGEMENT =====
const state = {
    currentInput: '0',
    previousInput: '',
    operator: null,
    waitingForOperand: false,
    lastExpression: '',
    history: [],
    coinPreference: 'optimal', // optimal, 5, 10, 20
    lastResult: 0
};

let elements = {};
let toastTimer = null;

// ===== INITIALIZATION =====
function init() {
    elements = {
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

    setupEventListeners();
    updateDisplay();
    loadHistory();
    vibrate(10);
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
    elements.numberBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            handleNumberInput(btn.dataset.number);
        });
    });

    elements.operatorBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            handleOperator(btn.dataset.operator);
        });
    });

    elements.functionBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            handleFunction(btn.dataset.action);
        });
    });

    elements.equalsBtn.addEventListener('click', () => {
        handleEquals();
    });

    elements.clearHistoryBtn.addEventListener('click', clearHistory);

    elements.historyList.addEventListener('click', (e) => {
        const itemEl = e.target.closest('.history-item');
        if (!itemEl) return;
        const idx = parseInt(itemEl.dataset.index, 10);
        if (!Number.isNaN(idx) && state.history[idx]) {
            const item = state.history[idx];
            loadFromHistory(item.expression, item.result);
        }
    });

    elements.preferenceBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            handlePreferenceChange(btn.dataset.preference);
        });
    });

    elements.viewBreakdownBtn.addEventListener('click', openModal);
    elements.resultDisplay.addEventListener('click', openModal);

    elements.modalClose.addEventListener('click', closeModal);
    elements.modalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.modalOverlay) {
            closeModal();
        }
    });

    document.addEventListener('keydown', handleKeyboard);
}

// ===== INPUT HANDLING =====
function handleNumberInput(num) {
    vibrate(10);
    state.lastExpression = '';

    if (state.waitingForOperand) {
        state.currentInput = num === '.' ? '0.' : num;
        state.waitingForOperand = false;
    } else {
        if (state.currentInput === '0' && num !== '.') {
            state.currentInput = num;
        } else {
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
    state.lastExpression = '';

    // Allow changing operator before entering the second operand
    if (state.waitingForOperand && state.operator) {
        state.operator = operator;
        updateDisplay();
        return;
    }

    const inputValue = parseInputValue(state.currentInput);

    if (state.previousInput === '') {
        state.previousInput = inputValue;
    } else if (state.operator) {
        const calc = performCalculation();
        if (!calc.ok) {
            showToast(calc.error);
            return;
        }
        state.currentInput = String(calc.value);
        state.previousInput = calc.value;
        state.lastResult = calc.value;
    }

    state.waitingForOperand = true;
    state.operator = operator;
    updateDisplay();
}

function handleFunction(action) {
    vibrate(20);

    switch (action) {
        case 'clear':
            state.currentInput = '0';
            state.previousInput = '';
            state.operator = null;
            state.waitingForOperand = false;
            state.lastExpression = '';
            state.lastResult = 0;
            clearBreakdown();
            break;

        case 'backspace':
            state.lastExpression = '';
            if (state.waitingForOperand) {
                break;
            }
            if (state.currentInput.length > 1) {
                state.currentInput = state.currentInput.slice(0, -1);
                if (state.currentInput === '-') {
                    state.currentInput = '0';
                }
            } else {
                state.currentInput = '0';
            }
            break;

        case 'percent': {
            state.lastExpression = '';
            const value = parseInputValue(state.currentInput);
            state.currentInput = String(cleanFloat(value / 100));
            state.waitingForOperand = false;
            break;
        }
    }

    updateDisplay();
}

function handleEquals() {
    vibrate(30);

    if (state.operator && state.previousInput !== '') {
        const calc = performCalculation();
        if (!calc.ok) {
            showToast(calc.error);
            return;
        }

        const result = calc.value;
        const expression = `${formatNumber(state.previousInput)} ${state.operator} ${formatNumber(parseInputValue(state.currentInput))}`;
        addToHistory(expression, result);

        state.currentInput = String(result);
        state.previousInput = '';
        state.operator = null;
        state.waitingForOperand = false;
        state.lastExpression = `${expression} =`;
        state.lastResult = result;

        updateDisplay();

        if (result > 0) {
            calculateBreakdown(result);
            showToast('Breakdown calculated!');
        } else {
            clearBreakdown();
            if (result < 0) {
                showToast('Negative numbers have no breakdown');
            }
        }
    } else {
        const value = parseInputValue(state.currentInput);
        state.lastResult = value;
        if (value > 0) {
            calculateBreakdown(value);
            showToast('Breakdown calculated!');
        } else {
            clearBreakdown();
            if (value < 0) {
                showToast('Negative numbers have no breakdown');
            }
        }
    }
}

function performCalculation() {
    const prev = parseInputValue(state.previousInput);
    const current = parseInputValue(state.currentInput);
    return computeOperation(prev, current, state.operator);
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
        if (elements.modalOverlay && elements.modalOverlay.classList.contains('active')) {
            closeModal();
        } else {
            handleFunction('clear');
        }
    } else if (e.key === '%') {
        e.preventDefault();
        handleFunction('percent');
    }
}

// ===== BREAKDOWN CALCULATION =====
function calculateBreakdown(amount) {
    const roundedAmount = roundToCentavos(amount);
    if (roundedAmount <= 0 || isNaN(roundedAmount)) {
        clearBreakdown();
        return;
    }

    const result = getBreakdownByPreference(roundedAmount, state.coinPreference);
    renderBreakdown(result.items, roundedAmount, result.remaining);
}

function renderBreakdown(breakdown, total, unrepresented = 0) {
    const list = elements.breakdownList;
    const summary = elements.breakdownSummary;

    if (breakdown.length === 0) {
        clearBreakdown();
        return;
    }

    let preferenceLabel = 'OPTIMAL MIX';
    let mainCoinCount = 0;
    let mainCoinValue = 0;
    let mainDenomLabel = 'Coins';

    if (state.coinPreference !== 'optimal') {
        const preferredValue = parseInt(state.coinPreference, 10);
        const preferredDenom = DENOMINATIONS.find(d => d.value === preferredValue);
        const unitLabel = preferredDenom && preferredDenom.type === 'BILL' ? 'BILLS' : 'COINS';
        mainDenomLabel = preferredDenom && preferredDenom.type === 'BILL' ? 'Bills' : 'Coins';
        const preferredItem = breakdown.find(item => item.value === preferredValue);

        if (preferredItem) {
            mainCoinCount = preferredItem.count;
            mainCoinValue = preferredValue;
            preferenceLabel = `USING ₱${preferredValue} ${unitLabel} (${mainCoinCount} PCS = ₱${(mainCoinCount * preferredValue).toLocaleString('en-PH')})`;
        } else {
            preferenceLabel = `USING ₱${preferredValue} ${unitLabel}`;
        }
    }

    list.innerHTML = `
        <div class="breakdown-mode-label">${preferenceLabel}</div>
        ${breakdown.map(item => {
            const isMainCoin = state.coinPreference !== 'optimal' && item.value === parseInt(state.coinPreference, 10);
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

    const totalPieces = breakdown.reduce((sum, item) => sum + item.count, 0);
    const remainderNote = unrepresented > 0 ? `<div class="summary-remainder">+ ${formatCurrency(unrepresented)} under 25¢</div>` : '';

    if (state.coinPreference !== 'optimal' && mainCoinCount > 0) {
        const remainderPieces = totalPieces - mainCoinCount;
        summary.innerHTML = `
            <div class="summary-left">
                <div class="summary-label">₱${mainCoinValue} ${mainDenomLabel}</div>
                <div class="summary-count highlight">${mainCoinCount} pcs</div>
                ${remainderPieces > 0 ? `<div class="summary-remainder">+ ${remainderPieces} smaller change</div>` : ''}
                ${remainderNote}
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
                ${remainderNote}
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

    list.innerHTML = state.history.map((item, idx) => `
        <div class="history-item" data-index="${idx}">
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
    state.lastExpression = `${expression} =`;
    state.lastResult = result;
    updateDisplay();
    calculateBreakdown(result);
    showToast('Loaded from history');
}

// ===== PREFERENCE HANDLING =====
function handlePreferenceChange(preference) {
    vibrate(15);
    state.coinPreference = preference;

    elements.preferenceBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.preference === preference);
    });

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
    elements.resultDisplay.textContent = formatNumber(state.currentInput);

    let expression = '';
    if (state.previousInput !== '') {
        expression = `${formatNumber(state.previousInput)} ${state.operator || ''}`;
    } else if (state.lastExpression) {
        expression = state.lastExpression;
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
    if (typeof value === 'string') {
        if (value === '' || value === '-') return value || '0';
        if (value.includes('.')) {
            const isNegative = value.startsWith('-');
            const unsigned = isNegative ? value.slice(1) : value;
            const parts = unsigned.split('.');
            const intVal = parts[0] === '' ? 0 : parseFloat(parts[0]);
            if (isNaN(intVal)) return '0';
            const intFormatted = intVal.toLocaleString('en-PH');
            return `${isNegative ? '-' : ''}${intFormatted}.${parts[1]}`;
        }
    }

    const num = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(num)) return '0';

    if (num % 1 === 0) {
        return num.toLocaleString('en-PH');
    }

    return num.toLocaleString('en-PH', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 10
    });
}

function toggleBreakdown() {
    openModal();
}

function openModal() {
    const activeValue = parseInputValue(state.currentInput);
    if (activeValue > 0 && state.lastResult !== activeValue) {
        state.lastResult = activeValue;
        calculateBreakdown(activeValue);
    }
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

    if (toastTimer) {
        clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(() => {
        elements.toast.classList.remove('show');
        toastTimer = null;
    }, 2500);
}

function vibrate(pattern) {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
            navigator.vibrate(pattern);
        } catch (e) {
            // Ignore vibration errors in restricted environments
        }
    }
}

// ===== PREVENT ZOOM ON DOUBLE TAP =====
if (typeof document !== 'undefined') {
    let lastTouchEnd = 0;
    document.addEventListener('touchend', event => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) {
            event.preventDefault();
        }
        lastTouchEnd = now;
    }, false);

    document.addEventListener('DOMContentLoaded', init);
}

// Export for Node automated verification if running under CommonJS
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        DENOMINATIONS,
        cleanFloat,
        parseInputValue,
        computeOperation,
        roundToCentavos,
        getOptimalBreakdown,
        getPreferredCoinBreakdown,
        getBreakdownByPreference,
        formatNumber
    };
}
