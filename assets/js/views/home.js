/* ============================================================
 * 视图：首页 / 课程中心 / 关于
 *
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;

  var MODULES = [
    {
      id: 'range', idx: '01', name: '一维搜索 · 区间收缩',
      desc: '在单峰区间上反复舍弃一段，观察区间如何按 0.618 的比率收缩到极小点附近。',
      tags: ['黄金分割法', '斐波那契法', '二分法'],
      color: '#c2410c', soft: 'rgba(194,65,12,0.12)', icon: 'i-target',
      hash: '#/lab/range'
    },
    {
      id: 'point', idx: '02', name: '一维搜索 · 点搜索',
      desc: '从初始点出发沿负梯度方向移动，对比梯度下降、牛顿法与割线法的收敛速度。',
      tags: ['梯度下降', '牛顿法', '割线法'],
      color: '#0f6b63', soft: 'rgba(15,107,99,0.12)', icon: 'i-chart',
      hash: '#/lab/point'
    },
    {
      id: 'lp', idx: '03', name: '线性规划 · 单纯形法',
      desc: '录入约束与目标，逐步查看单纯形表的入基、出基与主元消去，并在可行域上看顶点移动。',
      tags: ['单纯形表', '两阶段法', '可行域'],
      color: '#6d28d9', soft: 'rgba(109,40,217,0.12)', icon: 'i-layers',
      hash: '#/lab/lp'
    },
    {
      id: 'svm', idx: '04', name: '支持向量机 · SMO',
      desc: '在二维平面上训练最大间隔分类器，再升到三维看核技巧如何把不可分变成可分。',
      tags: ['SMO', '核技巧', '三维可视化'],
      color: '#1d4ed8', soft: 'rgba(29,78,216,0.12)', icon: 'i-box',
      hash: '#/lab/svm'
    },
    {
      id: 'nn', idx: '05', name: '神经网络 · 优化器',
      desc: '用一个小型全连接网络拟合曲线，并排比较 SGD、Momentum、RMSprop、Adam 的收敛过程。',
      tags: ['反向传播', 'Momentum', 'Adam'],
      color: '#be123c', soft: 'rgba(190,18,60,0.12)', icon: 'i-cpu',
      hash: '#/lab/nn'
    },
    {
      id: 'records', idx: '06', name: '实验档案 · 记录与笔记',
      desc: '把每次实验的参数、指标与迭代摘要存档，一键生成结构化笔记并导出为报告。',
      tags: ['实验记录', 'AI 总结', 'Markdown 导出'],
      color: '#b7791f', soft: 'rgba(183,121,31,0.12)', icon: 'i-book',
      hash: '#/records'
    },
    {
      id: 'pricing', idx: '07', name: '应用实践 · 定价与利润',
      desc: '用历史销量拟合线性需求，再用黄金分割法搜索最优价格；算法结果与解析解并列校验。',
      tags: ['最小二乘', '一维搜索', '定价'], note: 'new',
      color: '#0f6b63', soft: 'rgba(15,107,99,0.12)', icon: 'i-target',
      hash: '#/lab/pricing'
    }
  ];

  /* ---------------- 首页插画 ---------------- */
  function heroArt() {
    var W = 460, H = 300;
    var pad = { l: 44, r: 26, t: 26, b: 52 };
    var f = function (t) { return (t - 0.56) * (t - 0.56) * 2.1 + 0.16; };
    var x = function (t) { return pad.l + t * (W - pad.l - pad.r); };
    var y = function (v) { return H - pad.b - v * (H - pad.t - pad.b) / 1.1; };

    var pts = [];
    for (var i = 0; i <= 80; i++) {
      var t = i / 80;
      pts.push((i === 0 ? 'M' : 'L') + x(t).toFixed(1) + ',' + y(f(t)).toFixed(1));
    }
    var a = 0.30, b = 0.86, a1 = 0.44, b1 = 0.72;

    function vline(t, label, color, dash) {
      return '<line x1="' + x(t) + '" y1="' + y(f(t)) + '" x2="' + x(t) + '" y2="' + (H - pad.b) +
        '" stroke="' + color + '" stroke-width="1.3" stroke-dasharray="' + dash + '"/>' +
        '<circle cx="' + x(t) + '" cy="' + y(f(t)) + '" r="4.6" fill="#fff" stroke="' + color + '" stroke-width="2.2"/>' +
        '<text x="' + x(t) + '" y="' + (H - pad.b + 20) + '" text-anchor="middle" font-size="11.5" fill="' + color + '" font-family="ui-monospace, monospace">' + label + '</text>';
    }

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="区间收缩示意图">' +
      '<defs><linearGradient id="heroBand" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#c2410c" stop-opacity="0.16"/><stop offset="100%" stop-color="#c2410c" stop-opacity="0.02"/></linearGradient></defs>' +
      // 坐标轴
      '<line x1="' + pad.l + '" y1="' + (H - pad.b) + '" x2="' + (W - pad.r + 8) + '" y2="' + (H - pad.b) + '" stroke="#d5cec0"/>' +
      '<line x1="' + pad.l + '" y1="' + pad.t + '" x2="' + pad.l + '" y2="' + (H - pad.b) + '" stroke="#d5cec0"/>' +
      '<text x="' + (W - pad.r + 4) + '" y="' + (H - pad.b + 20) + '" font-size="11" fill="#918a7e">x</text>' +
      '<text x="' + (pad.l - 12) + '" y="' + (pad.t + 6) + '" font-size="11" fill="#918a7e">f(x)</text>' +
      // 当前区间带
      '<rect x="' + x(a) + '" y="' + pad.t + '" width="' + (x(b) - x(a)) + '" height="' + (H - pad.b - pad.t) + '" fill="url(#heroBand)"/>' +
      '<line x1="' + x(a) + '" y1="' + pad.t + '" x2="' + x(a) + '" y2="' + (H - pad.b) + '" stroke="#c2410c" stroke-opacity="0.45"/>' +
      '<line x1="' + x(b) + '" y1="' + pad.t + '" x2="' + x(b) + '" y2="' + (H - pad.b) + '" stroke="#c2410c" stroke-opacity="0.45"/>' +
      '<text x="' + x(a) + '" y="' + (H - pad.b + 20) + '" text-anchor="middle" font-size="12" fill="#c2410c" font-weight="600">a</text>' +
      '<text x="' + x(b) + '" y="' + (H - pad.b + 20) + '" text-anchor="middle" font-size="12" fill="#c2410c" font-weight="600">b</text>' +
      // 曲线
      '<path d="' + pts.join(' ') + '" fill="none" stroke="#0f6b63" stroke-width="2.4" stroke-linecap="round"/>' +
      // 试探点
      vline(a1, 'a₁', '#b7791f', '3 3') +
      vline(b1, 'b₁', '#b7791f', '3 3') +
      // 极小点
      '<line x1="' + x(0.56) + '" y1="' + y(f(0.56)) + '" x2="' + x(0.56) + '" y2="' + (H - pad.b) + '" stroke="#1c1b19" stroke-opacity="0.25" stroke-dasharray="2 4"/>' +
      '<circle cx="' + x(0.56) + '" cy="' + y(f(0.56)) + '" r="3.4" fill="#1c1b19"/>' +
      '<text x="' + (x(0.56) + 8) + '" y="' + (y(f(0.56)) - 10) + '" font-size="10.5" fill="#1c1b19">x*</text>' +
      // 注释
      '<g transform="translate(' + (pad.l + 6) + ',' + (pad.t + 6) + ')">' +
      '<rect width="152" height="42" rx="7" fill="#ffffff" fill-opacity="0.92" stroke="#e4dfd4"/>' +
      '<text x="10" y="16" font-size="10.5" fill="#6f6a61" font-family="ui-monospace, monospace">k = 4   L = 0.618⁴ L₀</text>' +
      '<text x="10" y="31" font-size="10.5" fill="#c2410c" font-family="ui-monospace, monospace">f(a₁) &gt; f(b₁) → 舍弃左段</text>' +
      '</g>' +
      '</svg>';
  }

  /* ---------------- 首页 ---------------- */
  function renderHome(el) {
    var stats = root.OptLab.store.stats();
    var moduleCards = MODULES.map(function (m) {
      return '<a class="module-card" href="' + m.hash + '" style="--accent-soft:' + m.soft + '">' +
        '<div class="module-top"><span class="module-idx">' + m.idx + '</span>' +
        '<span class="badge ' + (m.id === 'records' ? 'warn' : '') + '" style="color:' + m.color + ';background:' + m.soft + '">' +
        (m.id === 'records' ? '学习档案' : m.note === 'new' ? '新增 · 应用实践' : '实验模块') + '</span></div>' +
        '<h3>' + m.name + '</h3><p>' + m.desc + '</p>' +
        '<div class="module-tags">' + m.tags.map(function (t) { return '<span class="badge">' + t + '</span>'; }).join('') + '</div>' +
        '<div class="module-foot"><span>进入</span><svg width="16" height="16" style="color:' + m.color + '"><use href="#i-arrow"/></svg></div>' +
        '</a>';
    }).join('');

    el.innerHTML =
      '<section class="hero"><div class="container hero-grid">' +
      '<div>' +
      '<div class="hero-eyebrow">Software Engineering · Course Project</div>' +
      '<h1>把最优化算法<br><span class="grad">一步步跑给你看</span></h1>' +
      '<p class="hero-lede">公式看得懂，过程看不见？OptLab 把区间收缩、单纯形表、SMO 乘子更新这些课本上静态的迭代，变成可暂停、可单步、可回溯的交互实验。</p>' +
      '<div class="hero-cta">' +
      '<a class="btn btn-primary" href="#/courses">浏览课程中心<svg><use href="#i-arrow"/></svg></a>' +
      '<a class="btn btn-ghost" href="#/guide">使用说明</a>' +
      '</div>' +
      '<div class="hero-meta">' +
      '<div><b>6</b>实验工作台</div>' +
      '<div><b>12</b>种算法与变体</div>' +
      '<div><b>100%</b>本地计算 · 离线可用</div>' +
      '<div><b>' + (stats.records || 0) + '</b>我的实验记录</div>' +
      '</div></div>' +
      '<div class="hero-art"><div class="hero-art-card">' + heroArt() +
      '<div class="hero-art-cap"><span>区间收缩过程 · 黄金分割法</span><span class="mono">图 1</span></div>' +
      '</div></div>' +
      '</div></section>' +

      '<section class="section"><div class="container">' +
      '<div class="section-head"><div><div class="section-kicker">Why</div>' +
      '<h2>最优化教学里的三个老问题</h2>' +
      '<p class="section-desc">教材能给出收敛性证明，却很难呈现"第 k 步到底发生了什么"。平台围绕这三个问题组织功能。</p></div></div>' +
      '<div class="pain-grid">' +
      '<div class="pain-card"><div class="pain-num">PROBLEM 01</div>' +
      '<div class="pain-icon" style="background:rgba(194,65,12,0.1);color:#c2410c"><svg><use href="#i-info"/></svg></div>' +
      '<h3>公式抽象</h3><p>梯度、Hessian、拉格朗日乘子堆在纸面上，学生难以把符号和算法的实际动作对应起来。</p></div>' +
      '<div class="pain-card"><div class="pain-num">PROBLEM 02</div>' +
      '<div class="pain-icon" style="background:rgba(15,107,99,0.1);color:#0f6b63"><svg><use href="#i-chart"/></svg></div>' +
      '<h3>过程难追踪</h3><p>单纯形表的基变换、SMO 的乘子选择都发生在"迭代之间"，静态图无法展示状态如何迁移。</p></div>' +
      '<div class="pain-card"><div class="pain-num">PROBLEM 03</div>' +
      '<div class="pain-icon" style="background:rgba(109,40,217,0.1);color:#6d28d9"><svg><use href="#i-sliders"/></svg></div>' +
      '<h3>参数影响不明</h3><p>学习率、精度、惩罚系数 C 究竟改变什么？没有实验对照，只能凭理论想象。</p></div>' +
      '</div></div></section>' +

      '<section class="section" style="background:linear-gradient(180deg,rgba(255,255,255,0.5),rgba(255,255,255,0));border-top:1px solid var(--line)">' +
      '<div class="container"><div class="section-head"><div><div class="section-kicker">Modules</div>' +
      '<h2>七个入口，覆盖课程主线</h2>' +
      '<p class="section-desc">所有实验共用同一套交互范式：左侧参数区、右侧可视化、下方迭代表，学会一个就会用全部。</p></div>' +
      '<a class="btn btn-ghost btn-sm" href="#/courses">查看课程总览<svg><use href="#i-arrow"/></svg></a></div>' +
      '<div class="module-grid">' + moduleCards + '</div></div></section>' +

      '<section class="section"><div class="container">' +
      '<div class="section-head"><div><div class="section-kicker">Workflow</div>' +
      '<h2>一次完整的实验闭环</h2>' +
      '<p class="section-desc">从选择算法到形成结论，四步完成，过程数据自动留痕。</p></div></div>' +
      '<div class="flow">' +
      '<div class="flow-step"><div class="flow-dot">01</div><h4>选择实验</h4><p>按课程进度进入对应工作台，预设了可直接运行的示例。</p></div>' +
      '<div class="flow-step"><div class="flow-dot">02</div><h4>设置参数</h4><p>函数、区间、精度、学习率……改动即时校验。</p></div>' +
      '<div class="flow-step"><div class="flow-dot">03</div><h4>追踪迭代</h4><p>单步或自动播放，迭代表与图形同步高亮。</p></div>' +
      '<div class="flow-step"><div class="flow-dot">04</div><h4>记录结论</h4><p>保存指标，生成结构化笔记并导出报告。</p></div>' +
      '</div></div></section>' +

      '<section class="section" style="padding-top:0"><div class="container">' +
      '<div class="section-head"><div><div class="section-kicker">Roadmap</div>' +
      '<h2>教学难点时间线：课程八周怎么用</h2>' +
      '<p class="section-desc">按《最优化理论与方法》的讲课顺序排列，每个节点对应一个工作台或原理页，点开即可实验。</p></div></div>' +
      '<ol class="timeline">' + TIMELINE.map(function (t) {
        return '<li class="timeline-item"><a href="' + t.href + '"><span class="timeline-week">' + t.week + '</span>' +
          '<span class="timeline-body"><b>' + t.title + '</b><em>' + t.difficulty + '</em><span>' + t.desc + '</span></span></a></li>';
      }).join('') + '</ol></div></section>' +

      '<section class="section" style="padding-top:0"><div class="container">' +
      '<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap;background:linear-gradient(105deg,#1c1b19,#2a2823);color:#fff;border:0">' +
      '<div style="max-width:560px"><h2 style="color:#fff">先从一个 30 秒的实验开始</h2>' +
      '<p style="color:rgba(255,255,255,0.72);margin:8px 0 0;font-size:13.5px">打开「区间收缩法」，点击自动播放，看区间如何在 20 余次迭代内收缩到极小点——不需要注册，也不会上传任何数据。</p></div>' +
      '<a class="btn btn-primary" href="#/lab/range">立即开始<svg><use href="#i-arrow"/></svg></a>' +
      '</div></div></section>';

  }

  var TIMELINE = [
    { week: '第 1 周', title: '一维搜索：区间收缩', difficulty: '难点 ★★', desc: '为什么只要比较两个函数值就能舍弃一段？先看原理页，再做黄金分割实验。', href: '#/lab/range/intro' },
    { week: '第 2 周', title: '点搜索与导数信息', difficulty: '难点 ★★★', desc: '学习率过大为什么会发散？牛顿法为什么一步到位？把三种方法放在同一张图上比较。', href: '#/lab/point/intro' },
    { week: '第 3 周', title: '应用实践：最优定价', difficulty: '综合 ★★★', desc: '从销量数据到需求函数，再到利润最大化，把一维搜索用到真实问题上。', href: '#/lab/pricing' },
    { week: '第 4 周', title: '线性规划与单纯形法', difficulty: '难点 ★★★★', desc: '检验数、比值测试、主元消去：每一步都在单纯形表上高亮，并在可行域上看到顶点移动。', href: '#/lab/lp/intro' },
    { week: '第 5 周', title: '两阶段法', difficulty: '难点 ★★★', desc: '人工变量为什么能判断可行性？第一阶段结束时 w 大于 0 意味着什么？', href: '#/lab/lp?tab=two' },
    { week: '第 6 周', title: '支持向量机与 SMO', difficulty: '难点 ★★★★', desc: '乘子如何两两更新、支持向量如何形成；再升到三维看核技巧把不可分变可分。', href: '#/lab/svm/intro' },
    { week: '第 7 周', title: '神经网络与优化器', difficulty: '难点 ★★★', desc: '反向传播在算什么，四种优化器为何走出不同的损失曲线。', href: '#/lab/nn/intro' },
    { week: '第 8 周', title: '整理实验档案', difficulty: '收尾 ★', desc: '保存记录、生成笔记、导出报告，完成课程设计文档。', href: '#/records' }
  ];

  /* ---------------- 课程中心 ---------------- */
  function renderCourses(el) {
    var rows = [
      {
        num: '01', title: '无约束优化 · 一维搜索', sub: '区间收缩法与点搜索法，最优化课程的起点',
        intro: '最优化问题的第一步是把"找极小点"变成"一步步缩小范围"。本模块先不涉及导数，只用函数值比较；再引入一阶、二阶导数，比较三类方法的收敛速度。',
        prereq: '高中数学；一元函数极值与导数的定义', path: '先读两篇原理页 → 区间收缩实验（默认参数播放一遍，再改 ε）→ 点搜索实验（把学习率改为 3 看发散）→ 应用实践',
        labs: [{ n: '区间收缩原理', h: '#/lab/range/intro', intro: true }, { n: '区间收缩法', h: '#/lab/range' }, { n: '点搜索原理', h: '#/lab/point/intro', intro: true }, { n: '点搜索法', h: '#/lab/point' }, { n: '应用实践 · 定价', h: '#/lab/pricing' }],
        desc: '从"只需比较函数值"的区间收缩，到"需要导数信息"的点搜索，理解收敛速度从何而来。',
        badge: '一维搜索'
      },
      {
        num: '02', title: '线性规划 · 单纯形方法', sub: '标准形转换、表格迭代与几何直观',
        intro: '当目标与约束都是线性的，最优解一定落在可行域的顶点上。单纯形法就是在顶点之间移动的算法；含 ≥ 或 = 约束时需要先用两阶段法找一个可行起点。',
        prereq: '一维搜索模块；线性方程组与矩阵的基本运算', path: '线性规划原理页 → 标准示例求解，逐步看单纯形表 → 切到两阶段示例 → 自己改一个约束观察退化',
        labs: [{ n: '原理', h: '#/lab/lp/intro', intro: true }, { n: '单纯形法', h: '#/lab/lp' }, { n: '两阶段法', h: '#/lab/lp?tab=two' }],
        desc: '在可行域的顶点之间移动，用检验数判断是否最优，用比值测试决定走向哪个相邻顶点。',
        badge: '线性规划'
      },
      {
        num: '03', title: '有约束优化 · 支持向量机', sub: '对偶问题、SMO 与核技巧',
        intro: '最大间隔分类器是一个带约束的二次规划。拉格朗日对偶把它变成只关于乘子 α 的问题，SMO 每次只优化一对乘子；核函数让线性不可分的数据在高位空间线性可分。',
        prereq: '线性规划模块；拉格朗日乘子法的基本概念', path: 'SVM 原理页 → 线性可分数据训练，单步看乘子更新 → 把 C 改为 0.1 / 10 对比 → 切到核技巧 3D',
        labs: [{ n: '原理', h: '#/lab/svm/intro', intro: true }, { n: 'SMO 演示', h: '#/lab/svm' }, { n: '核技巧三维视图', h: '#/lab/svm?tab=kernel' }],
        desc: '把最大间隔问题转化为对偶二次规划，看 SMO 如何两两更新乘子，以及升维为何能解决非线性。',
        badge: 'SVM'
      },
      {
        num: '04', title: '深度学习中的优化', sub: '反向传播与一阶优化器',
        intro: '训练神经网络本质上是最小化一个高维非凸函数。本模块用 1-16-16-1 的小网络拟合曲线，把四种常用一阶优化器放在同一初始点出发，比较它们的损失曲线。',
        prereq: '点搜索模块（梯度下降）；链式法则', path: '神经网络原理页 → 默认参数训练，观察四条曲线 → 改学习率为 0.1 或 0.005 → 换激活函数 ReLU',
        labs: [{ n: '原理', h: '#/lab/nn/intro', intro: true }, { n: '优化器对比', h: '#/lab/nn' }],
        desc: '同一个小型全连接网络、同一组初始权重，四种优化器会走出完全不同的损失曲线。',
        badge: '神经网络'
      },
      {
        num: '05', title: '实验档案 · 记录与笔记', sub: '把实验过程沉淀为可提交的报告',
        intro: '每次保存的记录都带有完整参数与指标，可按模块筛选、导出，也可以一键生成含"目的—原理—参数—结果—分析"的笔记草稿。',
        prereq: '任一实验至少保存过一条记录', path: '实验记录（筛选、导出 CSV / JSON）→ 生成笔记 → 编辑并导出 Markdown',
        labs: [{ n: '实验记录', h: '#/records' }, { n: '实验笔记', h: '#/notes' }],
        desc: '每次保存的参数、指标与迭代摘要都会进入档案，可导出 CSV / JSON / Markdown。',
        badge: '学习档案'
      }
    ];

    el.innerHTML = '<div class="container page">' +
      '<div class="course-hero"><div class="crumbs"><a href="#/home">首页</a> / 课程中心</div>' +
      '<h1>课程中心</h1>' +
      '<p>六个实验工作台（含定价实践），按课程主线排列。可先读五篇原理导学，再进工作台；工作台内置示例数据，打开即可运行。</p></div>' +
      '<div class="course-list">' + rows.map(function (r) {
        return '<div class="course-row">' +
          '<div class="course-num">' + r.num + '</div>' +
          '<div><div class="flex gap-10" style="align-items:center"><h3>' + r.title + '</h3><span class="badge brand">' + r.badge + '</span></div>' +
          '<p class="course-intro">' + r.intro + '</p>' +
          '<div class="course-guide"><span><b>先修</b>' + r.prereq + '</span><span><b>学习路径</b>' + r.path + '</span></div>' +
          '<p>' + r.desc + '</p>' +
          '<div class="course-labs">' + r.labs.map(function (l) {
            return '<a class="course-lab-chip' + (l.intro ? ' intro' : '') + '" href="' + l.h + '">' + (l.intro ? '📖 ' : '') + l.n + ' →</a>';
          }).join('') + '</div></div>' +
          '<a class="btn btn-ghost btn-sm" href="' + r.labs[0].h + '">进入<svg><use href="#i-arrow"/></svg></a>' +
          '</div>';
      }).join('') + '</div>' +
      '<div class="note-inline mt-3"><b>教学建议：</b>先在一维搜索中建立"迭代—收敛"的直觉，再进入线性规划理解约束如何塑造可行域，最后用 SVM 与神经网络体会高维与非凸的情形。</div>' +
      '</div>';
  }

  /* ---------------- 关于 ---------------- */
  function renderAbout(el) {
    el.innerHTML = '<div class="container page" style="max-width:900px">' +
      '<div class="crumbs"><a href="#/home">首页</a> / 关于项目</div>' +
      '<h1>关于 OptLab 教学版</h1>' +
      '<p class="muted mt-1">通过参数、图表和迭代记录学习最优化方法。</p>' +

      '<div class="panel mt-3"><div class="panel-head"><div class="panel-title"><span class="mark"></span>项目由来</div><span class="badge">v1.0</span></div>' +
      '<p>OptLab 最优化实验室（教学版）是《软件工程导论》课程设计作品，由三人小组共同完成。它是一套<b>纯前端</b>的最优化算法交互式实验系统，不依赖服务器、数据库或网络。</p>' +
      '<p>系统用原生 JavaScript 实现了算法库、表达式解析、三维渲染与本地智能助教，做成<b>自带 D3 的离线单页应用</b>，使其可以直接双击打开，或嵌入任意浏览器外壳（WebView / Electron / 移动端壳）运行。</p>' +
      '</div>' +

      '<div class="split-2 even mt-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>学习建议</div></div>' +
      '<ul style="font-size:13px;margin:0;padding-left:18px">' +
      '<li>先从区间收缩开始，比较两次试探的函数值。</li>' +
      '<li>在点搜索中调大学习率，观察轨迹何时偏离谷底。</li>' +
      '<li>在线性规划中把换基过程与可行域顶点逐一对应。</li>' +
      '<li>用同一批样本比较 SVM 的不同核函数。</li>' +
      '<li>回放神经网络训练，比较拟合曲线与损失。</li>' +
      '<li>用定价实践检验数值搜索与解析解是否一致。</li>' +
      '</ul></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>技术栈</div></div>' +
      '<div class="kpi-grid">' +
      '<div class="kpi"><div class="kpi-label">结构</div><div class="kpi-value small">HTML5</div></div>' +
      '<div class="kpi"><div class="kpi-label">样式</div><div class="kpi-value small">CSS3</div></div>' +
      '<div class="kpi"><div class="kpi-label">脚本</div><div class="kpi-value small">原生 JS</div></div>' +
      '<div class="kpi"><div class="kpi-label">可视化</div><div class="kpi-value small">D3 v7</div></div>' +
      '<div class="kpi"><div class="kpi-label">存储</div><div class="kpi-value small">localStorage</div></div>' +
      '<div class="kpi"><div class="kpi-label">构建</div><div class="kpi-value small">无</div></div>' +
      '</div></div></div>' +

      '<div class="panel mt-2"><div class="panel-head"><div class="panel-title"><span class="mark"></span>算法清单</div><span class="panel-sub">共 12 种算法与变体</span></div>' +
      '<div class="table-wrap" style="max-height:none"><table class="data-table">' +
      '<thead><tr><th style="text-align:left">#</th><th style="text-align:left">模块</th><th style="text-align:left">算法</th><th style="text-align:left">核心思想</th></tr></thead><tbody>' +
      '<tr><td class="txt">1</td><td class="txt" rowspan="3">一维搜索 · 区间收缩</td><td class="txt">黄金分割法</td><td class="txt">按 0.382 比例取对称试探点，区间按 0.618 收缩</td></tr>' +
      '<tr><td class="txt">2</td><td class="txt">斐波那契法</td><td class="txt">用 Fibonacci 数列确定收缩比例，给定步数下区间最短</td></tr>' +
      '<tr><td class="txt">3</td><td class="txt">二分法</td><td class="txt">对 f′ 求零点，每次区间减半</td></tr>' +
      '<tr><td class="txt">4</td><td class="txt" rowspan="3">一维搜索 · 点搜索</td><td class="txt">梯度下降法</td><td class="txt">沿负梯度按固定步长移动</td></tr>' +
      '<tr><td class="txt">5</td><td class="txt">牛顿法</td><td class="txt">用二阶泰勒展开的驻点作为下一个点</td></tr>' +
      '<tr><td class="txt">6</td><td class="txt">割线法</td><td class="txt">用两点梯度差商代替二阶导数</td></tr>' +
      '<tr><td class="txt">7</td><td class="txt" rowspan="2">线性规划</td><td class="txt">单纯形法</td><td class="txt">在基本可行解之间迭代，检验数判定最优</td></tr>' +
      '<tr><td class="txt">8</td><td class="txt">两阶段法</td><td class="txt">先用人工变量找可行解，再求原问题最优</td></tr>' +
      '<tr><td class="txt">9</td><td class="txt" rowspan="2">支持向量机</td><td class="txt">SMO</td><td class="txt">每次优化一对乘子，直至满足 KKT 条件</td></tr>' +
      '<tr><td class="txt">10</td><td class="txt">核技巧</td><td class="txt">用核函数隐式升维，不显式计算映射 φ</td></tr>' +
      '<tr><td class="txt">11</td><td class="txt" rowspan="2">神经网络</td><td class="txt">反向传播</td><td class="txt">链式法则逐层求梯度</td></tr>' +
      '<tr><td class="txt">12</td><td class="txt">优化器族（SGD / Momentum / RMSprop / Adam）</td><td class="txt">按不同规则利用梯度更新参数，计为 1 种变体族</td></tr>' +
      '</tbody></table></div></div>' +

      '<div class="note-inline mt-2"><b>说明：</b>平台所有计算均在浏览器本地完成，不上传任何数据；账号与实验记录保存在当前浏览器的 localStorage 中，清除站点数据会一并清除。账号口令经加盐迭代散列后存储，但本实现面向教学演示，不构成生产级安全方案。</div>' +
      '<div class="flex gap-10 mt-2"><a class="btn btn-primary" href="#/courses">去看看实验</a><a class="btn btn-ghost" href="#/tests">运行自检测试</a></div>' +
      '</div>';
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.home = { render: renderHome };
  root.OptLab.views.courses = { render: renderCourses };
  root.OptLab.views.about = { render: renderAbout };
  root.OptLab.modules = MODULES;
})(typeof window !== 'undefined' ? window : globalThis);
