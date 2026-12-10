/**
 * 本地持久化存储与鲨鲨银行账户/利息结算模块
 * 统一管理刮刮乐余额、北京时间每日万分之三利息与账户流水
 */
(function (global) {
  'use strict';

  function round2(num) {
    return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  /**
   * 获取当前北京时间 (UTC+8) 的日期字符串 YYYY-MM-DD
   */
  function getBeijingDateString(dateObj) {
    const baseMs = dateObj ? dateObj.getTime() : Date.now();
    const bjt = new Date(baseMs + 8 * 3600 * 1000);
    return (
      bjt.getUTCFullYear() +
      '-' +
      pad2(bjt.getUTCMonth() + 1) +
      '-' +
      pad2(bjt.getUTCDate())
    );
  }

  /**
   * 获取当前北京时间 (UTC+8) 的日期时间字符串 YYYY-MM-DD HH:mm:ss
   */
  function getBeijingDateTimeString(dateObj) {
    const baseMs = dateObj ? dateObj.getTime() : Date.now();
    const bjt = new Date(baseMs + 8 * 3600 * 1000);
    return (
      bjt.getUTCFullYear() +
      '-' +
      pad2(bjt.getUTCMonth() + 1) +
      '-' +
      pad2(bjt.getUTCDate()) +
      ' ' +
      pad2(bjt.getUTCHours()) +
      ':' +
      pad2(bjt.getUTCMinutes()) +
      ':' +
      pad2(bjt.getUTCSeconds())
    );
  }

  /**
   * 日期字符串加 N 天 (基于 YYYY-MM-DD 纯日期计算，不受夏令时/时区影响)
   */
  function addDays(dateStr, days) {
    const parts = dateStr.split('-').map(Number);
    const utcMs = Date.UTC(parts[0], parts[1] - 1, parts[2] + days);
    const d = new Date(utcMs);
    return (
      d.getUTCFullYear() +
      '-' +
      pad2(d.getUTCMonth() + 1) +
      '-' +
      pad2(d.getUTCDate())
    );
  }

  function formatCurrency(num, withDecimals) {
    const val = round2(num || 0);
    const decimals = withDecimals === false && Number.isInteger(val) ? 0 : 2;
    return (
      '¥' +
      val.toLocaleString('zh-CN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: 2
      })
    );
  }

  function getDefaults() {
    const cfg = global.ScratchConfig;
    const bankCfg = cfg.BANK_CONFIG;
    return {
      balance: round2(bankCfg.initialPrincipal),
      muted: false,
      bank: {
        bankName: bankCfg.bankName,
        ownerName: bankCfg.ownerName,
        initialPrincipal: round2(bankCfg.initialPrincipal),
        interestRate: bankCfg.dailyInterestRate,
        startDate: bankCfg.interestStartDate,
        lastInterestDate: null,
        dailyInterests: [],
        transactions: [
          {
            id: 'tx-init-20260913',
            time: bankCfg.interestStartDate + ' 09:00:00',
            type: 'deposit',
            title: '开户初始本金存入 · 鲨鲨银行',
            amount: round2(bankCfg.initialPrincipal),
            balanceAfter: round2(bankCfg.initialPrincipal)
          }
        ]
      },
      stats: {
        totalCards: 0,
        winCards: 0,
        totalSpent: 0,
        totalWon: 0,
        bestWin: 0
      },
      history: []
    };
  }

  /**
   * 按北京时间从 2026-09-13 起逐日结算前一日余额的万分之三利息
   */
  function ensureDailyInterestUpToToday(state) {
    const bank = state.bank;
    const todayBJT = getBeijingDateString();
    const startDate = bank.startDate || '2026-09-13';
    const rate = bank.interestRate || 0.0003;

    if (todayBJT < startDate) {
      return state;
    }

    let nextDate = bank.lastInterestDate ? addDays(bank.lastInterestDate, 1) : startDate;
    let runningBalance = round2(state.balance);
    let updated = false;

    while (nextDate <= todayBJT) {
      const prevBalance = runningBalance;
      const interest = round2(prevBalance * rate);
      const afterBalance = round2(prevBalance + interest);

      bank.dailyInterests.push({
        date: nextDate,
        prevBalance: prevBalance,
        rate: rate,
        interest: interest,
        afterBalance: afterBalance
      });

      runningBalance = afterBalance;
      bank.lastInterestDate = nextDate;
      nextDate = addDays(nextDate, 1);
      updated = true;
    }

    if (updated) {
      state.balance = runningBalance;
    }
    return state;
  }

  function recordTransaction(state, type, title, amount) {
    const delta = round2(amount);
    state.balance = round2(state.balance + delta);

    if (!state.bank.transactions) {
      state.bank.transactions = [];
    }

    state.bank.transactions.unshift({
      id: 'tx-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
      time: getBeijingDateTimeString(),
      type: type,
      title: title,
      amount: delta,
      balanceAfter: state.balance
    });

    if (state.bank.transactions.length > 100) {
      state.bank.transactions = state.bank.transactions.slice(0, 100);
    }
  }

  function loadState() {
    const defaults = getDefaults();
    let state = defaults;
    try {
      const raw = global.localStorage.getItem(global.ScratchConfig.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = {
          balance:
            typeof parsed.balance === 'number' && parsed.balance >= 0
              ? round2(parsed.balance)
              : defaults.balance,
          muted: Boolean(parsed.muted),
          bank: Object.assign({}, defaults.bank, parsed.bank || {}),
          stats: Object.assign({}, defaults.stats, parsed.stats || {}),
          history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : []
        };
        if (!Array.isArray(state.bank.dailyInterests)) {
          state.bank.dailyInterests = [];
        }
        if (!Array.isArray(state.bank.transactions)) {
          state.bank.transactions = defaults.bank.transactions;
        }
      }
    } catch (e) {
      state = defaults;
    }

    ensureDailyInterestUpToToday(state);
    saveState(state);
    return state;
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(global.ScratchConfig.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // 忽略无痕模式或存储配额限制错误
    }
  }

  function resetState() {
    const fresh = getDefaults();
    ensureDailyInterestUpToToday(fresh);
    saveState(fresh);
    return fresh;
  }

  global.ScratchStorage = {
    round2: round2,
    formatCurrency: formatCurrency,
    getBeijingDateString: getBeijingDateString,
    getBeijingDateTimeString: getBeijingDateTimeString,
    ensureDailyInterestUpToToday: ensureDailyInterestUpToToday,
    recordTransaction: recordTransaction,
    loadState: loadState,
    saveState: saveState,
    resetState: resetState
  };
})(window);
