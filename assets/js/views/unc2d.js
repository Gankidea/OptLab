/* ============================================================
 * 视图：多维无约束优化（n = 2 可视化；最速下降 / 共轭梯度 / BFGS / 牛顿）
 * 左侧参数区 + 右侧等高线与轨迹画布、迭代表、收敛曲线、四法对比
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var NAME = { gd: '最速下降法', cg: '共轭梯度法 (FR)', bfgs: 'BFGS 拟牛顿法', newton: '牛顿法' };
  var SHORT = { gd: '最速下降', cg: '共轭梯度', bfgs: 'BFGS', newton: '牛顿' };
  var SEARCH_NAME = { exact: '精确线搜索', armijo: 'Armijo 回溯', fixed: '固定步长' };
  var STATUS_TEXT = {
    converged: ['已收敛', 'ok'], max_iter: ['达到最大迭代', 'warn'],
    diverged: ['迭代发散', 'bad'], stagnant: ['步长退化', 'warn']
  };

  var PRESETS = A.UNC2D_PRESETS;

  var state = {
    presetId: 'bowl', method: 'gd', search: 'exact', alpha: 0.1,
    expr: PRESETS[0].text, f: PRESETS[0].f,
    x0: [-2, 1.5], tol: 1e-6, maxIter: 200,
    result: null, cmp: null, step: 0, playing: false, timer: null, dirty: false
  };

  function normExpr(s) { return String(s || '').replace(/\s+/g, ''); }

  // 数值格式化：发散或极小值改用科学计数（-1.24e+62），避免长串数字撑破表格
  function num(v, d) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e5 || a < 1e-4)) return v.toExponential(2);
    return U.fmt(v, d);
  }

  /** 当前表达式若与某个预设完全一致，返回该预设；否则视为自定义函数 */
  function activePreset() {
    var key = normExpr(state.expr);
    for (var i = 0; i < PRESETS.length; i++) if (normExpr(PRESETS[i].text) === key) return PRESETS[i];
    return null;
  }

  /**
   * 当前问题的完整描述：预设直接返回；自定义函数按初始点估计绘图范围，
   * 并且不画"已知最优点"标记（自定义函数的最优点平台无从得知）。
   */
  function problem() {
    var p = activePreset();
    if (p) return p;
    var spanX = Math.max(2, Math.abs(state.x0[0]) * 1.5);
    var spanY = Math.max(2, Math.abs(state.x0[1]) * 1.5);
    return {
      id: 'custom', name: '自定义函数', expr: state.expr, text: state.expr,
      f: state.f, x0: state.x0.slice(), optimum: null,
      domain: { x: [state.x0[0] - spanX, state.x0[0] + spanX], y: [state.x0[1] - spanY, state.x0[1] + spanY] },
      note: '自定义函数：热力图与等高线按当前表达式即时计算，坐标范围以初始点为中心自动估计。'
    };
  }

  function shell() {
    var presetBtns = PRESETS.map(function (p) {
      return '<button class="btn btn-ghost btn-xs" data-preset="' + p.id + '" data-help="unc2d-preset">' + p.name + '</button>';
    }).join('');
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 无约束优化</div>' +
      '<div class="lab-head"><div><h1>多维无约束优化 <span class="badge teal">无约束优化</span></h1>' +
      '<p class="lab-desc">在等高线上观察迭代点如何一步步走向谷底：方向由梯度（或共轭方向、逆海森）决定，步长由线搜索决定。目标函数可自行输入，四个预设只是快捷填充。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/unc2d/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +

      '<div class="lab-body"><aside class="panel ctrl-panel">' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>参数设置</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnResetAll">重置</button></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">算法</div>' +
      '<div class="segmented" data-seg="method">' +
      '<button data-value="gd" class="active" data-help="unc2d-method">最速下降</button>' +
      '<button data-value="cg" data-help="unc2d-method">共轭梯度</button>' +
      '<button data-value="bfgs" data-help="unc2d-method">BFGS</button>' +
      '<button data-value="newton" data-help="unc2d-method">牛顿法</button>' +
      '</div><p class="tiny muted" id="methodNote" style="margin:8px 0 0"></p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">目标函数</div>' +
      ui.field('f(x, y)', '<input class="input mono" id="fExpr" data-help="unc2d-f" value="' + U.esc(state.expr) + '" spellcheck="false">') +
      '<div class="flex wrap gap-6" id="presetBox">' + presetBtns + '</div>' +
      '<p class="tiny muted" id="presetNote" style="margin:8px 0 0"></p>' +
      '<p class="tiny muted" style="margin:6px 0 0">变量写作 <code>x</code>、<code>y</code>（即 x₁、x₂），支持 sin/cos/exp/sqrt 与幂运算；下面四个预设只是快捷填充，改成自己的式子再点「应用参数」即可。</p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">初始点与停止条件</div>' +
      '<div class="input-row">' +
      ui.field('初始点 x', '<input class="input mono" id="x0Val" data-help="unc2d-x0" type="number" step="0.1" value="' + state.x0[0] + '">') +
      ui.field('初始点 y', '<input class="input mono" id="y0Val" data-help="unc2d-x0" type="number" step="0.1" value="' + state.x0[1] + '">') +
      '</div>' +
      '<div class="input-row">' +
      ui.field('梯度容差 ε', '<input class="input mono" id="tolVal" data-help="unc2d-tol" type="number" step="0.000001" value="' + state.tol + '" title="停止条件 ‖g‖ < ε">') +
      ui.field('最大迭代', '<input class="input mono" id="iterVal" type="number" step="1" min="1" max="5000" value="' + state.maxIter + '">') +
      '</div></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">线搜索</div>' +
      '<div class="segmented" data-seg="search">' +
      '<button data-value="exact" class="active" data-help="unc2d-search">精确</button>' +
      '<button data-value="armijo" data-help="unc2d-search">Armijo</button>' +
      '<button data-value="fixed" data-help="unc2d-search">固定步长</button>' +
      '</div>' +
      '<div id="alphaWrap" style="display:none">' +
      ui.field('步长 α', '<input class="input mono" id="alphaVal" data-help="unc2d-alpha" type="number" step="0.01" min="0.000001" value="' + state.alpha + '">', '固定步长') +
      '</div>' +
      '<p class="tiny muted" id="searchNote" style="margin:8px 0 0"></p>' +
      '<button class="btn btn-dark btn-block" id="btnApply" data-help="unc2d-apply" style="margin-top:8px">应用参数</button>' +
      '<div class="tiny" id="errBox" role="alert" style="color:var(--danger);margin-top:6px"></div>' +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">执行</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev" aria-label="上一步">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep" data-help="unc2d-step"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay" data-help="unc2d-play"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext" aria-label="下一步">›</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm mt-1" id="btnEnd">跳到收敛</button>' +
      '<div class="flex-between mt-1"><span class="tiny muted">进度</span><span class="tiny mono" id="progress">第 0 步 / 共 0 步</span></div>' +
      ui.speedSlider(700) +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">当前状态</div>' +
      '<div class="kpi-grid" style="grid-template-columns:1fr 1fr">' +
      '<div class="kpi"><div class="kpi-label">f(xₖ)</div><div class="kpi-value brand" id="kpiF">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">‖gₖ‖</div><div class="kpi-value" id="kpiG">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">步长 αₖ</div><div class="kpi-value" id="kpiA">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">迭代 k</div><div class="kpi-value" id="kpiK">—</div></div>' +
      '</div><div id="statusBadge" class="mt-1"></div></div>' +
      '</aside>' +

      '<section class="lab-main" id="labMain">' +
      '<div class="stale-bar hidden" id="staleBar"><b>参数未应用：</b>下方仍是上一次有效求解的结果，请点击「应用参数」更新。</div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>等高线与迭代轨迹</div>' +
      '<span class="panel-sub" id="trailCap"></span>' +
      '<span class="panel-sub" id="stepCaption">初始点</span></div>' +
      '<div id="viz" class="chart-box"></div>' +
      '<div class="viz-legend">' +
      '<span><i style="background:#b7791f"></i>等高线（颜色越深函数值越大）</span>' +
      '<span><i style="background:#c2410c"></i>迭代路径</span>' +
      '<span><i style="background:#0f6b63"></i>当前点与下降方向</span>' +
      '<span><i style="background:#1c1b19"></i>已知最优点 x*</span>' +
      '</div></div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>迭代明细</div>' +
      '<span class="panel-sub">点击行跳转</span></div><div class="table-wrap" id="tableWrap"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>梯度范数下降</div>' +
      '<span class="panel-sub">‖gₖ‖，对数轴</span></div><div id="conv" class="chart-box"></div></div>' +
      '</div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>四法对比</div>' +
      '<span class="panel-sub">同一函数、同一起点与线搜索</span></div><div id="cmp"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>这一步在做什么</div></div>' +
      '<div id="explain"></div></div>' +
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
    var x0 = parseFloat(document.getElementById('x0Val').value);
    var y0 = parseFloat(document.getElementById('y0Val').value);
    var tol = parseFloat(document.getElementById('tolVal').value);
    var maxIter = document.getElementById('iterVal').valueAsNumber;
    var alpha = parseFloat(document.getElementById('alphaVal').value);
    var expr = document.getElementById('fExpr').value.trim();
    setError('');

    if (!isFinite(x0) || !isFinite(y0)) { setError('请填写有效的初始点坐标'); return; }
    if (!isFinite(tol) || tol <= 0) { setError('梯度容差必须为正'); return; }
    if (!Number.isSafeInteger(maxIter) || maxIter < 1 || maxIter > 5000) { setError('最大迭代次数请填写 1～5000 的整数'); return; }
    if (state.search === 'fixed' && (!isFinite(alpha) || alpha <= 0)) { setError('固定步长必须为正'); return; }

    var compiled;
    try {
      var scopeFn = root.OptLab.expr.compile(expr);
      compiled = function (x, y) { return scopeFn({ x: x, y: y }); };
      if (!isFinite(compiled(x0, y0))) throw new Error('在初始点处取值不是有限数，请检查定义域');
    } catch (e) {
      setError('表达式错误：' + e.message);
      return;
    }

    if (!isFinite(alpha) || alpha <= 0) alpha = state.alpha;
    state.expr = expr;
    state.f = compiled;
    state.x0 = [x0, y0];
    state.tol = tol; state.maxIter = maxIter; state.alpha = alpha;

    var cfg = {
      f: compiled, x0: [x0, y0], search: state.search,
      alpha: alpha, tol: tol, maxIter: maxIter
    };

    // 四法对比：同函数、同起点、同一线搜索与迭代上限，只换方向
    state.cmp = A.UNC2D_METHODS.map(function (m) {
      try { return A.unc2dSolve(Object.assign({}, cfg, { method: m })); } catch (e) { return null; }
    });
    var idx = A.UNC2D_METHODS.indexOf(state.method);
    state.result = state.cmp[idx];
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

    // 轨迹远到把预设范围盖住时（例如发散或沿某个方向没有极小点），
    // 整幅视野改为贴合轨迹本身，保证轨迹永远落在画布内。
    if (x1 - x0 > (bx[1] - bx[0]) * 8) { x0 = px0; x1 = px1; }
    if (y1 - y0 > (by[1] - by[0]) * 8) { y0 = py0; y1 = py1; }

    if (!(x1 > x0)) { x0 -= 1; x1 += 1; }
    if (!(y1 > y0)) { y0 -= 1; y1 += 1; }

    var padX = (x1 - x0) * 0.06, padY = (y1 - y0) * 0.06;
    return { x0: x0 - padX, x1: x1 + padX, y0: y0 - padY, y1: y1 + padY, expanded: expanded };
  }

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
      NAME[state.method] + ' 在「' + p.name + '」上的等高线与迭代轨迹，第 ' + st.k + ' 步');
    if (!svg) return;

    var dom = domainOf(p);
    // 坐标量级较大时刻度串会变长，左侧留宽一些，避免刻度文字被裁
    if (Math.max(Math.abs(dom.x0), Math.abs(dom.x1), Math.abs(dom.y0), Math.abs(dom.y1)) >= 1000) m.l = 60;
    var xs = d3.scaleLinear().domain([dom.x0, dom.x1]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain([dom.y0, dom.y1]).range([H - m.b, m.t]);
    var f = state.f;

    var NX = 74, NY = 54;
    var vals = new Array(NX * NY);
    var vmin = Infinity, vmax = -Infinity, j, i;
    for (j = 0; j < NY; j++) {
      var gy = dom.y0 + (dom.y1 - dom.y0) * j / (NY - 1);
      for (i = 0; i < NX; i++) {
        var gx = dom.x0 + (dom.x1 - dom.x0) * i / (NX - 1);
        var v = f(gx, gy);
        vals[j * NX + i] = isFinite(v) ? v : NaN;
        if (isFinite(v)) { if (v < vmin) vmin = v; if (v > vmax) vmax = v; }
      }
    }
    var logSpan = Math.log1p(Math.max(vmax - vmin, 1e-12));

    var plot = svg.append('g');
    var clipId = 'uncClip';
    svg.append('defs').append('clipPath').attr('id', clipId)
      .append('rect').attr('x', m.l).attr('y', m.t)
      .attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);
    var inner = plot.append('g').attr('clip-path', 'url(#' + clipId + ')');

    var inView = function (px, py) {
      return px >= m.l + 2 && px <= W - m.r - 2 && py >= m.t + 2 && py <= H - m.b - 2;
    };
    /** 标注默认放在点的右上方；贴近右/上边界时翻到另一侧，避免文字跑到画布之外 */
    var tagAt = function (px, py, wGuess) {
      var tx = px + 8, ty = py - 8, anchor = 'start';
      if (tx + wGuess > W - m.r) { tx = px - 8; anchor = 'end'; }
      if (ty < m.t + 10) ty = py + 15;
      return { x: tx, y: ty, anchor: anchor };
    };

    // 热力图：按 log(1+f−fmin) 映射到浅→深的暖色
    var cw = (W - m.l - m.r) / (NX - 1), ch = (H - m.t - m.b) / (NY - 1);
    for (j = 0; j < NY; j++) {
      var py = H - m.b - j * ch;
      for (i = 0; i < NX; i++) {
        var vv = vals[j * NX + i];
        var t = isFinite(vv) ? Math.log1p(Math.max(vv - vmin, 0)) / logSpan : 1;
        inner.append('rect')
          .attr('x', m.l + i * cw - cw / 2).attr('y', py - ch / 2)
          .attr('width', cw + 1).attr('height', ch + 1)
          .attr('fill', ramp(t));
      }
    }

    // 等高线：对格点值取分位数作为阈值，避免最优点附近线条挤在一起
    var sorted = vals.filter(function (v) { return isFinite(v); }).slice().sort(function (a, b) { return a - b; });
    var levels = [];
    for (var q = 1; q <= 9; q++) {
      var idx = Math.floor(sorted.length * q / 10);
      if (idx < sorted.length) levels.push(sorted[idx]);
    }
    levels = levels.filter(function (v, k2) { return k2 === 0 || v > levels[k2 - 1] * (1 + 1e-9); });
    try {
      var geo = d3.contours().size([NX, NY]).thresholds(levels)(vals);
      geo.forEach(function (c) {
        (c.coordinates || []).forEach(function (poly) {
          poly.forEach(function (ring) {
            var dpath = ring.map(function (pt, n2) {
              var px = xs(dom.x0 + pt[0] / (NX - 1) * (dom.x1 - dom.x0));
              var py2 = ys(dom.y0 + pt[1] / (NY - 1) * (dom.y1 - dom.y0));
              return (n2 ? 'L' : 'M') + px.toFixed(1) + ',' + py2.toFixed(1);
            }).join(' ') + 'Z';
            inner.append('path').attr('d', dpath).attr('fill', 'none')
              .attr('stroke', 'rgba(28,27,25,0.22)').attr('stroke-width', 0.9);
          });
        });
      });
    } catch (e) { /* 极端数值下跳过等高线，热力图仍然可读 */ }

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

    // 已知最优点
    if (p.optimum) {
      var ox = xs(p.optimum[0]), oy = ys(p.optimum[1]);
      svg.append('circle').attr('cx', ox).attr('cy', oy).attr('r', 6)
        .attr('fill', 'none').attr('stroke', '#1c1b19').attr('stroke-width', 1.5).attr('stroke-dasharray', '3 2');
      svg.append('circle').attr('cx', ox).attr('cy', oy).attr('r', 1.8).attr('fill', '#1c1b19');
      if (inView(ox, oy)) {
        var op = tagAt(ox, oy, 104);
        svg.append('text').attr('x', op.x).attr('y', op.y).attr('text-anchor', op.anchor)
          .attr('font-size', 10.5).attr('fill', '#1c1b19')
          .text('x* = (' + U.fmt(p.optimum[0], 2) + ', ' + U.fmt(p.optimum[1], 2) + ')');
      }
    }

    var visited = state.result.steps.slice(0, state.step + 1).filter(function (s) {
      return isFinite(s.x) && isFinite(s.y);
    });

    // 迭代路径
    if (visited.length > 1) {
      inner.append('path').datum(visited.map(function (s) { return [xs(s.x), ys(s.y)]; }))
        .attr('d', d3.line().x(function (d) { return d[0]; }).y(function (d) { return d[1]; }))
        .attr('fill', 'none').attr('stroke', 'rgba(194,65,12,0.55)').attr('stroke-width', 1.8)
        .attr('stroke-dasharray', '5 4');
    }

    visited.forEach(function (s, k2) {
      var isLast = k2 === visited.length - 1;
      svg.append('circle').attr('cx', xs(s.x)).attr('cy', ys(s.y))
        .attr('r', isLast ? 6.5 : 3.2)
        .attr('fill', isLast ? '#0f6b63' : '#fff')
        .attr('stroke', isLast ? '#0f6b63' : '#c2410c')
        .attr('stroke-width', isLast ? 2.2 : 1.4);
      if ((isLast || (visited.length <= 14 && k2 > 0)) && inView(xs(s.x), ys(s.y))) {
        var lp = tagAt(xs(s.x), ys(s.y), isLast ? 36 : 30);
        svg.append('text').attr('x', lp.x).attr('y', lp.y).attr('text-anchor', lp.anchor)
          .attr('font-size', 9.5).attr('fill', isLast ? '#0f6b63' : '#918a7e')
          .attr('font-weight', isLast ? 700 : 400).text('k=' + s.k);
      }
    });

    // 当前步的下降方向箭头
    if (st.k > 0 && state.step > 0) {
      var prev = state.result.steps[state.step - 1];
      if (prev && isFinite(prev.x) && isFinite(prev.y)) {
        var x1p = xs(prev.x), y1p = ys(prev.y), x2p = xs(st.x), y2p = ys(st.y);
        svg.append('defs').append('marker')
          .attr('id', 'uncArrow').attr('viewBox', '0 0 10 10')
          .attr('refX', 8).attr('refY', 5).attr('markerWidth', 5).attr('markerHeight', 5)
          .attr('orient', 'auto-start-reverse')
          .append('path').attr('d', 'M 0 0 L 10 5 L 0 10 z').attr('fill', '#0f6b63');
        inner.append('line').attr('x1', x1p).attr('y1', y1p).attr('x2', x2p).attr('y2', y2p)
          .attr('stroke', '#0f6b63').attr('stroke-width', 1.6).attr('marker-end', 'url(#uncArrow)');
      }
    }

    var cap = document.getElementById('stepCaption');
    if (cap) {
      cap.textContent = 'k = ' + st.k + ' · (x, y) = (' + num(st.x, 4) + ', ' + num(st.y, 4) +
        ') · f = ' + num(st.f, 5);
    }
    var tc = document.getElementById('trailCap');
    if (tc) tc.textContent = '已访问 ' + visited.length + ' 个点' + (dom.expanded ? ' · 视野已按轨迹扩展' : '');
  }

  /* ---------------- 表格与图表 ---------------- */
  function renderTable() {
    var box = document.getElementById('tableWrap');
    var rows = state.result.steps.map(function (s, i) {
      return '<tr class="' + (i === state.step ? 'current' : '') + '" data-row="' + i + '">' +
        '<td>' + s.k + '</td>' +
        '<td>' + num(s.x, 5) + '</td>' +
        '<td>' + num(s.y, 5) + '</td>' +
        '<td>' + num(s.f, 5) + '</td>' +
        '<td>' + num(s.gnorm, 4) + '</td>' +
        '<td>' + (s.alpha === null ? '—' : num(s.alpha, 5)) + '</td>' +
        '</tr>';
    }).join('');
    box.innerHTML = '<table class="data-table"><thead><tr><th>k</th><th>x</th><th>y</th>' +
      '<th>f(xₖ)</th><th>‖gₖ‖</th><th>αₖ</th></tr></thead><tbody>' + rows + '</tbody></table>';
    box.querySelectorAll('tr[data-row]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        stopPlay(); state.step = Number(tr.dataset.row); renderAll();
      });
    });
  }

  function renderConv() {
    var series = [];
    A.UNC2D_METHODS.forEach(function (m, i) {
      var r = state.cmp && state.cmp[i];
      if (!r) return;
      var pts = [];
      r.steps.forEach(function (s) {
        if (s.k === 0 || !isFinite(s.gnorm)) return;
        pts.push([s.k, Math.max(s.gnorm, 1e-14)]);
      });
      if (!pts.length) return;
      var active = m === state.method;
      series.push({
        name: SHORT[m], color: [C.accent, C.curve, C.violet, C.blue][i],
        points: pts, dash: active ? null : '4 3', width: active ? 2.4 : 1.5
      });
    });
    root.OptLab.chart.line(document.getElementById('conv'), {
      series: series, xLabel: '迭代 k', yLabel: '‖gₖ‖', height: 250, width: 520, logY: true,
      ariaLabel: '四种方法的梯度范数下降曲线'
    });
  }

  function renderCompare() {
    var rows = A.UNC2D_METHODS.map(function (m, i) {
      var r = state.cmp && state.cmp[i];
      if (!r) return '';
      var st = STATUS_TEXT[r.status] || [r.status, 'grey'];
      return '<tr' + (m === state.method ? ' style="background:rgba(194,65,12,0.05)"' : '') + '>' +
        '<td class="lft">' + SHORT[m] + (m === state.method ? ' <span class="pill">当前</span>' : '') + '</td>' +
        '<td>' + r.iterations + '</td>' +
        '<td>' + num(r.f, 4) + '</td>' +
        '<td>' + num(r.gnorm, 3) + '</td>' +
        '<td class="lft"><span class="badge ' + st[1] + '">' + st[0] + '</span></td></tr>';
    }).join('');
    document.getElementById('cmp').innerHTML = '<table class="data-table"><thead><tr>' +
      '<th style="text-align:left">方法</th><th>迭代</th><th>f(x*)</th><th>‖g‖</th><th style="text-align:left">状态</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tiny muted" style="margin-top:8px">' +
      (state.search === 'exact'
        ? '精确线搜索下，二次函数上共轭梯度理论上至多 n = 2 步到达最优点；' +
          '最速下降只能沿负梯度走，靠近最优点时步长越来越小、方向反复横跳。'
        : state.search === 'armijo'
          ? 'Armijo 只要求"充分下降"，不保证方向共轭，因此共轭梯度可能退化成很慢的锯齿路径。'
          : '固定步长不检查函数是否下降：步长超过 2/L（L 为海森最大特征值的上界）时会直接发散。') +
      '</div>';
  }

  function renderExplain() {
    var st = cur();
    var badge = STATUS_TEXT[state.result.status] || [state.result.status, 'grey'];
    var formula = {
      gd: 'x<sub>k+1</sub> = x<sub>k</sub> + α<sub>k</sub>·(−g<sub>k</sub>)',
      cg: 'd<sub>k</sub> = −g<sub>k</sub> + β<sub>k</sub>d<sub>k−1</sub>，β<sub>k</sub> = ‖g<sub>k</sub>‖² / ‖g<sub>k−1</sub>‖²',
      bfgs: 'd<sub>k</sub> = −H<sub>k</sub>g<sub>k</sub>，H<sub>k</sub> = (I − ρsyᵀ)H<sub>k−1</sub>(I − ρysᵀ) + ρssᵀ',
      newton: 'd<sub>k</sub> = −[∇²f(x<sub>k</sub>)]<sup>−1</sup>g<sub>k</sub>'
    }[state.method];
    var prev = state.step > 0 ? state.result.steps[state.step - 1] : null;

    document.getElementById('explain').innerHTML =
      '<div class="formula">' + formula + '</div>' +
      '<p class="mt-1" style="font-size:13px">' +
      (st.k === 0
        ? '初始点处梯度为 (' + num(st.g[0], 4) + ', ' + num(st.g[1], 4) + ')，范数 ' + num(st.gnorm, 4) +
          '，第一步将沿 −g₀ 方向前进。'
        : '第 ' + st.k + ' 步：方向 d = (' + num(st.direction[0], 4) + ', ' + num(st.direction[1], 4) + ')，' +
          '步长 α = ' + num(st.alpha, 6) + '（' + SEARCH_NAME[state.result.search] + '，函数求值 ' + st.tries + ' 次），' +
          'f 从 ' + num(prev.f, 5) + ' 降到 ' + num(st.f, 5) + '，‖g‖ 从 ' + num(prev.gnorm, 4) + ' 降到 ' + num(st.gnorm, 4) + '。') +
      '</p>' +
      '<div class="flex-between mt-1"><span class="tiny muted">运行状态</span><span class="badge ' + badge[1] + '">' + badge[0] + '</span></div>' +
      '<div class="tiny muted" style="margin-top:6px">' + problem().note + '</div>';
  }

  function renderAll() {
    if (!state.result) return;
    renderViz(); renderConv(); renderCompare(); renderExplain(); updateKPI();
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
    document.getElementById('kpiG').textContent = num(st.gnorm, 4);
    document.getElementById('kpiA').textContent = st.alpha === null ? '—' : num(st.alpha, 5);
    document.getElementById('kpiK').textContent = st.k;
    document.getElementById('btnEnd').textContent = state.result.status === 'converged' ? '跳到收敛' : '跳到末步';
    var badge = STATUS_TEXT[state.result.status] || [state.result.status, 'grey'];
    document.getElementById('statusBadge').innerHTML = '<span class="badge ' + badge[1] + '">' + badge[0] + '</span>' +
      ' <span class="tiny muted">共 ' + state.result.iterations + ' 次迭代，末 ‖g‖ = ' + num(state.result.gnorm, 6) + '</span>';
  }

  /* ---------------- 保存与助教 ---------------- */
  function summaryText() {
    var r = state.result;
    return [
      '目标函数：' + problem().name + '，f(x, y) = ' + state.expr,
      '算法：' + NAME[state.method] + '，线搜索：' + SEARCH_NAME[state.search] +
        (state.search === 'fixed' ? '（α = ' + state.alpha + '）' : ''),
      '初始点：(' + state.x0[0] + ', ' + state.x0[1] + ')，容差 ‖g‖ < ' + state.tol + '，最大迭代 ' + state.maxIter,
      '迭代次数：' + r.iterations + '，终止状态：' + (STATUS_TEXT[r.status] ? STATUS_TEXT[r.status][0] : r.status),
      '结果：x* ≈ (' + num(r.x[0], 6) + ', ' + num(r.x[1], 6) + ')，f(x*) = ' + num(r.f, 8) + '，‖g‖ = ' + num(r.gnorm, 8)
    ].join('\n');
  }

  function saveRecord() {
    if (state.dirty || !state.result) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var r = state.result;
    var rec = root.OptLab.store.addRecord({
      title: NAME[state.method] + ' · ' + problem().name,
      lab: 'unc2d', labName: '多维无约束优化', method: NAME[state.method] + ' + ' + SEARCH_NAME[state.search],
      params: {
        problem: problem().name, f: state.expr, x0: state.x0.slice(), search: SEARCH_NAME[state.search],
        stepSize: state.search === 'fixed' ? state.alpha : null, tol: state.tol, maxIter: state.maxIter
      },
      metrics: {
        x: r.x[0], y: r.x[1], fStar: r.f, gradNorm: r.gnorm,
        iterations: r.iterations, status: r.status
      },
      summary: summaryText(),
      series: {
        k: r.steps.map(function (s) { return s.k; }),
        grad: r.steps.map(function (s) { return s.gnorm; }),
        f: r.steps.map(function (s) { return s.f; })
      }
    });
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function paramsSummary() {
    if (state.dirty) return { '状态': '参数尚未应用，请先重新求解' };
    var o = {
      '目标函数': problem().name,
      '表达式': state.expr,
      '算法': NAME[state.method],
      '线搜索': SEARCH_NAME[state.search],
      '初始点': '(' + state.x0[0] + ', ' + state.x0[1] + ')',
      '容差 ε': state.tol
    };
    if (state.search === 'fixed') o['步长 α'] = state.alpha;
    return o;
  }

  /* ---------------- 交互 ---------------- */
  function toggleFields() {
    document.getElementById('alphaWrap').style.display = state.search === 'fixed' ? '' : 'none';
    document.getElementById('methodNote').textContent = {
      gd: '一阶方法：只用梯度，方向固定为负梯度；实现最简单，但病态问题上收敛最慢。',
      cg: '用历史方向构造共轭方向；二次函数上至多 n 步收敛，只需一阶信息。',
      bfgs: '拟牛顿：用梯度差商逼近逆海森，兼具快速与稳定，是工程上最常用的一阶方法。',
      newton: '二阶方法：直接用海森矩阵修正方向，极小点附近二次收敛，但要求海森正定。'
    }[state.method];
    document.getElementById('searchNote').textContent = {
      exact: '精确：沿方向做一维极小（倍增定区间 + 黄金分割），收敛快但函数求值多。',
      armijo: 'Armijo：从 α = 1 起反复减半，只要"充分下降"就接受，代价低但不保证方向共轭。',
      fixed: '固定步长：不检查是否下降，便于观察发散，教学演示用。'
    }[state.search];
    var p = problem();
    var cur = activePreset();
    document.getElementById('presetNote').textContent = p.note;
    document.querySelectorAll('#presetBox [data-preset]').forEach(function (b) {
      var on = !!cur && b.dataset.preset === cur.id;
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

    var segMethod = document.querySelector('[data-seg="method"]');
    segMethod.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      state.method = b.getAttribute('data-value');
      segMethod.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      toggleFields();
      apply();
    });
    var segSearch = document.querySelector('[data-seg="search"]');
    segSearch.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      state.search = b.getAttribute('data-value');
      segSearch.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      toggleFields();
      apply();
    });
    document.querySelectorAll('#presetBox [data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-preset'), p = null;
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) p = PRESETS[i];
        if (!p) return;
        state.presetId = id;
        document.getElementById('fExpr').value = p.text;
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
      state.presetId = 'bowl'; state.method = 'gd'; state.search = 'exact'; state.alpha = 0.1;
      state.expr = PRESETS[0].text; state.f = PRESETS[0].f;
      state.tol = 1e-6; state.maxIter = 200;
      state.x0 = PRESETS[0].x0.slice();
      document.getElementById('fExpr').value = state.expr;
      document.getElementById('x0Val').value = state.x0[0];
      document.getElementById('y0Val').value = state.x0[1];
      document.getElementById('tolVal').value = state.tol;
      document.getElementById('iterVal').value = state.maxIter;
      document.getElementById('alphaVal').value = state.alpha;
      document.querySelector('[data-seg="method"]').querySelectorAll('button').forEach(function (x) {
        x.classList.toggle('active', x.dataset.value === 'gd');
      });
      document.querySelector('[data-seg="search"]').querySelectorAll('button').forEach(function (x) {
        x.classList.toggle('active', x.dataset.value === 'exact');
      });
      toggleFields(); apply(); ui.toast('已恢复默认参数');
    });
  }

  function render(el) {
    stopPlay();
    el.innerHTML = shell();
    bind();
    toggleFields();
    apply();
    root.OptLab.assistant.setContext('unc2d', '多维无约束优化', paramsSummary);
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.unc2d = { render: render, destroy: stopPlay };
})(typeof window !== 'undefined' ? window : globalThis);
