/**
 * 鲨鲨银行个人账户页面逻辑
 * 展示户主信息、双品牌银行卡、北京时间每日万分之三利息明细与刮奖资金流水
 */
(function (global) {
  'use strict';

  const cfg = global.ScratchConfig;
  const storage = global.ScratchStorage;

  const dom = {};
  let appState = null;
  let hideBalance = false;
  let showFullCards = false;
  let sortDesc = true;

  function $(id) {
    return document.getElementById(id);
  }

  function cacheDom() {
    dom.bjtClock = $('bjt-clock');
    dom.ownerName = $('owner-name');
    dom.totalBalance = $('bank-total-balance');
    dom.btnToggleEye = $('btn-toggle-eye');
    dom.kpiPrincipal = $('kpi-principal');
    dom.kpiDays = $('kpi-days');
    dom.kpiTotalInterest = $('kpi-total-interest');
    dom.kpiScratchWon = $('kpi-scratch-won');
    dom.kpiTodayNext = $('kpi-today-next');
    dom.btnToggleCardNum = $('btn-toggle-card-num');

    dom.chartSummaryPill = $('chart-summary-pill');
    dom.chartWrap = $('interest-chart-wrap');

    dom.tabBtnInterest = $('tab-btn-interest');
    dom.tabBtnTransactions = $('tab-btn-transactions');
    dom.interestFilters = $('interest-filters');
    dom.filterMonth = $('filter-month');
    dom.filterDate = $('filter-date');
    dom.btnSortOrder = $('btn-sort-order');

    dom.panelInterest = $('panel-interest');
    dom.panelTransactions = $('panel-transactions');
    dom.interestTbody = $('interest-tbody');
    dom.txTbody = $('tx-tbody');
  }

  function updateClock() {
    const nowStr = storage.getBeijingDateTimeString();
    dom.bjtClock.textContent = '北京时间：' + nowStr;

    const todayStr = nowStr.slice(0, 10);
    if (appState && appState.bank.lastInterestDate && appState.bank.lastInterestDate < todayStr) {
      storage.ensureDailyInterestUpToToday(appState);
      storage.saveState(appState);
      renderAll();
    }
  }

  function renderSummary() {
    const bank = appState.bank;
    const interests = bank.dailyInterests || [];
    const totalInterest = interests.reduce(function (sum, item) {
      return storage.round2(sum + item.interest);
    }, 0);

    const todayRecord = interests.length > 0 ? interests[interests.length - 1] : null;
    const todayInterest = todayRecord ? todayRecord.interest : 0;
    const nextEstInterest = storage.round2(appState.balance * (bank.interestRate || 0.0003));

    dom.ownerName.textContent = bank.ownerName || cfg.BANK_CONFIG.ownerName;

    if (hideBalance) {
      dom.totalBalance.textContent = '¥••••••••';
      dom.kpiPrincipal.textContent = '¥••••••';
      dom.kpiTotalInterest.textContent = '+¥••••';
      dom.kpiScratchWon.textContent = '+¥••••';
      dom.kpiTodayNext.textContent = '+¥••• / +¥•••';
    } else {
      dom.totalBalance.textContent = storage.formatCurrency(appState.balance);
      dom.kpiPrincipal.textContent = storage.formatCurrency(bank.initialPrincipal);
      dom.kpiTotalInterest.textContent = '+' + storage.formatCurrency(totalInterest);
      dom.kpiScratchWon.textContent = '+' + storage.formatCurrency(appState.stats.totalWon || 0);
      dom.kpiTodayNext.textContent =
        '+' +
        storage.formatCurrency(todayInterest) +
        ' / +' +
        storage.formatCurrency(nextEstInterest);
    }

    dom.kpiDays.textContent = String(interests.length);
  }

  function renderChart() {
    const interests = appState.bank.dailyInterests || [];
    if (interests.length === 0) {
      dom.chartSummaryPill.textContent = '计息区间：尚未开始（起息日 2026-09-13）';
      dom.chartWrap.innerHTML =
        '<div style="padding:28px;text-align:center;color:#94a3b8;font-size:13px;">' +
        '当前北京时间早于 2026-09-13，将在起息日自动生成每日利息曲线。</div>';
      return;
    }

    const first = interests[0];
    const last = interests[interests.length - 1];
    dom.chartSummaryPill.textContent =
      '计息区间：' + first.date + ' 至 ' + last.date + '（共 ' + interests.length + ' 天）';

    const w = 920;
    const h = 230;
    const padL = 68;
    const padR = 26;
    const padT = 24;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const balances = interests.map(function (d) {
      return d.afterBalance;
    });
    const minVal = Math.min.apply(null, balances);
    const maxVal = Math.max.apply(null, balances);
    const span = Math.max(100, maxVal - minVal);

    const points = interests.map(function (d, idx) {
      const x =
        interests.length === 1
          ? padL + plotW / 2
          : padL + (idx / (interests.length - 1)) * plotW;
      const y = padT + plotH - ((d.afterBalance - minVal) / span) * plotH;
      return { x: x, y: y, data: d };
    });

    const linePath = points
      .map(function (p, i) {
        return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      })
      .join(' ');

    const areaPath =
      linePath +
      ' L' +
      points[points.length - 1].x.toFixed(1) +
      ' ' +
      (padT + plotH) +
      ' L' +
      points[0].x.toFixed(1) +
      ' ' +
      (padT + plotH) +
      ' Z';

    const midIdx = Math.floor(points.length / 2);
    const tickIndices =
      points.length <= 2 ? [0, points.length - 1] : [0, midIdx, points.length - 1];

    const yLabels = [
      { val: maxVal, y: padT + 4 },
      { val: (maxVal + minVal) / 2, y: padT + plotH / 2 + 4 },
      { val: minVal, y: padT + plotH + 4 }
    ];

    let svg =
      '<svg class="chart-svg" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" role="img" aria-label="资产与利息每日增长趋势图">' +
      '<defs>' +
      '<linearGradient id="chartAreaGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35" />' +
      '<stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02" />' +
      '</linearGradient>' +
      '</defs>';

    // 水平参考线与 Y 轴金额刻度
    yLabels.forEach(function (yl, idx) {
      const lineY = idx === 0 ? padT : idx === 1 ? padT + plotH / 2 : padT + plotH;
      svg +=
        '<line x1="' +
        padL +
        '" y1="' +
        lineY +
        '" x2="' +
        (w - padR) +
        '" y2="' +
        lineY +
        '" stroke="rgba(148,163,184,0.16)" stroke-dasharray="4 4" />';
      svg +=
        '<text x="' +
        (padL - 8) +
        '" y="' +
        yl.y +
        '" text-anchor="end" fill="#94a3b8" font-size="11">' +
        '¥' +
        Math.round(yl.val).toLocaleString('zh-CN') +
        '</text>';
    });

    svg += '<path d="' + areaPath + '" fill="url(#chartAreaGrad)" />';
    svg +=
      '<path d="' +
      linePath +
      '" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />';

    // 起点与终点高亮圆点
    [points[0], points[points.length - 1]].forEach(function (pt, idx) {
      svg +=
        '<circle cx="' +
        pt.x.toFixed(1) +
        '" cy="' +
        pt.y.toFixed(1) +
        '" r="4.5" fill="' +
        (idx === 1 ? '#fbbf24' : '#38bdf8') +
        '" stroke="#0f172a" stroke-width="2" />';
    });

    // X 轴日期刻度
    const seen = {};
    tickIndices.forEach(function (idx) {
      if (seen[idx] || !points[idx]) return;
      seen[idx] = true;
      const pt = points[idx];
      svg +=
        '<text x="' +
        pt.x.toFixed(1) +
        '" y="' +
        (h - 10) +
        '" text-anchor="middle" fill="#94a3b8" font-size="11">' +
        pt.data.date +
        '</text>';
    });

    svg += '</svg>';
    dom.chartWrap.innerHTML = svg;
  }

  function populateMonthFilter() {
    const interests = appState.bank.dailyInterests || [];
    const currentVal = dom.filterMonth.value || 'all';
    const months = [];
    const seen = {};

    interests.forEach(function (item) {
      const ym = item.date.slice(0, 7);
      if (!seen[ym]) {
        seen[ym] = true;
        months.push(ym);
      }
    });

    dom.filterMonth.innerHTML = '<option value="all">全部月份（' + months.length + '个月）</option>';
    months.forEach(function (ym) {
      const opt = document.createElement('option');
      opt.value = ym;
      opt.textContent = ym.replace('-', '年') + '月';
      dom.filterMonth.appendChild(opt);
    });

    if (currentVal === 'all' || seen[currentVal]) {
      dom.filterMonth.value = currentVal;
    }
  }

  function renderInterestTable() {
    const interests = appState.bank.dailyInterests || [];
    const monthFilter = dom.filterMonth.value;
    const dateSearch = (dom.filterDate.value || '').trim();
    const todayStr = storage.getBeijingDateString();
    const startStr = appState.bank.startDate || '2026-09-13';

    let rows = interests.map(function (item, idx) {
      return Object.assign({}, item, { seq: idx + 1 });
    });

    if (monthFilter && monthFilter !== 'all') {
      rows = rows.filter(function (r) {
        return r.date.indexOf(monthFilter) === 0;
      });
    }

    if (dateSearch) {
      rows = rows.filter(function (r) {
        return r.date.indexOf(dateSearch) !== -1;
      });
    }

    if (sortDesc) {
      rows = rows.slice().reverse();
    }

    if (rows.length === 0) {
      dom.interestTbody.innerHTML =
        '<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:28px;">没有匹配该筛选条件的每日利息记录</td></tr>';
      return;
    }

    dom.interestTbody.innerHTML = '';
    rows.forEach(function (r) {
      const tr = document.createElement('tr');
      let badgeHtml = '';
      if (r.date === startStr) {
        badgeHtml += '<span class="date-badge first">起息首日</span>';
      }
      if (r.date === todayStr) {
        badgeHtml += '<span class="date-badge today">今日</span>';
      }

      tr.innerHTML =
        '<td>#' +
        r.seq +
        '</td>' +
        '<td><strong>' +
        r.date +
        '</strong>' +
        badgeHtml +
        '</td>' +
        '<td>' +
        storage.formatCurrency(r.prevBalance) +
        '</td>' +
        '<td>0.03%（万分之三）</td>' +
        '<td class="amount-interest">+' +
        storage.formatCurrency(r.interest) +
        '</td>' +
        '<td><strong>' +
        storage.formatCurrency(r.afterBalance) +
        '</strong></td>';

      dom.interestTbody.appendChild(tr);
    });
  }

  function renderTransactionsTable() {
    const txs = appState.bank.transactions || [];
    if (txs.length === 0) {
      dom.txTbody.innerHTML =
        '<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:28px;">暂无账户交易记录</td></tr>';
      return;
    }

    const typeMap = {
      win: { label: '刮奖中奖', cls: 'win' },
      deposit: { label: '开户本金', cls: 'deposit' },
      spend: { label: '购彩支出', cls: 'spend' },
      refund: { label: '退票返还', cls: 'other' },
      refill: { label: '领币补给', cls: 'other' }
    };

    dom.txTbody.innerHTML = '';
    txs.forEach(function (tx) {
      const tr = document.createElement('tr');
      const meta = typeMap[tx.type] || { label: '账户变动', cls: 'other' };
      const isPositive = tx.amount >= 0;
      const amountText = (isPositive ? '+' : '-') + storage.formatCurrency(Math.abs(tx.amount));

      tr.innerHTML =
        '<td>' +
        tx.time +
        '</td>' +
        '<td><span class="tx-tag ' +
        meta.cls +
        '">' +
        meta.label +
        '</span></td>' +
        '<td>' +
        tx.title +
        '</td>' +
        '<td class="' +
        (isPositive ? 'amount-pos' : 'amount-neg') +
        '">' +
        amountText +
        '</td>' +
        '<td><strong>' +
        storage.formatCurrency(tx.balanceAfter) +
        '</strong></td>';

      dom.txTbody.appendChild(tr);
    });
  }

  function renderAll() {
    renderSummary();
    renderChart();
    populateMonthFilter();
    renderInterestTable();
    renderTransactionsTable();
  }

  function bindEvents() {
    dom.btnToggleEye.addEventListener('click', function () {
      hideBalance = !hideBalance;
      dom.btnToggleEye.textContent = hideBalance ? '🙈' : '👁️';
      renderSummary();
    });

    dom.btnToggleCardNum.addEventListener('click', function () {
      showFullCards = !showFullCards;
      dom.btnToggleCardNum.textContent = showFullCards ? '隐藏部分卡号' : '显示完整卡号';
      document.querySelectorAll('.card-number').forEach(function (el) {
        el.textContent = showFullCards ? el.dataset.full : el.dataset.masked;
      });
    });

    dom.tabBtnInterest.addEventListener('click', function () {
      dom.tabBtnInterest.classList.add('active');
      dom.tabBtnTransactions.classList.remove('active');
      dom.panelInterest.classList.remove('hidden');
      dom.panelTransactions.classList.add('hidden');
      dom.interestFilters.classList.remove('hidden');
    });

    dom.tabBtnTransactions.addEventListener('click', function () {
      dom.tabBtnTransactions.classList.add('active');
      dom.tabBtnInterest.classList.remove('active');
      dom.panelTransactions.classList.remove('hidden');
      dom.panelInterest.classList.add('hidden');
      dom.interestFilters.classList.add('hidden');
    });

    dom.filterMonth.addEventListener('change', renderInterestTable);
    dom.filterDate.addEventListener('input', renderInterestTable);

    dom.btnSortOrder.addEventListener('click', function () {
      sortDesc = !sortDesc;
      dom.btnSortOrder.textContent = sortDesc ? '排序：最新优先 ↓' : '排序：9月13日起 ↑';
      renderInterestTable();
    });
  }

  function init() {
    cacheDom();
    appState = storage.loadState();
    renderAll();
    bindEvents();
    updateClock();
    global.setInterval(updateClock, 1000);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
