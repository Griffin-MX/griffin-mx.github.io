/**
 * 幸运刮刮乐主控制器
 */
(function (global) {
  'use strict';

  const cfg = global.ScratchConfig;
  const audio = global.ScratchAudio;
  const particles = global.ScratchParticles;
  const storage = global.ScratchStorage;
  const ScratchLayer = global.ScratchLayer;

  const dom = {};
  let appState = null;
  let selectedTypeId = 'lucky10';
  let brushRadius = 22;
  let serialCounter = 1001;
  let currentTicket = null;
  let winLayer = null;
  let playLayer = null;
  let diyLayer = null;
  let toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function pickWeighted(items) {
    let total = 0;
    for (let i = 0; i < items.length; i++) {
      total += items[i].weight;
    }
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) {
      r -= items[i].weight;
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function formatTwoDigit(num) {
    return num < 10 ? '0' + num : String(num);
  }

  function nextSerial() {
    serialCounter += 1;
    const now = new Date();
    const mm = formatTwoDigit(now.getMonth() + 1);
    const dd = formatTwoDigit(now.getDate());
    return 'NO. ' + now.getFullYear() + mm + dd + '-' + String(serialCounter).padStart(4, '0');
  }

  function showToast(msg) {
    if (!dom.toast) return;
    dom.toast.textContent = msg;
    dom.toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      dom.toast.classList.add('hidden');
    }, 2400);
  }

  function cacheDom() {
    dom.fxCanvas = $('fx-canvas');
    dom.balanceDisplay = $('balance-display');
    dom.btnRefill = $('btn-refill');
    dom.btnOpenDiy = $('btn-open-diy');
    dom.btnOpenHistory = $('btn-open-history');
    dom.btnOpenRules = $('btn-open-rules');
    dom.btnToggleMute = $('btn-toggle-mute');
    dom.ticketShop = $('ticket-shop');
    dom.progressText = $('scratch-progress-text');
    dom.progressFill = $('scratch-progress-fill');
    dom.btnRevealAll = $('btn-reveal-all');
    dom.btnBuyAgain = $('btn-buy-again');
    dom.btnResetData = $('btn-reset-data');

    dom.statTotalCards = $('stat-total-cards');
    dom.statWinCards = $('stat-win-cards');
    dom.statTotalWon = $('stat-total-won');
    dom.statBestWin = $('stat-best-win');

    dom.ticketCard = $('ticket-card');
    dom.ticketBadge = $('ticket-badge');
    dom.ticketTitle = $('ticket-title');
    dom.ticketSubtitle = $('ticket-subtitle');
    dom.ticketPrice = $('ticket-price');
    dom.ticketSerial = $('ticket-serial');

    dom.standardBody = $('standard-ticket-body');
    dom.diyBody = $('diy-ticket-body');

    dom.winNumbersGrid = $('winning-numbers');
    dom.playCellsGrid = $('play-cells');
    dom.winZoneStatus = $('win-zone-status');
    dom.playZoneStatus = $('play-zone-status');
    dom.diyZoneStatus = $('diy-zone-status');

    dom.canvasWin = $('canvas-win');
    dom.canvasPlay = $('canvas-play');
    dom.canvasDiy = $('canvas-diy');

    dom.diyPrizeText = $('diy-prize-text');
    dom.diyNoteText = $('diy-note-text');

    dom.resultBar = $('ticket-result-bar');
    dom.resultMessage = $('result-message');
    dom.btnStageNext = $('btn-stage-next');

    dom.historyList = $('history-list');
    dom.diyForm = $('diy-form');
    dom.diyInputTitle = $('diy-input-title');
    dom.diyInputPrize = $('diy-input-prize');
    dom.diyInputNote = $('diy-input-note');
    dom.diyPresets = $('diy-presets');
    dom.toast = $('toast');
  }

  function renderShop() {
    const types = Object.values(cfg.TICKET_TYPES);
    dom.ticketShop.innerHTML = '';

    types.forEach(function (t) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-item' + (t.id === selectedTypeId && (!currentTicket || !currentTicket.isDiy) ? ' active' : '');
      btn.dataset.typeId = t.id;

      btn.innerHTML =
        '<div class="shop-item-info">' +
          '<div class="shop-item-top">' +
            '<span class="shop-item-name">' + t.name + '</span>' +
            '<span class="shop-tag">' + t.badge + '</span>' +
          '</div>' +
          '<div class="shop-item-desc">最高奖金 ¥' + t.maxPrize + ' · ' + t.cellCount + ' 格</div>' +
        '</div>' +
        '<div class="shop-item-price">¥' + t.price + '</div>';

      btn.addEventListener('click', function () {
        audio.playClick();
        issuePaidTicket(t.id);
      });

      dom.ticketShop.appendChild(btn);
    });
  }

  function updateHeaderAndStats() {
    dom.balanceDisplay.textContent = storage.formatCurrency(appState.balance);
    dom.btnToggleMute.textContent = appState.muted ? '🔇' : '🔊';
    dom.btnToggleMute.title = appState.muted ? '取消静音' : '静音';

    dom.statTotalCards.textContent = String(appState.stats.totalCards);
    dom.statWinCards.textContent = String(appState.stats.winCards);
    dom.statTotalWon.textContent = storage.formatCurrency(appState.stats.totalWon, false);
    dom.statBestWin.textContent = storage.formatCurrency(appState.stats.bestWin, false);
  }

  function generateStandardTicket(typeId, isStarterFree) {
    const spec = cfg.TICKET_TYPES[typeId];
    const numberPool = [];
    for (let n = 1; n <= 49; n++) {
      numberPool.push(n);
    }
    const shuffledNums = shuffle(numberPool);
    const winningNumbers = shuffledNums.slice(0, spec.winCount).sort(function (a, b) {
      return a - b;
    });
    const nonWinningPool = shuffledNums.slice(spec.winCount);

    const dist = pickWeighted(spec.winDistribution);
    const hitCount = Math.min(spec.cellCount, dist.hits);
    const cells = [];

    // 生成中奖格
    for (let i = 0; i < hitCount; i++) {
      const basePrize = pickWeighted(spec.prizePool).amount;
      const isSpecial = Math.random() < spec.specialSymbol.chance * 4;
      if (isSpecial) {
        const wonAmount = basePrize * spec.specialSymbol.multiplier;
        cells.push({
          display: spec.specialSymbol.icon,
          isSpecial: true,
          basePrize: basePrize,
          wonAmount: wonAmount,
          isWinner: true,
          tag: spec.specialSymbol.multiplier > 1 ? '×' + spec.specialSymbol.multiplier : '即中'
        });
      } else {
        const matchedNum = winningNumbers[Math.floor(Math.random() * winningNumbers.length)];
        cells.push({
          display: formatTwoDigit(matchedNum),
          isSpecial: false,
          basePrize: basePrize,
          wonAmount: basePrize,
          isWinner: true,
          tag: '命中'
        });
      }
    }

    // 生成未中奖干扰格
    for (let j = 0; j < spec.cellCount - hitCount; j++) {
      const decoyNum = nonWinningPool[j % nonWinningPool.length];
      const decoyPrize = pickWeighted(spec.prizePool).amount;
      cells.push({
        display: formatTwoDigit(decoyNum),
        isSpecial: false,
        basePrize: decoyPrize,
        wonAmount: 0,
        isWinner: false,
        tag: ''
      });
    }

    const finalCells = shuffle(cells);
    const totalPrize = finalCells.reduce(function (sum, c) {
      return sum + c.wonAmount;
    }, 0);

    return {
      isDiy: false,
      isStarterFree: Boolean(isStarterFree),
      spec: spec,
      cost: isStarterFree ? 0 : spec.price,
      serial: nextSerial(),
      winningNumbers: winningNumbers,
      cells: finalCells,
      totalPrize: totalPrize,
      hasStarted: false,
      settled: false
    };
  }

  function destroyLayers() {
    if (winLayer) {
      winLayer.destroy();
      winLayer = null;
    }
    if (playLayer) {
      playLayer.destroy();
      playLayer = null;
    }
    if (diyLayer) {
      diyLayer.destroy();
      diyLayer = null;
    }
  }

  function updateProgressUI(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    dom.progressText.textContent = '已刮 ' + clamped + '%';
    dom.progressFill.style.width = clamped + '%';
  }

  function renderStandardTicket(ticket) {
    destroyLayers();
    currentTicket = ticket;

    dom.standardBody.classList.remove('hidden');
    dom.diyBody.classList.add('hidden');

    dom.ticketCard.className = 'ticket-card pop-in ' + ticket.spec.themeClass;
    dom.ticketBadge.textContent = ticket.isStarterFree ? '🎁 开局免费体验' : ticket.spec.badge;
    dom.ticketTitle.textContent = ticket.spec.name;
    dom.ticketSubtitle.textContent = ticket.spec.subtitle;
    dom.ticketPrice.textContent = ticket.isStarterFree ? '免费' : '¥' + ticket.spec.price;
    dom.ticketSerial.textContent = ticket.serial;

    // 渲染中奖号码
    dom.winNumbersGrid.innerHTML = '';
    ticket.winningNumbers.forEach(function (num) {
      const ball = document.createElement('div');
      ball.className = 'win-ball';
      ball.textContent = formatTwoDigit(num);
      dom.winNumbersGrid.appendChild(ball);
    });

    // 渲染我的号码网格
    dom.playCellsGrid.innerHTML = '';
    dom.playCellsGrid.className = 'play-cells-grid' + (ticket.spec.columns === 3 ? ' cols-3' : '');

    ticket.cells.forEach(function (cell, idx) {
      const el = document.createElement('div');
      el.className = 'play-cell';
      el.dataset.index = String(idx);
      el.innerHTML =
        '<div class="play-cell-num' + (cell.isSpecial ? ' is-special' : '') + '">' + cell.display + '</div>' +
        '<div class="play-cell-prize">¥' + cell.basePrize + '</div>';
      dom.playCellsGrid.appendChild(el);
    });

    dom.winZoneStatus.textContent = '未刮开';
    dom.winZoneStatus.classList.remove('done');
    dom.playZoneStatus.textContent = '未刮开';
    dom.playZoneStatus.classList.remove('done');

    dom.resultBar.className = 'ticket-result-bar state-idle';
    dom.resultMessage.textContent = '按住鼠标左键或手指滑动涂层即可刮奖 👆';
    dom.btnStageNext.classList.add('hidden');
    dom.btnRevealAll.disabled = false;
    updateProgressUI(0);

    const syncTotalProgress = function () {
      const p1 = winLayer ? winLayer.progress : 0;
      const p2 = playLayer ? playLayer.progress : 0;
      updateProgressUI(p1 * 0.3 + p2 * 0.7);
    };

    const markStarted = function () {
      ticket.hasStarted = true;
    };

    const checkBothRevealed = function () {
      if (winLayer && winLayer.revealed && playLayer && playLayer.revealed) {
        settleStandardTicket();
      }
    };

    global.requestAnimationFrame(function () {
      winLayer = new ScratchLayer(dom.canvasWin, {
        brushRadius: brushRadius,
        autoRevealThreshold: 62,
        foilStyle: Object.assign({}, ticket.spec.foilStyle, { label: '刮开中奖号码' }),
        onFirstScratch: markStarted,
        onProgress: function (pct) {
          dom.winZoneStatus.textContent = pct >= 100 ? '已揭晓' : '已刮 ' + pct + '%';
          syncTotalProgress();
        },
        onReveal: function () {
          dom.winZoneStatus.textContent = '已揭晓';
          dom.winZoneStatus.classList.add('done');
          syncTotalProgress();
          checkBothRevealed();
        }
      });

      playLayer = new ScratchLayer(dom.canvasPlay, {
        brushRadius: brushRadius,
        autoRevealThreshold: 66,
        foilStyle: ticket.spec.foilStyle,
        onFirstScratch: markStarted,
        onProgress: function (pct) {
          dom.playZoneStatus.textContent = pct >= 100 ? '已揭晓' : '已刮 ' + pct + '%';
          syncTotalProgress();
        },
        onReveal: function () {
          dom.playZoneStatus.textContent = '已揭晓';
          dom.playZoneStatus.classList.add('done');
          syncTotalProgress();
          checkBothRevealed();
        }
      });
    });

    renderShop();
  }

  function settleStandardTicket() {
    if (!currentTicket || currentTicket.isDiy || currentTicket.settled) return;
    currentTicket.settled = true;
    dom.btnRevealAll.disabled = true;

    // 高亮中奖格子
    const cellNodes = dom.playCellsGrid.querySelectorAll('.play-cell');
    currentTicket.cells.forEach(function (cell, idx) {
      if (cell.isWinner && cellNodes[idx]) {
        cellNodes[idx].classList.add('is-winner');
        const tagEl = document.createElement('span');
        tagEl.className = 'win-tag';
        tagEl.textContent = cell.tag;
        cellNodes[idx].appendChild(tagEl);
      }
    });

    const won = currentTicket.totalPrize;
    const isWin = won > 0;
    const isBigWin = won >= currentTicket.spec.price * 5;

    if (isWin) {
      storage.recordTransaction(
        appState,
        'win',
        '刮刮乐中奖 · ' + currentTicket.spec.name,
        won
      );
    }
    appState.stats.totalCards += 1;
    appState.stats.totalSpent += currentTicket.cost;
    appState.stats.totalWon = storage.round2(appState.stats.totalWon + won);
    if (isWin) {
      appState.stats.winCards += 1;
    }
    if (won > appState.stats.bestWin) {
      appState.stats.bestWin = won;
    }

    const now = new Date();
    const timeStr =
      formatTwoDigit(now.getHours()) +
      ':' +
      formatTwoDigit(now.getMinutes()) +
      ':' +
      formatTwoDigit(now.getSeconds());

    appState.history.unshift({
      name: currentTicket.spec.name,
      cost: currentTicket.cost,
      prize: won,
      time: timeStr
    });
    if (appState.history.length > 30) {
      appState.history = appState.history.slice(0, 30);
    }

    storage.saveState(appState);
    updateHeaderAndStats();

    if (isWin) {
      dom.resultBar.className = 'ticket-result-bar state-win';
      dom.resultMessage.textContent = isBigWin
        ? '🎉 大奖降临！恭喜中得 ¥' + won + ' 元！'
        : '✨ 恭喜中奖！本张共收获 ¥' + won + ' 元！';
      audio.playWin(isBigWin);
      particles.burstConfetti(isBigWin);
    } else {
      dom.resultBar.className = 'ticket-result-bar state-lose';
      dom.resultMessage.textContent = '💨 差一点就中啦，祝下一张好运爆棚！';
      audio.playLose();
    }

    dom.btnStageNext.classList.remove('hidden');
  }

  function renderDiyTicket(title, prizeText, noteText) {
    destroyLayers();
    currentTicket = {
      isDiy: true,
      cost: 0,
      hasStarted: false,
      settled: false
    };

    dom.standardBody.classList.add('hidden');
    dom.diyBody.classList.remove('hidden');

    dom.ticketCard.className = 'ticket-card pop-in theme-diy';
    dom.ticketBadge.textContent = '🎨 自定义刮刮乐';
    dom.ticketTitle.textContent = title;
    dom.ticketSubtitle.textContent = '刮开下方银色惊喜区，揭晓专属礼物或彩蛋！';
    dom.ticketPrice.textContent = 'DIY';
    dom.ticketSerial.textContent = nextSerial();

    dom.diyPrizeText.textContent = prizeText;
    dom.diyNoteText.textContent = noteText || '祝你幸运一整天！';
    dom.diyZoneStatus.textContent = '未刮开';
    dom.diyZoneStatus.classList.remove('done');

    dom.resultBar.className = 'ticket-result-bar state-idle';
    dom.resultMessage.textContent = '请刮开惊喜涂层查看内容 🎁';
    dom.btnStageNext.classList.add('hidden');
    dom.btnRevealAll.disabled = false;
    updateProgressUI(0);

    global.requestAnimationFrame(function () {
      diyLayer = new ScratchLayer(dom.canvasDiy, {
        brushRadius: brushRadius,
        autoRevealThreshold: 64,
        foilStyle: {
          primary: '#d8b4fe',
          secondary: '#a855f7',
          highlight: '#f3e8ff',
          label: '刮开揭晓专属惊喜 ✨',
          accent: '#6b21a8'
        },
        onFirstScratch: function () {
          currentTicket.hasStarted = true;
        },
        onProgress: function (pct) {
          dom.diyZoneStatus.textContent = pct >= 100 ? '已揭晓' : '已刮 ' + pct + '%';
          updateProgressUI(pct);
        },
        onReveal: function () {
          currentTicket.settled = true;
          dom.diyZoneStatus.textContent = '已揭晓';
          dom.diyZoneStatus.classList.add('done');
          dom.btnRevealAll.disabled = true;
          updateProgressUI(100);
          dom.resultBar.className = 'ticket-result-bar state-win';
          dom.resultMessage.textContent = '🎉 惊喜已揭晓：' + prizeText;
          dom.btnStageNext.classList.remove('hidden');
          audio.playWin(false);
          particles.burstConfetti(false);
        }
      });
    });

    renderShop();
  }

  function issuePaidTicket(typeId) {
    const spec = cfg.TICKET_TYPES[typeId];
    if (!spec) return;

    // 若当前是一张未开始刮且已扣款的票，切票时原价退回
    if (currentTicket && !currentTicket.isDiy && !currentTicket.hasStarted && !currentTicket.settled && currentTicket.cost > 0) {
      storage.recordTransaction(
        appState,
        'refund',
        '刮刮乐退票 · ' + currentTicket.spec.name,
        currentTicket.cost
      );
    }

    if (appState.balance < spec.price) {
      updateHeaderAndStats();
      showToast('余额不足 ¥' + spec.price + '，点击右上角「+ 领币」可免费补充！');
      return;
    }

    selectedTypeId = typeId;
    storage.recordTransaction(
      appState,
      'spend',
      '购买刮刮乐 · ' + spec.name,
      -spec.price
    );
    storage.saveState(appState);
    updateHeaderAndStats();
    audio.playBuy();

    const ticket = generateStandardTicket(typeId, false);
    renderStandardTicket(ticket);
  }

  function openModal(modalId) {
    const el = $(modalId);
    if (!el) return;
    if (modalId === 'modal-history') {
      renderHistory();
    }
    el.classList.remove('hidden');
  }

  function closeModal(modalId) {
    const el = $(modalId);
    if (el) el.classList.add('hidden');
  }

  function renderHistory() {
    if (!appState.history || appState.history.length === 0) {
      dom.historyList.innerHTML = '<div class="history-empty">还没有刮奖记录，快去刮开第一张吧！</div>';
      return;
    }

    dom.historyList.innerHTML = '';
    appState.history.forEach(function (item) {
      const row = document.createElement('div');
      row.className = 'history-row';
      const costText = item.cost === 0 ? '免费体验' : '花费 ¥' + item.cost;
      const prizeClass = item.prize > 0 ? 'win' : 'lose';
      const prizeText = item.prize > 0 ? '+¥' + item.prize : '未中奖';

      row.innerHTML =
        '<div class="history-left">' +
          '<strong>' + item.name + '</strong>' +
          '<span>' + item.time + '</span>' +
        '</div>' +
        '<div class="history-right">' +
          '<span class="history-prize ' + prizeClass + '">' + prizeText + '</span>' +
          '<span class="history-cost">' + costText + '</span>' +
        '</div>';

      dom.historyList.appendChild(row);
    });
  }

  function bindEvents() {
    dom.btnRefill.addEventListener('click', function () {
      audio.playBuy();
      storage.recordTransaction(
        appState,
        'refill',
        '刮刮乐账户领币补给',
        cfg.DAILY_REFILL_AMOUNT
      );
      storage.saveState(appState);
      updateHeaderAndStats();
      showToast('已领取免费游戏币 +¥' + cfg.DAILY_REFILL_AMOUNT + ' 🎉');
    });

    dom.btnToggleMute.addEventListener('click', function () {
      appState.muted = !appState.muted;
      audio.setMuted(appState.muted);
      storage.saveState(appState);
      updateHeaderAndStats();
      if (!appState.muted) audio.playClick();
    });

    dom.btnOpenRules.addEventListener('click', function () {
      audio.playClick();
      openModal('modal-rules');
    });

    dom.btnOpenHistory.addEventListener('click', function () {
      audio.playClick();
      openModal('modal-history');
    });

    dom.btnOpenDiy.addEventListener('click', function () {
      audio.playClick();
      openModal('modal-diy');
    });

    document.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        audio.playClick();
        closeModal(btn.dataset.close);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          closeModal(backdrop.id);
        }
      });
    });

    document.querySelectorAll('.brush-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        audio.playClick();
        document.querySelectorAll('.brush-btn').forEach(function (b) {
          b.classList.remove('active');
        });
        btn.classList.add('active');
        brushRadius = Number(btn.dataset.radius) || 22;

        if (winLayer) winLayer.options.brushRadius = brushRadius;
        if (playLayer) playLayer.options.brushRadius = brushRadius;
        if (diyLayer) diyLayer.options.brushRadius = brushRadius;
      });
    });

    dom.btnRevealAll.addEventListener('click', function () {
      if (!currentTicket || currentTicket.settled) return;
      if (currentTicket.isDiy) {
        if (diyLayer) diyLayer.revealAll(false);
      } else {
        if (winLayer && !winLayer.revealed) winLayer.revealAll(false);
        if (playLayer && !playLayer.revealed) playLayer.revealAll(false);
      }
    });

    const handleNextTicket = function () {
      audio.playClick();
      issuePaidTicket(selectedTypeId);
    };

    dom.btnBuyAgain.addEventListener('click', handleNextTicket);
    dom.btnStageNext.addEventListener('click', handleNextTicket);

    dom.btnResetData.addEventListener('click', function () {
      if (!global.confirm('确定要重置余额、统计和战绩记录吗？')) return;
      appState = storage.resetState();
      audio.setMuted(appState.muted);
      updateHeaderAndStats();
      const starter = generateStandardTicket('lucky10', true);
      selectedTypeId = 'lucky10';
      renderStandardTicket(starter);
      showToast('已重置数据并赠送开局体验券');
    });

    // DIY 预设快捷标签
    cfg.DIY_PRESETS.forEach(function (preset) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'preset-chip';
      chip.textContent = preset.label;
      chip.addEventListener('click', function () {
        audio.playClick();
        dom.diyInputPrize.value = preset.label;
      });
      dom.diyPresets.appendChild(chip);
    });

    dom.diyForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const title = dom.diyInputTitle.value.trim() || '惊喜刮刮乐';
      const prize = dom.diyInputPrize.value.trim() || '神秘大奖 🎁';
      const note = dom.diyInputNote.value.trim();

      // 若当前是一张未刮的付费票，先退还票款
      if (currentTicket && !currentTicket.isDiy && !currentTicket.hasStarted && !currentTicket.settled && currentTicket.cost > 0) {
        storage.recordTransaction(
          appState,
          'refund',
          '刮刮乐退票 · ' + currentTicket.spec.name,
          currentTicket.cost
        );
        storage.saveState(appState);
        updateHeaderAndStats();
      }

      closeModal('modal-diy');
      audio.playBuy();
      renderDiyTicket(title, prize, note);
    });

    // 窗口缩放时，仅重绘尚未开刮的涂层，避免破坏正在刮的进度
    let resizeTimer = null;
    global.addEventListener('resize', function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (winLayer && !winLayer.hasStarted && !winLayer.revealed) winLayer.setupCanvas();
        if (playLayer && !playLayer.hasStarted && !playLayer.revealed) playLayer.setupCanvas();
        if (diyLayer && !diyLayer.hasStarted && !diyLayer.revealed) diyLayer.setupCanvas();
      }, 150);
    });
  }

  function init() {
    cacheDom();
    particles.init(dom.fxCanvas);

    appState = storage.loadState();
    audio.setMuted(appState.muted);

    updateHeaderAndStats();
    bindEvents();

    // 页面打开即赠送一张免费体验票，开箱即可直接刮奖
    const starterTicket = generateStandardTicket(selectedTypeId, true);
    renderStandardTicket(starterTicket);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
