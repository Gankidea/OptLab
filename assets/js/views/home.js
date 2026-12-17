/* ============================================================
 * 视图：首页 / 课程中心 / 关于
 *
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;

  var MODULES = [
    {
      id: 'range', idx: '01', name: '一维搜索 · 区间消去法',
      desc: '在单峰区间上反复舍弃一段，观察区间如何按 0.618 的比率收缩到极小点附近。',
      tags: ['黄金分割法', '斐波那契法', '二分法'],
      color: '#c2410c', soft: 'rgba(194,65,12,0.12)', icon: 'i-target',
      hash: '#/lab/range'
    },
    {
      id: 'point', idx: '02', name: '一维搜索 · 导数法',
      desc: '从初始点出发沿负梯度方向移动，对比梯度下降、牛顿法与割线法的收敛速度。',
      tags: ['梯度下降', '牛顿法', '割线法'],
      color: '#0f6b63', soft: 'rgba(15,107,99,0.12)', icon: 'i-chart',
      hash: '#/lab/point'
    },
    {
      id: 'unc2d', idx: '03', name: '多维无约束优化',
      desc: '在等高线上比较最速下降、共轭梯度、BFGS 与牛顿法，看方向与线搜索如何决定收敛速度。',
      tags: ['最速下降', '共轭梯度', 'BFGS', '线搜索'],
      color: '#b7791f', soft: 'rgba(183,121,31,0.12)', icon: 'i-target',
      hash: '#/lab/unc2d'
    },
    {
      id: 'constr', idx: '04', name: '约束优化 · 罚函数与 KKT',
      desc: '把约束写成 g(x, y) ≤ 0 并“罚”进目标，看 μ 放大时迭代点如何从可行域外贴到边界上。',
      tags: ['外点罚函数', '乘子估计', 'KKT 残差'],
      color: '#0f6b63', soft: 'rgba(15,107,99,0.12)', icon: 'i-layers',
      hash: '#/lab/constr'
    },
    {
      id: 'lp', idx: '05', name: '线性规划 · 单纯形法与两阶段法',
      desc: '录入约束与目标，逐步查看单纯形表的入基、出基与主元消去，并在可行域上看顶点移动。',
      tags: ['单纯形表', '两阶段法', '可行域'],
      color: '#6d28d9', soft: 'rgba(109,40,217,0.12)', icon: 'i-layers',
      hash: '#/lab/lp'
    },
    {
      id: 'svm', idx: '06', name: '支持向量机 · SMO',
      desc: '在二维平面上训练最大间隔分类器，再升到三维看核技巧如何把不可分变成可分。',
      tags: ['SMO', '核技巧', '三维可视化'],
      color: '#1d4ed8', soft: 'rgba(29,78,216,0.12)', icon: 'i-box',
      hash: '#/lab/svm'
    },
    {
      id: 'heur', idx: '07', name: '启发式算法 · 模拟退火与遗传算法',
      desc: '不使用梯度的随机搜索：退火以概率接受劣解，遗传算法让种群逐代进化，看谁先跳出局部极小。',
      tags: ['模拟退火', '遗传算法', '多峰函数'],
      color: '#6d28d9', soft: 'rgba(109,40,217,0.12)', icon: 'i-chart',
      hash: '#/lab/heur'
    },
    {
      id: 'nn', idx: '08', name: '神经网络 · 优化器',
      desc: '用一个小型全连接网络拟合曲线，并排比较 SGD、Momentum、RMSprop、Adam 的收敛过程。',
      tags: ['反向传播', 'Momentum', 'Adam'],
      color: '#be123c', soft: 'rgba(190,18,60,0.12)', icon: 'i-cpu',
      hash: '#/lab/nn'
    },
    {
      id: 'pricing', idx: '09', name: '应用实践 · 定价与利润',
      desc: '用历史销量拟合线性需求，再用黄金分割法搜索最优价格；算法结果与解析解并列校验。',
      tags: ['最小二乘', '一维搜索', '定价'], note: 'new',
      color: '#0f6b63', soft: 'rgba(15,107,99,0.12)', icon: 'i-target',
      hash: '#/lab/pricing'
    },
    {
      id: 'records', idx: '10', name: '实验档案 · 记录与笔记',
      desc: '把每次实验的参数、指标与迭代摘要存档，一键生成结构化笔记并导出为报告。',
      tags: ['实验记录', 'AI 总结', 'Markdown 导出'],
      color: '#b7791f', soft: 'rgba(183,121,31,0.12)', icon: 'i-book',
      hash: '#/records'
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

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="区间消去示意图">' +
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
      '<p class="hero-lede">公式看得懂，过程看不见？OptLab 把区间消去、单纯形表、SMO 乘子更新这些课本上静态的迭代，变成可暂停、可单步、可回溯的交互实验。</p>' +
      '<div class="hero-cta">' +
      '<a class="btn btn-primary" href="#/courses">浏览课程中心<svg><use href="#i-arrow"/></svg></a>' +
      '<a class="btn btn-ghost" href="#/guide">使用说明</a>' +
      '</div>' +
      '<div class="hero-meta">' +
      '<div><b>9</b>实验工作台</div>' +
      '<div><b>22</b>种算法与变体</div>' +
      '<div><b>100%</b>本地计算 · 离线可用</div>' +
      '<div><b>' + (stats.records || 0) + '</b>我的实验记录</div>' +
      '</div></div>' +
      '<div class="hero-art"><div class="hero-art-card">' + heroArt() +
      '<div class="hero-art-cap"><span>区间消去过程 · 黄金分割法</span><span class="mono">图 1</span></div>' +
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
      '<h2>十个入口，覆盖课程主线</h2>' +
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
      '<h2>教学难点时间线：课程十周怎么用</h2>' +
      '<p class="section-desc">按《最优化理论与方法》的讲课顺序排列，每个节点对应一个工作台或原理页，点开即可实验。</p></div></div>' +
      '<ol class="timeline">' + TIMELINE.map(function (t) {
        return '<li class="timeline-item"><a href="' + t.href + '"><span class="timeline-week">' + t.week + '</span>' +
          '<span class="timeline-body"><b>' + t.title + '</b><em>' + t.difficulty + '</em><span>' + t.desc + '</span></span></a></li>';
      }).join('') + '</ol></div></section>' +

      '<section class="section" style="padding-top:0"><div class="container">' +
      '<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap;background:linear-gradient(105deg,#1c1b19,#2a2823);color:#fff;border:0">' +
      '<div style="max-width:560px"><h2 style="color:#fff">先从一个 30 秒的实验开始</h2>' +
      '<p style="color:rgba(255,255,255,0.72);margin:8px 0 0;font-size:13.5px">打开「区间消去法」，点击自动播放，看区间如何在 20 余次迭代内收缩到极小点——不需要注册，也不会上传任何数据。</p></div>' +
      '<a class="btn btn-primary" href="#/lab/range">立即开始<svg><use href="#i-arrow"/></svg></a>' +
      '</div></div></section>';

  }

  var TIMELINE = [
    { week: '第 1 周', title: '一维搜索：区间消去法', difficulty: '难点 ★★', desc: '为什么只要比较两个函数值就能舍弃一段？先看原理页，再做黄金分割实验。', href: '#/lab/range/intro' },
    { week: '第 2 周', title: '导数法与迭代速度', difficulty: '难点 ★★★', desc: '学习率过大为什么会发散？牛顿法为什么一步到位？把三种方法放在同一张图上比较。', href: '#/lab/point/intro' },
    { week: '第 3 周', title: '多维无约束优化', difficulty: '难点 ★★★★', desc: '等高线上的锯齿从哪来？共轭方向与拟牛顿如何用历史信息换取收敛速度。', href: '#/lab/unc2d/intro' },
    { week: '第 4 周', title: '约束优化：罚函数与 KKT', difficulty: '难点 ★★★★', desc: '约束把最优点推到边界上；罚因子放大时迭代点如何贴过去，乘子又如何说明约束“卡住”了。', href: '#/lab/constr/intro' },
    { week: '第 5 周', title: '线性规划：单纯形法与两阶段法', difficulty: '难点 ★★★★', desc: '检验数、比值测试、主元消去：每一步都在单纯形表上高亮，并在可行域上看到顶点移动；含 ≥ 或 = 时先跑两阶段法。', href: '#/lab/lp/intro' },
    { week: '第 6 周', title: '支持向量机与 SMO', difficulty: '难点 ★★★★', desc: '乘子如何两两更新、支持向量如何形成；再升到三维看核技巧把不可分变可分。', href: '#/lab/svm/intro' },
    { week: '第 7 周', title: '启发式算法：模拟退火与遗传算法', difficulty: '难点 ★★★', desc: '梯度法会卡在局部极小，随机搜索凭什么跳出去？用温度曲线与种群进化来回答。', href: '#/lab/heur/intro' },
    { week: '第 8 周', title: '神经网络与优化器', difficulty: '难点 ★★★', desc: '反向传播在算什么，四种优化器为何走出不同的损失曲线。', href: '#/lab/nn/intro' },
    { week: '第 9 周', title: '应用实践：最优定价', difficulty: '综合 ★★★', desc: '从销量数据到需求函数，再到利润最大化，把一维搜索用到真实问题上。', href: '#/lab/pricing' },
    { week: '第 10 周', title: '整理实验档案', difficulty: '收尾 ★', desc: '保存记录、生成笔记、导出报告，完成课程设计文档。', href: '#/records' }
  ];

  /* ---------------- 课程中心 ---------------- */
  function renderCourses(el) {
    var rows = [
      {
        num: '01', title: '区间消去法', sub: '黄金分割、斐波那契与二分：只用函数值或导数符号',
        intro: '在单峰区间上用函数值比较把极小点锁进一个越来越短的区间：黄金分割法按 0.618 的比率取两个试探点，斐波那契法按数列分配试探点，二分法则改用中点导数的符号。它是"迭代—收敛"直觉的起点。',
        prereq: '高中数学；单峰函数与区间的基本概念', path: '区间消去原理页 → 默认参数播放一遍，观察保留哪一段 → 把 ε 从 1e-2 改到 1e-6 对比迭代次数 → 换斐波那契法 / 二分法',
        labs: [{ n: '区间消去原理', h: '#/lab/range/intro', intro: true }, { n: '区间消去法', h: '#/lab/range' }],
        desc: '在单峰区间上反复舍弃一段，观察区间如何按 0.618 的比率收缩到极小点附近。',
        badge: '一维搜索'
      },
      {
        num: '02', title: '导数法', sub: '梯度下降、牛顿法与割线法',
        intro: '有了导数就能从当前点直接算出下一个点：梯度下降沿负梯度走固定步长，牛顿法用二阶导跳到二次近似的极小点，割线法用两点差商代替二阶导。三者利用导数信息的程度不同，收敛速度也不同。',
        prereq: '一阶、二阶导数的定义；区间消去法（作为"不用导数"的对照）', path: '导数法原理页 → 默认函数单步走一遍 → 把学习率改为 1.2 / 3 观察发散 → 切到牛顿法与割线法比较迭代次数',
        labs: [{ n: '导数法原理', h: '#/lab/point/intro', intro: true }, { n: '导数法', h: '#/lab/point' }],
        desc: '从初始点出发沿负梯度方向移动，对比梯度下降、牛顿法与割线法的收敛速度。',
        badge: '一维搜索'
      },
      {
        num: '03', title: '多维无约束优化', sub: '最速下降、共轭梯度、拟牛顿与牛顿法',
        intro: '把一维的"找极小点"推广到二维：方向不再只有负梯度，还可以用历史方向（共轭）或逆海森（拟牛顿）修正；步长则交给线搜索决定。等高线图让"为什么收敛慢"变得可见。',
        prereq: '导数法模块；梯度、海森矩阵与正定性的基本概念', path: '原理页 → 碗形函数上跑最速下降，观察锯齿 → 切到 Rosenbrock 比较四种方法 → 把线搜索换成固定步长看发散',
        labs: [{ n: '原理', h: '#/lab/unc2d/intro', intro: true }, { n: '多维无约束优化（二维可视化）', h: '#/lab/unc2d' }],
        desc: '在等高线上比较最速下降、共轭梯度、BFGS 与牛顿法，看方向与线搜索如何决定收敛速度。',
        badge: '无约束优化'
      },
      {
        num: '04', title: '约束优化 · 罚函数与 KKT', sub: '外点罚函数、乘子估计与最优性条件',
        intro: '约束把可行解限制在一个区域内，最优点往往落在边界上。外点罚函数把约束 gᵢ(x) ≤ 0 变成罚项 μ·Σmax(0, gᵢ)²，随着 μ 放大，无约束极小点从可行域外一步步贴近真实最优点；用乘子 λ 与 KKT 残差检查候选点的一阶条件。',
        prereq: '多维无约束优化模块；梯度与拉格朗日乘子的基本概念', path: '原理页 → 圆约束预设逐层单步，看违反量与 KKT 残差下降 → 换双不等式预设比较两个乘子 → 把放大系数改为 3 / 60 对比收敛速度',
        labs: [{ n: '原理', h: '#/lab/constr/intro', intro: true }, { n: '罚函数工作台', h: '#/lab/constr' }],
        desc: '在可行域图上观察罚因子放大时迭代点如何逼近约束边界，并用乘子与 KKT 残差验证最优性。',
        badge: '约束优化'
      },
      {
        num: '05', title: '线性规划 · 单纯形法与两阶段法', sub: '标准形转换、表格迭代与几何直观',
        intro: '当目标与约束都是线性的，若可行域有顶点且能取得有限最优值，至少有一个最优顶点。单纯形法就是在顶点之间移动的算法；含 ≥ 或 = 约束时需要先用两阶段法找一个可行起点。',
        prereq: '一维搜索模块；线性方程组与矩阵的基本运算', path: '线性规划原理页 → 标准示例求解，逐步看单纯形表 → 切到两阶段示例 → 自己改一个约束观察退化',
        labs: [{ n: '原理', h: '#/lab/lp/intro', intro: true }, { n: '单纯形法', h: '#/lab/lp' }, { n: '两阶段法', h: '#/lab/lp?tab=two' }],
        desc: '在可行域的顶点之间移动，用检验数判断是否最优，用比值测试决定走向哪个相邻顶点。',
        badge: '线性规划'
      },
      {
        num: '06', title: '支持向量机 · SMO 与对偶', sub: '对偶问题、SMO 与核技巧',
        intro: '最大间隔分类器是一个带约束的二次规划。拉格朗日对偶把它变成只关于乘子 α 的问题，SMO 每次只优化一对乘子；核函数让线性不可分的数据在高维空间线性可分。',
        prereq: '线性规划模块；拉格朗日乘子与 KKT 条件', path: 'SVM 原理页 → 线性可分数据训练，单步看乘子更新 → 把 C 改为 0.1 / 10 对比 → 切到核技巧 3D',
        labs: [{ n: '原理', h: '#/lab/svm/intro', intro: true }, { n: 'SMO 演示', h: '#/lab/svm' }, { n: '核技巧三维视图', h: '#/lab/svm?tab=kernel' }],
        desc: '把最大间隔问题转化为对偶二次规划，看 SMO 如何两两更新乘子，以及升维为何能解决非线性。',
        badge: 'SVM'
      },
      {
        num: '07', title: '启发式算法 · 模拟退火与遗传算法', sub: '不用梯度的随机搜索：接受劣解与种群进化',
        intro: '多峰函数上梯度法只能停在离起点最近的局部极小。模拟退火以 exp(−Δ/T) 的概率接受变差的解，温度下降后逐渐收敛；遗传算法维护一个种群，通过选择、交叉与变异逐代进化。两者都不需要导数，代价是函数求值次数多一到两个数量级。',
        prereq: '多维无约束优化模块；随机数与概率的基本概念', path: '原理页 → Rastrigin 上运行模拟退火，观察接受率随温度下降 → 切到遗传算法看种群聚拢 → 换随机种子重复运行，比较两法的求值次数',
        labs: [{ n: '原理', h: '#/lab/heur/intro', intro: true }, { n: '退火 / 遗传工作台', h: '#/lab/heur' }],
        desc: '在多峰函数上比较两种随机搜索：温度曲线与种群进化如何决定能否跳出局部极小。',
        badge: '启发式'
      },
      {
        num: '08', title: '深度学习中的优化', sub: '反向传播与一阶优化器',
        intro: '训练神经网络本质上是最小化一个高维非凸函数。本模块用 1-16-16-1 的小网络拟合曲线，把四种常用一阶优化器放在同一初始点出发，比较它们的损失曲线。',
        prereq: '导数法模块（梯度下降）；链式法则', path: '神经网络原理页 → 默认参数训练，观察四条曲线 → 改学习率为 0.1 或 0.005 → 换激活函数 ReLU',
        labs: [{ n: '原理', h: '#/lab/nn/intro', intro: true }, { n: '优化器对比', h: '#/lab/nn' }],
        desc: '同一个小型全连接网络、同一组初始权重，四种优化器会走出完全不同的损失曲线。',
        badge: '神经网络'
      },
      {
        num: '09', title: '应用实践 · 定价与利润', sub: '最小二乘拟合需求 + 黄金分割搜索最优价格',
        intro: '把前面的算法串起来解决一个定价问题：先用最小二乘把历史"价格—销量"拟合成线性需求函数，再构造利润函数 q(p) = (p − c)·d(p)，最后用一维搜索在价格区间里找利润最大点，并与解析解对照。',
        prereq: '区间消去法（黄金分割）；一元函数极值', path: '录入样本或使用默认数据 → 拟合需求曲线 → 用黄金分割搜索最优价格 → 比较数值解与解析解',
        labs: [{ n: '定价实验', h: '#/lab/pricing' }],
        desc: '用历史销量拟合线性需求，再用黄金分割法搜索最优价格；算法结果与解析解并列校验。',
        badge: '应用实践'
      },
      {
        num: '10', title: '实验档案 · 记录与笔记', sub: '把实验过程沉淀为可提交的报告',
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
      '<p>九个实验工作台（含定价实践），按课程主线排列。可先读八篇原理导学，再进工作台；工作台内置示例数据，打开即可运行。</p></div>' +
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
      '<div class="note-inline mt-3"><b>教学建议：</b>先在「区间消去法」与「导数法」中建立“迭代—收敛”的直觉，再用「多维无约束优化」理解方向与步长，接着用「约束优化」看约束如何把最优点推到可行域边界上，然后进入线性规划与 SVM 体会约束的代数形式，最后用启发式算法与神经网络体会多峰、高维的情形。</div>' +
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
      '<li>先从区间消去开始，比较两次试探的函数值。</li>' +
      '<li>在导数法中调大学习率，观察轨迹何时偏离谷底。</li>' +
      '<li>在二维优化中对比四条轨迹，看共轭与拟牛顿方向为何更快。</li>' +
      '<li>用罚函数找到候选点，再逐项核对 KKT 条件。</li>' +
      '<li>固定种子，按求值次数比较模拟退火和遗传算法。</li>' +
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

      '<div class="panel mt-2"><div class="panel-head"><div class="panel-title"><span class="mark"></span>算法清单</div><span class="panel-sub">共 16 种算法与变体</span></div>' +
      '<div class="table-wrap" style="max-height:none"><table class="data-table">' +
      '<thead><tr><th style="text-align:left">#</th><th style="text-align:left">模块</th><th style="text-align:left">算法</th><th style="text-align:left">核心思想</th></tr></thead><tbody>' +
      '<tr><td class="txt">1</td><td class="txt" rowspan="3">一维搜索 · 区间消去法</td><td class="txt">黄金分割法</td><td class="txt">按 0.382 比例取对称试探点，区间按 0.618 收缩</td></tr>' +
      '<tr><td class="txt">2</td><td class="txt">斐波那契法</td><td class="txt">用 Fibonacci 数列确定收缩比例，给定步数下区间最短</td></tr>' +
      '<tr><td class="txt">3</td><td class="txt">二分法</td><td class="txt">对 f′ 求零点，每次区间减半</td></tr>' +
      '<tr><td class="txt">4</td><td class="txt" rowspan="3">一维搜索 · 导数法</td><td class="txt">梯度下降法</td><td class="txt">沿负梯度按固定步长移动</td></tr>' +
      '<tr><td class="txt">5</td><td class="txt">牛顿法</td><td class="txt">用二阶泰勒展开的驻点作为下一个点</td></tr>' +
      '<tr><td class="txt">6</td><td class="txt">割线法</td><td class="txt">用两点梯度差商代替二阶导数</td></tr>' +
      '<tr><td class="txt">7</td><td class="txt" rowspan="4">多维无约束优化</td><td class="txt">最速下降法</td><td class="txt">沿负梯度方向走，步长由线搜索决定</td></tr>' +
      '<tr><td class="txt">8</td><td class="txt">共轭梯度法</td><td class="txt">用历史方向修正，二次函数上 n 步收敛</td></tr>' +
      '<tr><td class="txt">9</td><td class="txt">BFGS</td><td class="txt">用梯度差商逼近逆海森，得到拟牛顿方向</td></tr>' +
      '<tr><td class="txt">10</td><td class="txt">牛顿法（二维）</td><td class="txt">解 ∇²f·d = −g，海森正定时二次收敛</td></tr>' +
      '<tr><td class="txt">11</td><td class="txt" rowspan="2">线性规划</td><td class="txt">单纯形法</td><td class="txt">在基本可行解之间迭代，检验数判定最优</td></tr>' +
      '<tr><td class="txt">12</td><td class="txt">两阶段法</td><td class="txt">先用人工变量找可行解，再求原问题最优</td></tr>' +
      '<tr><td class="txt">13</td><td class="txt" rowspan="2">支持向量机</td><td class="txt">SMO</td><td class="txt">每次优化一对乘子，直至满足 KKT 条件</td></tr>' +
      '<tr><td class="txt">14</td><td class="txt">核技巧</td><td class="txt">用核函数隐式升维，不显式计算映射 φ</td></tr>' +
      '<tr><td class="txt">15</td><td class="txt" rowspan="2">神经网络</td><td class="txt">反向传播</td><td class="txt">链式法则逐层求梯度</td></tr>' +
      '<tr><td class="txt">16</td><td class="txt">优化器族（SGD / Momentum / RMSprop / Adam）</td><td class="txt">按不同规则利用梯度更新参数，计为 1 种变体族</td></tr>' +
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
