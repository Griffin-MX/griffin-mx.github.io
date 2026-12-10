# griffin-mx.github.io
Griffin Personal Website  
@Griffin-MX
# CMA Phd Student
------------------------------
# What is the CMA and CMA Lab?
Computational Media and Arts Thrust of The Hong Kong University of Science and Technology (Guangzhou)  
[HKUSTGZ-CMA](https://cma.hkust-gz.edu.cn/)

=================
# 幸运刮刮乐 & 鲨鲨银行 · 网页版工程

一个基于原生 **HTML5 + CSS3 + JavaScript (Canvas & Web Audio API)** 构建的网页版刮刮乐与个人银行账户联动系统。零外部构建依赖，直接双击主页面即可流畅运行。

## 功能特性

### 1. 幸运刮刮乐主页 (`index.html`)
- **真实刮奖物理手感**：基于 HTML5 Canvas `destination-out` 与连续路径插值算法，支持鼠标与触屏滑动刮擦，带有金属拉丝防伪涂层纹理、刮屑飞溅粒子与超过 66% 自动揭晓机制。
- **三大即开票种**：
  - **福气满满 (¥5)**：6 格轻松玩法，刮出 `🧧` 立即中奖。
  - **好运十倍 (¥10)**：8 格经典玩法，刮出 `💰` 享受 2 倍奖金。
  - **黄金宝藏 (¥20)**：12 格寻宝阵，刮出 `👑` 享受 5 倍暴击，最高奖金 ¥2000。
- **自定义 DIY 刮刮乐**：自由设置标题、奖品文案与祝福语，免费生成派对/互动专属刮刮卡。
- **离线合成音效与礼花特效**：Web Audio API 实时合成刮擦摩擦音、出票音与中奖音效（支持静音开关），中奖触发全屏彩带礼花。
- **与银行账号实时联动**：点击顶部 **「🦈 我的账号」** 跳转至鲨鲨银行页面；每次刮奖获得的奖金都会自动增加到银行账户余额中并写入流水。

### 2. 鲨鲨银行个人账户页 (`account.html`)
- **银行品牌与双卡展示**：专属 **鲨鲨银行 (SHARK SHARK BANK)** 定制 SVG Logo，配以 **Mastercard 风格黑金借记卡** 与 **Visa 风格海洋白金卡** 图标（支持完整卡号显示/隐藏切换）。
- **账户信息与初始本金**：户主 **夏斯斯**，初始本金 **¥2,000,000.00（两百万元人民币）**。
- **北京时间每日万分之三复利计息**：
  - 以北京时间 **2026年9月13日** 为起息首日，每日按前一日余额的 **万分之三 (0.03%)** 自动结算利息并累计入账。
  - 提供 **SVG 资产与利息增长曲线**、**从 2026-09-13 起的每日利息明细表**（支持按月份筛选、日期搜索、正序/倒序排列），以及 **刮奖中奖与购彩流水明细**。

## 工程目录结构

```text
scratch-card-web/
├── index.html              # 刮刮乐主页面入口（可直接用浏览器打开）
├── account.html            # 鲨鲨银行个人账户页面（可查看每日利息与银行卡）
├── css/
│   ├── style.css           # 刮刮乐主页样式
│   └── bank.css            # 鲨鲨银行页面样式
├── js/
│   ├── config.js           # 票种参数、奖池权重、银行户主与利率配置
│   ├── audio.js            # Web Audio API 合成音效引擎
│   ├── particles.js        # 刮屑碎粒与中奖彩带粒子系统
│   ├── scratch-canvas.js   # HTML5 Canvas 涂层绘制、擦除与进度计算
│   ├── storage.js          # localStorage 统一余额、北京时间每日计息与流水存储
│   ├── app.js              # 刮刮乐主页面控制器
│   └── account.js          # 鲨鲨银行账户页控制器与 SVG 趋势图渲染
└── README.md               # 工程说明文档
```

## 运行方式

直接双击打开工程根目录下的 `index.html` 即可在 Chrome / Edge / Safari / Firefox 中运行，点击顶部「🦈 我的账号」即可跳转至 `account.html`。

若希望使用本地静态服务器访问，也可在 `scratch-card-web` 目录下运行：

```powershell
python -m http.server 8080
```

随后在浏览器访问 `http://localhost:8080`。
