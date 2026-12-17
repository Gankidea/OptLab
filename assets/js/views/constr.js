/* ============================================================
 * 视图：约束优化（外点罚函数与 KKT 条件，n = 2 可视化）
 * 左侧参数区 + 右侧可行域与迭代轨迹、迭代表、收敛曲线、罚因子对比
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var PRESETS = A.CONSTR_PRESETS;
  var COMPARE_FACTORS = [3, 10, 60];

  var STATUS_TEXT = {
    converged: ['已收敛', 'ok'], max_iter: ['达到外层上限', 'warn'], diverged: ['迭代发散', 'bad']
  };
  var INNER_TEXT = {
    converged: '内层收敛', max_iter: '内层达上限', stagnant: '内层停滞',
    diverged: '内层发散', running: '内层运行'
  };

  var state = {
    presetId: 'circle',
    expr: PRESETS[0].fText,
    gTexts: [PRESETS[0].gs[0].text],
    f: PRESETS[0].f,
    gs: [PRESETS[0].gs[0].g],
    x0: PRESETS[0].x0.slice(),
    mu0: 1, factor: 10, maxOuter: 8, vtol: 1e-6,
    stage: 'penalty', kktTarget: 'current',
    kktX: PRESETS[0].x0[0], kktY: PRESETS[0].x0[1],
    result: null, cmp: null, step: 0, playing: false, timer: null, dirty: false
  };

  function normExpr(s) { return String(s || '').replace(/\s+/g, ''); }

  /** 数值格式化：发散或极小的值改写成科学计数，避免长串数字撑破表格 */
  function num(v, d) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e5 || a < 1e-4)) return v.toExponential(2);
    return U.fmt(v, d);
  }

  function lamText(lam) {
    if (!lam || !lam.length) return '—';
    return lam.map(function (v) { return num(v, 4); }).join(' / ');
  }

  /** 表达式与四条预设完全一致时返回该预设，否则视为自定义问题 */
  function activePreset() {
    var key = normExpr(state.expr);
    var gsKey = state.gTexts.map(normExpr).join('&');
    for (var i = 0; i < PRESETS.length; i++) {
      if (normExpr(PRESETS[i].fText) !== key) continue;
      if (PRESETS[i].gs.map(function (g) { return normExpr(g.text); }).join('&') !== gsKey) continue;
      return PRESETS[i];
    }
    return null;
  }

  /** 当前问题的完整描述（预设直接给出解析最优点，自定义问题不标最优点） */
  function problem() {
    var p = activePreset();
    if (p) return p;
    var spanX = Math.max(2, Math.abs(state.x0[0]) * 1.5);
    var spanY = Math.max(2, Math.abs(state.x0[1]) * 1.5);
    return {
      id: 'custom', name: '自定义问题', fText: state.expr,
      f: state.f, gs: state.gs.map(function (g, i) {
        return { text: state.gTexts[i], label: 'g' + (i + 1) + ' ≤ 0', g: g };
      }),
      x0: state.x0.slice(), optimum: null, optimumF: null, lambdas: null,
      domain: { x: [state.x0[0] - spanX, state.x0[0] + spanX], y: [state.x0[1] - spanY, state.x0[1] + spanY] },
      note: '自定义问题：可行域按当前约束实时计算；没有解析最优点，只能用约束违反量与 KKT 残差判断是否收敛。'
    };
  }

  function shell() {
    var presetBtns = PRESETS.map(function (p) {
      return '<button class="btn btn-ghost btn-xs" data-preset="' + p.id + '" data-help="constr-preset">' + p.name + '</button>';
    }).join('');
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 约束优化</div>' +
      '<div class="lab-head"><div><h1>约束优化 · 罚函数与 KKT <span class="badge teal">约束优化</span></h1>' +
      '<p class="lab-desc">把约束写成 g(x, y) ≤ 0，再用罚函数 P = f + μ·Σ max(0, g)² 把它“罚”进目标：μ 每放大一次，不可行点就被推得更远，迭代点从可行域外一步步贴到边界上。再用乘子 λ 与 KKT 残差检验候选点。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/constr/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +

      '<div class="lab-body"><aside class="panel ctrl-panel">' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>参数设置</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnResetAll">重置</button></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">问题预设</div>' +
      '<div class="flex wrap gap-6" id="presetBox">' + presetBtns + '</div>' +
      '<p class="tiny muted" id="presetNote" style="margin:8px 0 0"></p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">目标函数与约束</div>' +
      ui.field('f(x, y)', '<input class="input mono" id="fExpr" data-help="constr-f" value="' + U.esc(state.expr) + '" spellcheck="false">') +
      ui.field('约束 g₁(x, y) ≤ 0', '<input class="input mono" id="g1Expr" data-help="constr-g" value="' + U.esc(state.gTexts[0]) + '" spellcheck="false">') +
      ui.field('约束 g₂(x, y) ≤ 0', '<input class="input mono" id="g2Expr" data-help="constr-g" value="' + U.esc(state.gTexts[1] || '') + '" placeholder="留空表示只有一条约束">') +
      '<p class="tiny muted" style="margin:6px 0 0">约束统一写成 “表达式 ≤ 0”，例如 <code>x^2+y^2-1</code> 表示单位圆内；变量写作 <code>x</code>、<code>y</code>（即 x₁、x₂）。预设只是快捷填充，改完点「应用参数」即可。</p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">初始点与罚因子</div>' +
      '<div class="input-row">' +
      ui.field('初始点 x', '<input class="input mono" id="x0Val" data-help="constr-x0" type="number" step="0.1" value="' + state.x0[0] + '">') +
      ui.field('初始点 y', '<input class="input mono" id="y0Val" data-help="constr-x0" type="number" step="0.1" value="' + state.x0[1] + '">') +
      '</div>' +
      '<div class="input-row">' +
      ui.field('初始罚因子 μ₀', '<input class="input mono" id="mu0Val" data-help="constr-mu" type="number" step="1" min="0.000001" value="' + state.mu0 + '">') +
      ui.field('放大系数 c', '<input class="input mono" id="factorVal" data-help="constr-mu" type="number" step="1" min="1.5" value="' + state.factor + '">') +
      '</div>' +
      '<div class="input-row">' +
      ui.field('外层迭代上限', '<input class="input mono" id="outerVal" data-help="constr-outer" type="number" step="1" min="1" max="30" value="' + state.maxOuter + '">') +
      ui.field('约束容差 ε_g', '<input class="input mono" id="vtolVal" data-help="constr-tol" type="number" step="0.000001" value="' + state.vtol + '" title="约束违反量 max gᵢ ≤ ε_g 视为可行">') +
      '</div>' +
      '<p class="tiny muted" style="margin:6px 0 0">外层每次令 μ ← c·μ，内层用 BFGS 极小化罚函数；μ 放大 10 倍，约束违反量通常缩小约 10 倍。</p>' +
      '<button class="btn btn-dark btn-block" id="btnApply" data-help="constr-apply" style="margin-top:8px">应用参数</button>' +
      '<div class="tiny" id="errBox" role="alert" style="color:var(--danger);margin-top:6px"></div></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">执行</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev" aria-label="上一步">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep" data-help="constr-step"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay" data-help="constr-play"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext" aria-label="下一步">›</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm mt-1" id="btnEnd">跳到收敛</button>' +
      '<div class="flex-between mt-1"><span class="tiny muted">进度</span><span class="tiny mono" id="progress">第 0 步 / 共 0 步</span></div>' +
      ui.speedSlider(700) +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">当前状态</div>' +
      '<div class="kpi-grid" style="grid-template-columns:1fr 1fr">' +
      '<div class="kpi"><div class="kpi-label">f(xₖ)</div><div class="kpi-value brand" id="kpiF">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">罚函数 P</div><div class="kpi-value" id="kpiP">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">约束违反量</div><div class="kpi-value" id="kpiV">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">平稳性残差</div><div class="kpi-value" id="kpiK">—</div></div>' +
      '</div><div id="statusBadge" class="mt-1"></div></div>' +
      '</aside>' +

      '<section class="lab-main" id="labMain">' +
      '<div class="stale-bar hidden" id="staleBar"><b>参数未应用：</b>下方仍是上一次有效求解的结果，请点击「应用参数」更新。</div>' +
      '<div class="segmented" data-seg="stage" style="margin-bottom:10px">' +
      '<button data-value="penalty" class="active">第 1 步 · 罚函数求解（算法）</button>' +
      '<button data-value="kkt">第 2 步 · KKT 条件检验（判据）</button>' +
      '</div>' +
      '<div id="stagePenalty">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>可行域与迭代轨迹</div>' +
      '<span class="panel-sub" id="trailCap"></span>' +
      '<span class="panel-sub" id="stepCaption">初始点</span></div>' +
      '<div id="viz" class="chart-box"></div>' +
      '<div class="viz-legend">' +
      '<span><i style="background:#fbfaf6;border:1px solid #cfc8bb"></i>不可行域（淡出显示）</span>' +
      '<span><i style="background:#6d28d9"></i>约束边界 gᵢ = 0</span>' +
      '<span><i style="background:#c2410c"></i>迭代路径</span>' +
      '<span><i style="background:#0f6b63"></i>当前点</span>' +
      '<span><i style="background:#1c1b19"></i>解析最优点 x*</span>' +
      '</div></div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>外层迭代明细</div>' +
      '<span class="panel-sub">点击行跳转</span></div><div class="table-wrap" id="tableWrap"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>违反量与平稳性残差</div>' +
      '<span class="panel-sub">对数轴</span></div><div id="conv" class="chart-box"></div></div>' +
      '</div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>罚因子序列的影响</div>' +
      '<span class="panel-sub">同一初值与上限，只改放大系数</span></div><div id="cmp"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>这一步在做什么</div></div>' +
      '<div id="explain"></div></div>' +
      '</div>' +
      '</div>' +

      '<div id="stageKkt" class="hidden">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>KKT 条件检验（最优性判据）</div>' +
      '<span class="panel-sub">与求解方法无关</span></div>' +
      '<div class="note-inline" style="margin-bottom:10px"><b>判据 ≠ 算法：</b>' +
      '罚函数回答“怎样走到候选点”，KKT 检验候选点的一阶条件。判据只用到该点的梯度、约束取值与乘子，' +
      '所以罚函数的结果、SVM 的解、甚至随手输入的点，都能用同一套条件核对。</div>' +
      '<div class="flex-between wrap gap-8">' +
      '<div class="segmented" data-seg="kktTarget">' +
      '<button data-value="current" class="active">当前迭代点</button>' +
      '<button data-value="custom">自定义点</button>' +
      '<button data-value="optimum">已知最优点</button>' +
      '</div>' +
      '<span class="tiny muted" id="kktTargetNote"></span>' +
      '</div>' +
      '<div class="input-row hidden" id="kktCustomRow" style="margin-top:8px">' +
      ui.field('检验点 x', '<input class="input mono" id="kktX" data-help="constr-kkt" type="number" step="0.1" value="' + state.kktX + '">') +
      ui.field('检验点 y', '<input class="input mono" id="kktY" data-help="constr-kkt" type="number" step="0.1" value="' + state.kktY + '">') +
      '</div>' +
      '<div id="kkt" class="mt-1"></div></div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>平稳性：梯度如何相互抵消</div>' +
      '<span class="panel-sub">∇f + Σλᵢ∇gᵢ</span></div><div id="kktSplit"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>判据与算法怎么配合</div></div>' +
      '<div id="kktRole"></div></div>' +
      '</div>' +
      '</div>' +
      '</section></div></div>';
  }

  function stopPlay() {
    state.playing = false;
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    var b = document.getElementById('btnPlay');
    if (b) b.innerHTML = '<svg><use href="#i-play"/></svg>播放';
  }

  function setError(msg) {
    document.getElementById('errBox').textContent = msg || '';
    state.dirty = !!msg;
    ui.setStale(state.dirty);
  }

  function cur() { return state.result.steps[state.step]; }

  /* ---------------- 求解 ---------------- */
  function apply() {
    stopPlay();
    var expr = document.getElementById('fExpr').value.trim();
    var gTexts = [document.getElementById('g1Expr').value.trim(), document.getElementById('g2Expr').value.trim()]
      .filter(function (s) { return s.length > 0; });
    var x0 = parseFloat(document.getElementById('x0Val').value);
    var y0 = parseFloat(document.getElementById('y0Val').value);
    var mu0 = parseFloat(document.getElementById('mu0Val').value);
    var factor = parseFloat(document.getElementById('factorVal').value);
    var maxOuter = document.getElementById('outerVal').valueAsNumber;
    var vtolRaw = parseFloat(document.getElementById('vtolVal').value);
    var vtol = vtolRaw;
    if (!isFinite(vtol) || vtol <= 0) { setError('约束容差必须为正数'); return; }

    if (!expr) { setError('请先填写目标函数 f(x, y)'); return; }
    if (!gTexts.length) { setError('至少需要一条约束：请填写 g₁(x, y) ≤ 0'); return; }
    if (!isFinite(x0) || !isFinite(y0)) { setError('初始点必须是有限数'); return; }
    if (!isFinite(mu0) || mu0 <= 0) { setError('初始罚因子 μ₀ 必须为正数'); return; }
    if (!isFinite(factor) || factor <= 1) { setError('放大系数 c 必须大于 1'); return; }
    if (!Number.isSafeInteger(maxOuter) || maxOuter < 1 || maxOuter > 30) { setError('外层迭代上限请填写 1～30 的整数'); return; }

    var compiled, gs;
    try {
      var scopeFn = root.OptLab.expr.compile(expr);
      compiled = function (x, y) { return scopeFn({ x: x, y: y }); };
      gs = gTexts.map(function (src) {
        var gf = root.OptLab.expr.compile(src);
        return function (x, y) { return gf({ x: x, y: y }); };
      });
      if (!isFinite(compiled(x0, y0))) throw new Error('在初始点处目标函数取值不是有限数，请检查定义域');
      gs.forEach(function (g, i) {
        if (!isFinite(g(x0, y0))) throw new Error('在初始点处约束 g' + (i + 1) + ' 取值不是有限数，请检查定义域');
      });
    } catch (e) {
      setError('表达式错误：' + e.message);
      return;
    }

    state.expr = expr;
    state.gTexts = gTexts;
    state.f = compiled;
    state.gs = gs;
    state.x0 = [x0, y0];
    state.mu0 = mu0; state.factor = factor; state.maxOuter = maxOuter; state.vtol = vtol;

    var cfg = {
      f: compiled, gs: gs, x0: [x0, y0],
      mu0: mu0, factor: factor, maxOuter: maxOuter, vtol: vtol, ktol: Math.max(1e-4, vtol)
    };

    // 罚因子对比：同一起点、同一上限，只改放大系数
    state.cmp = COMPARE_FACTORS.map(function (c) {
      try { return A.constrSolve(Object.assign({}, cfg, { factor: c })); } catch (e) { return null; }
    });
    var idx = COMPARE_FACTORS.indexOf(factor);
    if (idx >= 0) {
      state.result = state.cmp[idx];
    } else {
      try { state.result = A.constrSolve(cfg); } catch (e2) { state.result = null; }
    }
    if (!state.result) { setError('求解失败，请检查参数'); return; }

    state.step = 0;
    setError('');
    renderTable();
    renderAll();
  }

  /* ---------------- 绘图 ---------------- */
  function domainOf(p) {
    var bx = p.domain.x, by = p.domain.y;
    var tx = [], ty = [];
    state.result.steps.forEach(function (s) {
      if (isFinite(s.x) && isFinite(s.y)) { tx.push(s.x); ty.push(s.y); }
    });
    var px0 = tx.length ? Math.min.apply(null, tx) : bx[0];
    var px1 = tx.length ? Math.max.apply(null, tx) : bx[1];
    var py0 = ty.length ? Math.min.apply(null, ty) : by[0];
    var py1 = ty.length ? Math.max.apply(null, ty) : by[1];

    var x0 = Math.min(bx[0], px0), x1 = Math.max(bx[1], px1);
    var y0 = Math.min(by[0], py0), y1 = Math.max(by[1], py1);
    var expanded = x0 < bx[0] || x1 > bx[1] || y0 < by[0] || y1 > by[1];

    // 轨迹远到把预设范围盖住时，整幅视野改为贴合轨迹，保证轨迹始终在画布内
    if (x1 - x0 > (bx[1] - bx[0]) * 8) { x0 = px0; x1 = px1; }
    if (y1 - y0 > (by[1] - by[0]) * 8) { y0 = py0; y1 = py1; }

    if (!(x1 > x0)) { x0 -= 1; x1 += 1; }
    if (!(y1 > y0)) { y0 -= 1; y1 += 1; }

    var padX = (x1 - x0) * 0.06, padY = (y1 - y0) * 0.06;
    return { x0: x0 - padX, x1: x1 + padX, y0: y0 - padY, y1: y1 + padY, expanded: expanded };
  }

  /** 与多维无约束页一致的热力图配色：浅→深表示函数值由小到大 */
  function ramp(t) {
    t = Math.max(0, Math.min(1, t));
    var c1 = [236, 244, 242], c2 = [232, 216, 192], c3 = [190, 146, 106];
    var a, b, u;
    if (t < 0.5) { a = c1; b = c2; u = t / 0.5; } else { a = c2; b = c3; u = (t - 0.5) / 0.5; }
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * u) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * u) + ',' +
      Math.round(a[2] + (b[2] - a[2]) * u) + ')';
  }

  function renderViz() {
    var st = cur();
    var p = problem();
    var W = 860, H = 460;
    var m = { l: 46, r: 18, t: 16, b: 40 };
    var svg = root.OptLab.chart.svgIn(document.getElementById('viz'), W, H,
      '约束优化的可行域、约束边界与迭代轨迹，第 ' + st.k + ' 次外层迭代');
    if (!svg) return;

    var dom = domainOf(p);
    var xs = d3.scaleLinear().domain([dom.x0, dom.x1]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain([dom.y0, dom.y1]).range([H - m.b, m.t]);
    var f = state.f, gs = state.gs;

    var NX = 76, NY = 56;
    var fvals = new Array(NX * NY);
    var gvalsList = gs.map(function () { return new Array(NX * NY); });
    var vmin = Infinity, vmax = -Infinity, i, j;
    for (j = 0; j < NY; j++) {
      var gy = dom.y0 + (dom.y1 - dom.y0) * j / (NY - 1);
      for (i = 0; i < NX; i++) {
        var gx = dom.x0 + (dom.x1 - dom.x0) * i / (NX - 1);
        var v = f(gx, gy);
        fvals[j * NX + i] = isFinite(v) ? v : NaN;
        if (isFinite(v)) { if (v < vmin) vmin = v; if (v > vmax) vmax = v; }
        for (var q = 0; q < gs.length; q++) gvalsList[q][j * NX + i] = gs[q](gx, gy);
      }
    }
    var logSpan = Math.log1p(Math.max(vmax - vmin, 1e-12));

    var plot = svg.append('g');
    var clipId = 'constrClip';
    svg.append('defs').append('clipPath').attr('id', clipId)
      .append('rect').attr('x', m.l).attr('y', m.t)
      .attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);
    var inner = plot.append('g').attr('clip-path', 'url(#' + clipId + ')');

    // 目标函数热力图；不可行格点淡化，让可行域一眼可辨
    var cw = (W - m.l - m.r) / (NX - 1), ch = (H - m.t - m.b) / (NY - 1);
    for (j = 0; j < NY; j++) {
      var py = H - m.b - j * ch;
      for (i = 0; i < NX; i++) {
        var vv = fvals[j * NX + i];
        var t = isFinite(vv) ? Math.log1p(Math.max(vv - vmin, 0)) / logSpan : 1;
        var feasible = true;
        for (var q2 = 0; q2 < gs.length; q2++) {
          if (!(gvalsList[q2][j * NX + i] <= 0)) feasible = false;
        }
        inner.append('rect')
          .attr('x', m.l + i * cw - cw / 2).attr('y', py - ch / 2)
          .attr('width', cw + 1).attr('height', ch + 1)
          .attr('fill', ramp(t)).attr('opacity', feasible ? 1 : 0.35);
      }
    }

    // 目标函数等高线：按分位数取阈值，避免最优点附近挤成一团
    var sorted = fvals.filter(function (v) { return isFinite(v); }).slice().sort(function (a, b) { return a - b; });
    var levels = [];
    for (var kk = 1; kk <= 9; kk++) {
      var idx = Math.floor(sorted.length * kk / 10);
      if (idx < sorted.length) levels.push(sorted[idx]);
    }
    levels = levels.filter(function (v, k2) { return k2 === 0 || v > levels[k2 - 1] * (1 + 1e-9); });
    function drawContours(vals, thresholds, stroke, width) {
      try {
        var geo = d3.contours().size([NX, NY]).thresholds(thresholds)(vals);
        var firstPoint = null;
        geo.forEach(function (c) {
          (c.coordinates || []).forEach(function (poly) {
            poly.forEach(function (ring) {
              if (!firstPoint && ring.length) firstPoint = ring[0];
              var dpath = ring.map(function (pt, n2) {
                var px = xs(dom.x0 + pt[0] / (NX - 1) * (dom.x1 - dom.x0));
                var py2 = ys(dom.y0 + pt[1] / (NY - 1) * (dom.y1 - dom.y0));
                return (n2 ? 'L' : 'M') + px.toFixed(1) + ',' + py2.toFixed(1);
              }).join(' ') + 'Z';
              inner.append('path').attr('d', dpath).attr('fill', 'none')
                .attr('stroke', stroke).attr('stroke-width', width);
            });
          });
        });
        return firstPoint;
      } catch (e) { return null; }   // 极端数值下跳过某组等高线，热力图仍然可读
    }
    drawContours(fvals, levels, 'rgba(28,27,25,0.20)', 0.9);
    var boundaryColors = ['#6d28d9', '#1d4ed8'];
    var firstPoints = [];
    gs.forEach(function (g, gi) {
      firstPoints.push(drawContours(gvalsList[gi], [0], boundaryColors[gi] || '#6d28d9', 2));
    });

    // 约束编号标在边界线上（取等值线第一个点）
    firstPoints.forEach(function (pt, gi) {
      if (!pt) return;
      var px = xs(dom.x0 + pt[0] / (NX - 1) * (dom.x1 - dom.x0));
      var py2 = ys(dom.y0 + pt[1] / (NY - 1) * (dom.y1 - dom.y0));
      svg.append('text').attr('x', px + 5).attr('y', py2 - 5).attr('font-size', 10.5)
        .attr('fill', boundaryColors[gi] || '#6d28d9').attr('font-weight', 600)
        .text('g' + (gi + 1) + ' = 0');
    });

    // 坐标轴与刻度
    var xt = xs.ticks(7), yt = ys.ticks(5);
    svg.append('g').selectAll('line').data(yt).join('line')
      .attr('x1', m.l).attr('x2', W - m.r).attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); })
      .attr('stroke', 'rgba(28,27,25,0.10)');
    svg.append('g').selectAll('line').data(xt).join('line')
      .attr('y1', m.t).attr('y2', H - m.b).attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); })
      .attr('stroke', 'rgba(28,27,25,0.10)');
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('line').attr('x1', m.l).attr('x2', m.l).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('g').selectAll('text').data(xt).join('text')
      .attr('x', function (d) { return xs(d); }).attr('y', H - m.b + 17).attr('text-anchor', 'middle')
      .attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(yt).join('text')
      .attr('x', m.l - 8).attr('y', function (d) { return ys(d); }).attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle').attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return d3.format('~g')(d); });
    svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 8)
      .attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', C.muted).text('x');
    svg.append('text').attr('x', 14).attr('y', m.t + 12).attr('font-size', 11).attr('fill', C.muted).text('y');

    // 解析最优点
    if (p.optimum) {
      var ox = xs(p.optimum[0]), oy = ys(p.optimum[1]);
      svg.append('circle').attr('cx', ox).attr('cy', oy).attr('r', 6)
        .attr('fill', 'none').attr('stroke', '#1c1b19').attr('stroke-width', 1.5).attr('stroke-dasharray', '3 2');
      svg.append('circle').attr('cx', ox).attr('cy', oy).attr('r', 1.8).attr('fill', '#1c1b19');
      svg.append('text').attr('x', ox + 9).attr('y', oy - 8).attr('font-size', 10.5).attr('fill', '#1c1b19')
        .text('x* = (' + U.fmt(p.optimum[0], 2) + ', ' + U.fmt(p.optimum[1], 2) + ')');
    }

    var visited = state.result.steps.slice(0, state.step + 1).filter(function (s) {
      return isFinite(s.x) && isFinite(s.y);
    });

    if (visited.length > 1) {
      inner.append('path').datum(visited.map(function (s) { return [xs(s.x), ys(s.y)]; }))
        .attr('d', d3.line().x(function (d) { return d[0]; }).y(function (d) { return d[1]; }))
        .attr('fill', 'none').attr('stroke', 'rgba(194,65,12,0.60)').attr('stroke-width', 1.8)
        .attr('stroke-dasharray', '5 4');
    }

    visited.forEach(function (s, k2) {
      var isLast = k2 === visited.length - 1;
      svg.append('circle').attr('cx', xs(s.x)).attr('cy', ys(s.y))
        .attr('r', isLast ? 6.5 : 3.2)
        .attr('fill', isLast ? '#0f6b63' : '#fff')
        .attr('stroke', isLast ? '#0f6b63' : '#c2410c')
        .attr('stroke-width', isLast ? 2.2 : 1.4);
      if (isLast || (visited.length <= 14 && k2 > 0)) {
        svg.append('text').attr('x', xs(s.x) + 8).attr('y', ys(s.y) - 8)
          .attr('font-size', 9.5).attr('fill', isLast ? '#0f6b63' : '#918a7e')
          .attr('font-weight', isLast ? 700 : 400).text('k=' + s.k);
      }
    });

    if (state.step > 0) {
      var prev = state.result.steps[state.step - 1];
      if (prev && isFinite(prev.x) && isFinite(prev.y)) {
        svg.append('defs').append('marker')
          .attr('id', 'constrArrow').attr('viewBox', '0 0 10 10')
          .attr('refX', 8).attr('refY', 5).attr('markerWidth', 5).attr('markerHeight', 5)
          .attr('orient', 'auto-start-reverse')
          .append('path').attr('d', 'M 0 0 L 10 5 L 0 10 z').attr('fill', '#0f6b63');
        inner.append('line')
          .attr('x1', xs(prev.x)).attr('y1', ys(prev.y))
          .attr('x2', xs(st.x)).attr('y2', ys(st.y))
          .attr('stroke', '#0f6b63').attr('stroke-width', 1.6).attr('marker-end', 'url(#constrArrow)');
      }
    }

    var cap = document.getElementById('stepCaption');
    if (cap) {
      cap.textContent = 'k = ' + st.k + ' · μ = ' + num(st.mu, 3) + ' · (x, y) = (' +
        num(st.x, 4) + ', ' + num(st.y, 4) + ')';
    }
    var tc = document.getElementById('trailCap');
    if (tc) tc.textContent = '已访问 ' + visited.length + ' 个点';
  }

  /* ---------------- 表格与图表 ---------------- */
  function renderTable() {
    var box = document.getElementById('tableWrap');
    var rows = state.result.steps.map(function (s, i) {
      return '<tr class="' + (i === state.step ? 'current' : '') + '" data-row="' + i + '">' +
        '<td>' + s.k + '</td>' +
        '<td>' + num(s.mu, 3) + '</td>' +
        '<td>' + num(s.x, 5) + '</td>' +
        '<td>' + num(s.y, 5) + '</td>' +
        '<td>' + num(s.f, 5) + '</td>' +
        '<td>' + num(s.vmax, 3) + '</td>' +
        '<td>' + lamText(s.lambda) + '</td>' +
        '<td>' + num(s.kkt, 3) + '</td>' +
        '</tr>';
    }).join('');
    box.innerHTML = '<table class="data-table"><thead><tr><th>k</th><th>μ</th><th>x</th><th>y</th>' +
      '<th>f(xₖ)</th><th>max gᵢ</th><th>λ</th><th>平稳性</th></tr></thead><tbody>' + rows + '</tbody></table>';
    box.querySelectorAll('tr[data-row]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        stopPlay(); state.step = Number(tr.dataset.row); renderAll();
      });
    });
  }

  function renderConv() {
    var violPts = [], kktPts = [];
    state.result.steps.forEach(function (s) {
      if (s.k === 0) return;
      if (s.vmax > 0) violPts.push([s.k, s.vmax]);
      if (s.kkt > 0) kktPts.push([s.k, s.kkt]);
    });
    root.OptLab.chart.line(document.getElementById('conv'), {
      series: [
        { name: '约束违反量 max gᵢ', color: C.accent, points: violPts, width: 2.2, dots: true },
        { name: '平稳性残差（收敛指标）', color: C.curve, points: kktPts, width: 2.2, dots: true, dash: '5 3' }
      ],
      xLabel: '外层迭代 k', yLabel: '数量级', height: 250, width: 520, logY: true,
      ariaLabel: '约束违反量与平稳性残差随外层迭代的下降曲线'
    });
  }

  function renderCompare() {
    var rows = COMPARE_FACTORS.map(function (c, i) {
      var r = state.cmp && state.cmp[i];
      if (!r) return '';
      var st = STATUS_TEXT[r.status] || [r.status, 'grey'];
      var active = Math.abs(c - state.factor) < 1e-12;
      return '<tr' + (active ? ' style="background:rgba(194,65,12,0.05)"' : '') + '>' +
        '<td class="lft">c = ' + c + (active ? ' <span class="pill">当前</span>' : '') + '</td>' +
        '<td>' + r.iterations + '</td>' +
        '<td>' + num(r.mu, 3) + '</td>' +
        '<td>' + num(r.vmax, 3) + '</td>' +
        '<td>' + num(r.f, 6) + '</td>' +
        '<td class="lft"><span class="badge ' + st[1] + '">' + st[0] + '</span></td></tr>';
    }).join('');
    document.getElementById('cmp').innerHTML = '<table class="data-table"><thead><tr>' +
      '<th style="text-align:left">放大系数</th><th>外层</th><th>末 μ</th><th>max gᵢ</th><th>f(x*)</th><th style="text-align:left">状态</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tiny muted" style="margin-top:8px">' +
      'c 越大，同样次数就能把 μ 推到更高，约束违反量下降得更快；但罚函数也越“陡”，' +
      '内层 BFGS 在极大 μ 下容易出现数值上的停滞。教学上一般取 10 左右，兼顾精度与稳定。' +
      '</div>';
  }

  function renderExplain() {
    var st = cur();
    var badge = STATUS_TEXT[state.result.status] || [state.result.status, 'grey'];
    var prev = state.step > 0 ? state.result.steps[state.step - 1] : null;
    var p = problem();

    var text;
    if (st.k === 0) {
      text = '初始点 (x, y) = (' + num(st.x, 4) + ', ' + num(st.y, 4) + ')，此时约束违反量 max gᵢ = ' + num(st.vmax, 4) +
        '，罚函数 P = ' + num(st.penalty, 6) + '。μ = ' + num(st.mu, 3) + ' 时外层还没有放大罚因子，' +
        '内层将从这里出发极小化 P。';
    } else {
      text = '第 ' + st.k + ' 次外层迭代：μ 从 ' + num(prev.mu, 3) + ' 放大到 ' + num(st.mu, 3) +
        '，内层 BFGS 用 ' + st.innerIter + ' 步（' + (INNER_TEXT[st.innerStatus] || st.innerStatus) + '）把罚函数从 ' +
        num(prev.penalty, 6) + ' 降到 ' + num(st.penalty, 6) + '；约束违反量从 ' + num(prev.vmax, 4) + ' 降到 ' + num(st.vmax, 4) +
        '，乘子估计 λ = ' + lamText(st.lambda) + '，KKT 残差 ' + num(st.kkt, 4) + '。';
    }

    document.getElementById('explain').innerHTML =
      '<div class="formula">P(x, μ) = f(x) + μ·Σ<sub>i</sub> [max(0, g<sub>i</sub>(x))]²</div>' +
      '<div class="formula" style="margin-top:6px">λ<sub>i</sub> ≈ 2μ·max(0, g<sub>i</sub>) 只是罚函数给出的乘子估计</div>' +
      '<p class="mt-1" style="font-size:13px">' + text + '</p>' +
      '<p class="small" style="margin-top:6px">这一步只讲“怎么求”：μ 放大、内层重新极小化、违反量与平稳性残差下降，三者都是<b>算法的收敛指标</b>。' +
      '这个点是否真的最优，要用「第 2 步 · KKT 条件检验」的判据核对。</p>' +
      '<div class="flex-between mt-1"><span class="tiny muted">运行状态</span><span class="badge ' + badge[1] + '">' + badge[0] + '</span></div>' +
      '<div class="tiny muted" style="margin-top:6px">' + p.note + '</div>';
  }

  /* ---------------- 第 2 步：KKT 判据（与求解算法无关） ---------------- */

  /** 当前检验对象：当前回放点 / 自定义点 / 已知最优点 */
  function kktPoint() {
    if (state.kktTarget === 'optimum') {
      var p = problem();
      if (!p.optimum) return null;
      return {
        x: p.optimum[0], y: p.optimum[1],
        label: '已知最优点 (' + U.fmt(p.optimum[0], 4) + ', ' + U.fmt(p.optimum[1], 4) + ')'
      };
    }
    if (state.kktTarget === 'custom') {
      return { x: state.kktX, y: state.kktY, label: '自定义点 (' + num(state.kktX, 4) + ', ' + num(state.kktY, 4) + ')' };
    }
    var st = cur();
    return { x: st.x, y: st.y, label: '第 k = ' + st.k + ' 次外层迭代点 (' + num(st.x, 4) + ', ' + num(st.y, 4) + ')' };
  }

  /** 对任意点调用 algos.kktCheck：判据只依赖该点本身，不依赖罚函数轨迹 */
  function kktCheckAt() {
    var pt = kktPoint();
    if (!pt) return null;
    try {
      return {
        kc: A.kktCheck({ f: state.f, gs: state.gs, x: [pt.x, pt.y], feasTol: state.vtol }),
        pt: pt
      };
    } catch (e) { return { error: e.message }; }
  }

  function kktRows(kc) {
    return [
      {
        name: '平稳性', expr: '∇f + Σλᵢ∇gᵢ = 0',
        val: '残差向量 (' + num(kc.rv[0], 4) + ', ' + num(kc.rv[1], 4) + ')，范数 ' + num(kc.residual, 3),
        ok: kc.statOk
      },
      {
        name: '原始可行', expr: 'gᵢ(x) ≤ 0',
        val: kc.gvals.map(function (v, j) { return 'g' + (j + 1) + ' = ' + num(v, 4); }).join('，'),
        ok: kc.feasible
      },
      { name: '对偶可行', expr: 'λᵢ ≥ 0', val: 'λ = ' + lamText(kc.lambda), ok: kc.dualOk },
      {
        name: '互补松弛', expr: 'λᵢgᵢ = 0',
        val: kc.compl.map(function (v, j) { return 'λ' + (j + 1) + 'g' + (j + 1) + ' = ' + num(v, 3); }).join('，'),
        ok: kc.complOk
      }
    ];
  }

  function renderKKT() {
    var box = document.getElementById('kkt');
    if (!box) return;
    var note = document.getElementById('kktTargetNote');
    var ks = kktCheckAt();
    if (ks && ks.error) {
      box.textContent = ks.error;
      document.getElementById('kktSplit').textContent = '';
      if (note) note.textContent = '';
      return;
    }
    if (!ks) {
      box.innerHTML = '<div class="empty">当前问题没有已知最优点，请改用「当前迭代点」或「自定义点」。</div>';
      document.getElementById('kktSplit').innerHTML = '';
      document.getElementById('kktRole').innerHTML = roleHTML();
      if (note) note.textContent = '';
      return;
    }
    if (note) note.textContent = '检验对象：' + ks.pt.label;

    var kc = ks.kc;
    var head = '<div class="flex-between wrap gap-8" style="margin-bottom:8px">' +
      '<span class="small muted">检验对象：' + ks.pt.label + '</span>' +
      '<span class="badge ' + (kc.pass ? 'ok' : 'warn') + '">' +
      (kc.pass ? '四条全部满足（给定容差内）' : '未满足：' + kc.fail.join('、')) + '</span></div>';

    var rows = kktRows(kc).map(function (o) {
      return '<tr><td class="lft"><b>' + o.name + '</b><br><span class="tiny muted">' + o.expr + '</span></td>' +
        '<td class="lft">' + o.val + '</td>' +
        '<td><span class="badge ' + (o.ok ? 'ok' : 'warn') + '">' + (o.ok ? '满足' : '未满足') + '</span></td></tr>';
    }).join('');

    box.innerHTML = head +
      '<table class="data-table"><thead><tr><th style="text-align:left">条件</th>' +
      '<th style="text-align:left">该点的计算值</th><th>判定</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tiny muted" style="margin-top:8px">四条同时成立才是 KKT 点：平稳性说明目标梯度已被约束梯度抵消；' +
      '原始可行要求约束成立，对偶可行要求乘子非负，正乘子对应取等号的约束。' +
      '对可微凸目标和凸不等式，精确满足 KKT 可推出全局最优。非凸问题仅凭这四项无法判定最优。</div>';

    renderKktSplit(kc);
    document.getElementById('kktRole').innerHTML = roleHTML();
  }

  /** 平稳性方程按分量展开：逐项列出 ∇f、各 λᵢ∇gᵢ 与合计，合计为 0 即平稳 */
  function renderKktSplit(kc) {
    var n = kc.lambda.length;
    function row(axis, idx) {
      var cells = '<td>' + num(kc.gradF[idx], 4) + '</td>';
      var sum = kc.gradF[idx];
      for (var i = 0; i < n; i++) {
        var t = kc.lambda[i] * kc.gradGs[i][idx];
        sum += t;
        cells += '<td>' + num(t, 4) + '</td>';
      }
      return '<tr><td>' + axis + '</td>' + cells + '<td>' + num(sum, 3) + '</td></tr>';
    }
    var head = '<tr><th>分量</th><th>∇f</th>';
    for (var i = 0; i < n; i++) head += '<th>λ' + (i + 1) + '∇g' + (i + 1) + '</th>';
    head += '<th>合计</th></tr>';
    document.getElementById('kktSplit').innerHTML =
      '<table class="data-table"><thead>' + head + '</thead><tbody>' +
      row('∂/∂x', 0) + row('∂/∂y', 1) + '</tbody></table>' +
      '<div class="tiny muted" style="margin-top:8px">' +
      '合计列就是平稳性残差向量的两个分量 (' + num(kc.rv[0], 3) + ', ' + num(kc.rv[1], 3) + ')：都为 0 时 ∇f 恰好被各 λᵢ∇gᵢ 抵消。' +
      '起作用约束：' + kc.gvals.map(function (v, j) {
        var tag;
        if (!kc.active[j]) tag = '不起作用，λ' + (j + 1) + ' = 0';
        else if (kc.lambda[j] > 0) tag = '起作用，λ' + (j + 1) + ' > 0';
        else tag = '起作用，但 λ' + (j + 1) + ' = 0';
        return 'g' + (j + 1) + ' = ' + num(v, 3) + '（' + tag + '）';
      }).join('；') + '。' +
      '</div>';
  }

  function roleHTML() {
    return '<ul class="small" style="margin:0;padding-left:18px;line-height:1.9">' +
      '<li><b>第 1 步（罚函数）负责“怎么求”</b>：μ 放大 → 候选点靠近边界；它给出的 λ ≈ 2μg 与残差只是收敛指标。</li>' +
      '<li><b>第 2 步（KKT）检验一阶条件</b>：只在该点计算梯度、约束值与乘子，与用哪种算法无关。</li>' +
      '<li>同一条判据在别处也在用：SVM 的 SMO 就是以“最大 KKT 违反量”作为停机条件。</li>' +
      '<li>外点法在 μ 有限时只有极限点才满足全部条件，所以第 1 步的“收敛”与第 2 步的“通过”要在同一精度下对照看。</li>' +
      '</ul>';
  }

  function renderAll() {
    if (!state.result) return;
    if (state.stage === 'penalty') {
      renderViz(); renderConv(); renderCompare(); renderExplain();
    } else {
      renderKKT();
    }
    updateKPI();
    var box = document.getElementById('tableWrap');
    var row = box.querySelector('tr.current');
    if (row) row.classList.remove('current');
    var target = box.querySelector('[data-row="' + state.step + '"]');
    if (target) target.classList.add('current');
    ui.followRow(box);
    var last = state.result.steps.length - 1;
    document.getElementById('progress').textContent = '第 ' + state.step + ' 步 / 共 ' + last + ' 步';
    document.getElementById('btnPrev').disabled = state.step <= 0;
    document.getElementById('btnNext').disabled = state.step >= last;
    document.getElementById('btnStep').disabled = state.step >= last;
  }

  function updateKPI() {
    var st = cur();
    document.getElementById('kpiF').textContent = num(st.f, 6);
    document.getElementById('kpiP').textContent = num(st.penalty, 6);
    document.getElementById('kpiV').textContent = num(st.vmax, 3);
    document.getElementById('kpiK').textContent = num(st.kkt, 3);
    document.getElementById('btnEnd').textContent = state.result.status === 'converged' ? '跳到收敛' : '跳到末步';
    var badge = STATUS_TEXT[state.result.status] || [state.result.status, 'grey'];
    document.getElementById('statusBadge').innerHTML = '<span class="badge ' + badge[1] + '">' + badge[0] + '</span>' +
      ' <span class="tiny muted">外层 ' + state.result.iterations + ' 次，末 μ = ' + num(state.result.mu, 3) + '</span>';
  }

  /* ---------------- 保存与助教 ---------------- */
  function summaryText() {
    var r = state.result;
    var kc = null;
    try { kc = A.kktCheck({ f: state.f, gs: state.gs, x: [r.x[0], r.x[1]], feasTol: state.vtol }); } catch (e) { kc = null; }
    var lines = [
      '目标函数：' + problem().name + '，f(x, y) = ' + state.expr,
      '约束：' + problem().gs.map(function (g) { return g.label; }).join('；'),
      '初始点：(' + state.x0[0] + ', ' + state.x0[1] + ')，μ₀ = ' + state.mu0 + '，放大系数 c = ' + state.factor +
        '，外层上限 ' + state.maxOuter + '，约束容差 ' + state.vtol,
      '外层迭代：' + r.iterations + '，末 μ = ' + num(r.mu, 3) + '，终止状态：' + (STATUS_TEXT[r.status] ? STATUS_TEXT[r.status][0] : r.status),
      '结果：x* ≈ (' + num(r.x[0], 6) + ', ' + num(r.x[1], 6) + ')，f(x*) = ' + num(r.f, 8) +
        '，约束违反量 ' + num(r.vmax, 3) + '，乘子估计 λ = ' + lamText(r.lambdas) + '，平稳性残差 ' + num(r.kkt, 3),
      'KKT 检验（第 2 步）：' + (kc
        ? (kc.pass ? '该点在给定容差内满足 KKT 条件；非凸问题仍需进一步判断' : '未满足 ' + kc.fail.join('、') + '，请检查约束、初始点和内层收敛情况')
        : '未执行')
    ];
    return lines.join('\n');
  }

  function saveRecord() {
    if (state.dirty || !state.result) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var r = state.result;
    var rec = root.OptLab.store.addRecord({
      title: '外点罚函数 · ' + problem().name,
      lab: 'constr', labName: '约束优化 · 罚函数与 KKT',
      method: '外点罚函数（μ × ' + state.factor + '）',
      params: {
        problem: problem().name, f: state.expr,
        constraints: problem().gs.map(function (g) { return g.label; }),
        x0: state.x0.slice(), mu0: state.mu0, factor: state.factor,
        maxOuter: state.maxOuter, vtol: state.vtol
      },
      metrics: {
        x: r.x[0], y: r.x[1], fStar: r.f, lambda: r.lambdas, violation: r.vmax,
        kkt: r.kkt, mu: r.mu, iterations: r.iterations, status: r.status
      },
      summary: summaryText(),
      series: {
        k: r.steps.map(function (s) { return s.k; }),
        mu: r.steps.map(function (s) { return s.mu; }),
        viol: r.steps.map(function (s) { return s.vmax; }),
        kkt: r.steps.map(function (s) { return s.kkt; }),
        f: r.steps.map(function (s) { return s.f; })
      }
    });
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function paramsSummary() {
    if (state.dirty) return { '状态': '参数尚未应用，请先重新求解' };
    return {
      '目标函数': state.expr,
      '约束': problem().gs.map(function (g) { return g.label; }).join('；'),
      '初始点': '(' + state.x0[0] + ', ' + state.x0[1] + ')',
      '初始罚因子 μ₀': state.mu0,
      '放大系数 c': state.factor,
      '外层迭代上限': state.maxOuter
    };
  }

  /* ---------------- 交互 ---------------- */
  function toggleFields() {
    var p = problem();
    var cur2 = activePreset();
    document.getElementById('presetNote').textContent = p.note;
    document.querySelectorAll('#presetBox [data-preset]').forEach(function (b) {
      var on = !!cur2 && b.dataset.preset === cur2.id;
      b.classList.toggle('btn-dark', on);
      b.classList.toggle('btn-ghost', !on);
    });
  }

  function bind() {
    var panel = document.querySelector('.ctrl-panel');
    panel.addEventListener('input', function (e) {
      if (!e.target.matches('input:not([type=range])')) return;
      stopPlay();
      state.dirty = true;
      ui.setStale(true);
      e.target.classList.remove('input-invalid');
      document.getElementById('errBox').textContent = '';
    });
    function tick() {
      if (state.step >= state.result.steps.length - 1) { stopPlay(); return; }
      state.step++; renderAll();
    }
    var speedCtl = ui.bindSpeed(panel, function (v) {
      if (state.playing) { clearInterval(state.timer); state.timer = setInterval(tick, v); }
    });

    document.querySelectorAll('#presetBox [data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-preset'), p = null;
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) p = PRESETS[i];
        if (!p) return;
        state.presetId = id;
        document.getElementById('fExpr').value = p.fText;
        document.getElementById('g1Expr').value = p.gs[0].text;
        document.getElementById('g2Expr').value = p.gs[1] ? p.gs[1].text : '';
        document.getElementById('x0Val').value = p.x0[0];
        document.getElementById('y0Val').value = p.x0[1];
        toggleFields();
        apply();
      });
    });

    document.getElementById('btnApply').addEventListener('click', apply);
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches('input:not([type=range])')) apply();
    });

    // 两步式：第 1 步求解、第 2 步判据，各自独立渲染
    var segStage = document.querySelector('[data-seg="stage"]');
    segStage.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      state.stage = b.getAttribute('data-value');
      segStage.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      document.getElementById('stagePenalty').classList.toggle('hidden', state.stage !== 'penalty');
      document.getElementById('stageKkt').classList.toggle('hidden', state.stage !== 'kkt');
      stopPlay();
      renderAll();
    });

    var segTarget = document.querySelector('[data-seg="kktTarget"]');
    function applyKktPoint() {
      var x = parseFloat(document.getElementById('kktX').value);
      var y = parseFloat(document.getElementById('kktY').value);
      state.kktX = x;
      state.kktY = y;
      renderKKT();
    }
    segTarget.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      state.kktTarget = b.getAttribute('data-value');
      segTarget.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      document.getElementById('kktCustomRow').classList.toggle('hidden', state.kktTarget !== 'custom');
      if (state.kktTarget === 'custom') applyKktPoint();
      else renderKKT();
    });
    document.getElementById('kktX').addEventListener('input', applyKktPoint);
    document.getElementById('kktY').addEventListener('input', applyKktPoint);

    document.getElementById('btnStep').addEventListener('click', function () {
      stopPlay(); if (state.step < state.result.steps.length - 1) { state.step++; renderAll(); }
    });
    document.getElementById('btnNext').addEventListener('click', function () {
      stopPlay(); if (state.step < state.result.steps.length - 1) { state.step++; renderAll(); }
    });
    document.getElementById('btnPrev').addEventListener('click', function () {
      stopPlay(); if (state.step > 0) { state.step--; renderAll(); }
    });
    document.getElementById('btnEnd').addEventListener('click', function () {
      stopPlay(); state.step = state.result.steps.length - 1; renderAll();
    });
    document.getElementById('btnPlay').addEventListener('click', function () {
      if (state.playing) { stopPlay(); return; }
      if (state.step >= state.result.steps.length - 1) { state.step = 0; renderAll(); }
      state.playing = true;
      this.innerHTML = '<svg><use href="#i-pause"/></svg>暂停';
      state.timer = setInterval(tick, speedCtl.value());
    });
    document.getElementById('btnSave').addEventListener('click', saveRecord);
    document.getElementById('btnNote').addEventListener('click', function () {
      var rec = saveRecord();
      if (rec) root.OptLab.app.openNoteDraft(rec);
    });
    document.getElementById('btnResetAll').addEventListener('click', function () {
      stopPlay();
      var p = PRESETS[0];
      state.presetId = p.id;
      state.expr = p.fText;
      state.gTexts = [p.gs[0].text];
      state.f = p.f;
      state.gs = [p.gs[0].g];
      state.x0 = p.x0.slice();
      state.mu0 = 1; state.factor = 10; state.maxOuter = 8; state.vtol = 1e-6;
      document.getElementById('fExpr').value = state.expr;
      document.getElementById('g1Expr').value = state.gTexts[0];
      document.getElementById('g2Expr').value = '';
      document.getElementById('x0Val').value = state.x0[0];
      document.getElementById('y0Val').value = state.x0[1];
      document.getElementById('mu0Val').value = state.mu0;
      document.getElementById('factorVal').value = state.factor;
      document.getElementById('outerVal').value = state.maxOuter;
      document.getElementById('vtolVal').value = state.vtol;
      toggleFields(); apply(); ui.toast('已恢复默认参数');
    });
  }

  function render(el) {
    stopPlay();
    state.stage = 'penalty';
    state.kktTarget = 'current';
    el.innerHTML = shell();
    bind();
    toggleFields();
    apply();
    root.OptLab.assistant.setContext('constr', '约束优化 · 罚函数与 KKT', paramsSummary);
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.constr = { render: render, destroy: stopPlay };
})(typeof window !== 'undefined' ? window : globalThis);
