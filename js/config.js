/**
 * 刮刮乐票种与奖池配置
 * 所有金额单位：元（虚拟游戏币）
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'lucky_scratch_web_v2';
  const INITIAL_BALANCE = 2000000;
  const DAILY_REFILL_AMOUNT = 100;

  const BANK_CONFIG = {
    bankName: '鲨鲨银行',
    bankEnName: 'SHARK SHARK BANK',
    ownerName: '夏斯斯',
    ownerEnName: 'XIA SISI',
    initialPrincipal: 2000000,
    dailyInterestRate: 0.0003, // 万分之三
    interestStartDate: '2026-09-13' // 北京时间起始日期
  };

  /**
   * 票种定义
   * - id: 票种标识
   * - name: 票面标题
   * - subtitle: 副标题 / 玩法一句话
   * - price: 单张面值
   * - themeClass: CSS 主题类名
   * - badge: 票面角标
   * - winCount: 中奖号码数量
   * - cellCount: 我的号码/刮奖格数量
   * - columns: 格子列数
   * - foilStyle: 涂层风格配置
   * - specialSymbol: 特殊即中符号配置（如出现直接中奖或翻倍）
   * - prizeTiers: 奖金等级及权重（用于生成号码下方奖金，并按合理返奖率控制中奖）
   * - winProbability: 每个格子命中中奖号码或特殊符号的综合概率分布
   */
  const TICKET_TYPES = {
    lucky10: {
      id: 'lucky10',
      name: '好运十倍',
      subtitle: '中奖号码与我的号码一致即中对应奖金，出现「💰」直接翻倍！',
      price: 10,
      maxPrize: 500,
      themeClass: 'theme-crimson',
      badge: '经典热销',
      winCount: 2,
      cellCount: 8,
      columns: 4,
      foilStyle: {
        primary: '#c9cfd8',
        secondary: '#9aa3b0',
        highlight: '#eef2f7',
        label: '刮开涂层 · 赢取好运',
        accent: '#d4af37'
      },
      specialSymbol: {
        icon: '💰',
        label: '双倍财源',
        multiplier: 2,
        chance: 0.045
      },
      prizePool: [
        { amount: 5, weight: 32 },
        { amount: 10, weight: 30 },
        { amount: 20, weight: 18 },
        { amount: 50, weight: 11 },
        { amount: 100, weight: 6 },
        { amount: 200, weight: 2.3 },
        { amount: 500, weight: 0.7 }
      ],
      // 整张票中奖数量分布（权重）
      winDistribution: [
        { hits: 0, weight: 52 },
        { hits: 1, weight: 32 },
        { hits: 2, weight: 11 },
        { hits: 3, weight: 4 },
        { hits: 4, weight: 1 }
      ]
    },

    gold20: {
      id: 'gold20',
      name: '黄金宝藏',
      subtitle: '12格寻宝阵！匹配中奖号赢高额奖金，出现「👑」直接中5倍该格奖金！',
      price: 20,
      maxPrize: 2000,
      themeClass: 'theme-gold',
      badge: '高额头奖',
      winCount: 3,
      cellCount: 12,
      columns: 4,
      foilStyle: {
        primary: '#dfd3b2',
        secondary: '#b29d6a',
        highlight: '#fbf5e4',
        label: '轻刮金箔 · 开启宝藏',
        accent: '#8a6612'
      },
      specialSymbol: {
        icon: '👑',
        label: '皇冠五倍',
        multiplier: 5,
        chance: 0.035
      },
      prizePool: [
        { amount: 10, weight: 28 },
        { amount: 20, weight: 28 },
        { amount: 40, weight: 20 },
        { amount: 100, weight: 14 },
        { amount: 200, weight: 6.5 },
        { amount: 500, weight: 2.7 },
        { amount: 2000, weight: 0.8 }
      ],
      winDistribution: [
        { hits: 0, weight: 46 },
        { hits: 1, weight: 31 },
        { hits: 2, weight: 14 },
        { hits: 3, weight: 6.5 },
        { hits: 4, weight: 2.5 }
      ]
    },

    festive5: {
      id: 'festive5',
      name: '福气满满',
      subtitle: '轻松小额刮一刮！匹配中奖号或刮出「🧧」红包即刻派奖！',
      price: 5,
      maxPrize: 200,
      themeClass: 'theme-emerald',
      badge: '趣味轻松',
      winCount: 2,
      cellCount: 6,
      columns: 3,
      foilStyle: {
        primary: '#c3d7cf',
        secondary: '#8ca99e',
        highlight: '#ebf5f1',
        label: '刮开见喜 · 好事发生',
        accent: '#235c47'
      },
      specialSymbol: {
        icon: '🧧',
        label: '福运红包',
        multiplier: 1,
        chance: 0.06
      },
      prizePool: [
        { amount: 2, weight: 30 },
        { amount: 5, weight: 35 },
        { amount: 10, weight: 18 },
        { amount: 20, weight: 10 },
        { amount: 50, weight: 5 },
        { amount: 100, weight: 1.5 },
        { amount: 200, weight: 0.5 }
      ],
      winDistribution: [
        { hits: 0, weight: 50 },
        { hits: 1, weight: 34 },
        { hits: 2, weight: 12 },
        { hits: 3, weight: 4 }
      ]
    }
  };

  const DIY_PRESETS = [
    { label: '奶茶一杯 🧋', value: 0 },
    { label: '免洗碗一次 🍽️', value: 0 },
    { label: '幸运红包 ¥50', value: 50 },
    { label: '晚饭你请客 🍲', value: 0 },
    { label: '周末睡懒觉券 😴', value: 0 },
    { label: '谢谢惠顾 ✨', value: 0 }
  ];

  global.ScratchConfig = {
    STORAGE_KEY: STORAGE_KEY,
    INITIAL_BALANCE: INITIAL_BALANCE,
    DAILY_REFILL_AMOUNT: DAILY_REFILL_AMOUNT,
    BANK_CONFIG: BANK_CONFIG,
    TICKET_TYPES: TICKET_TYPES,
    DIY_PRESETS: DIY_PRESETS
  };
})(window);
