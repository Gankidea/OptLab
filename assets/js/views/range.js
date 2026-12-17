/* ============================================================
 * 视图：一维搜索 · 区间消去法（黄金分割 / 斐波那契 / 二分）
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var METHOD_NAME = { golden: '黄金分割法', fibonacci: '斐波那契法', bisection: '二分法' };
  var METHOD_COLOR = { golden: C.accent, fibonacci: C.violet, bisection: C.blue };
  var SPEED = 700;

  var state = {
    method: 'golden',
    fExpr: '(x-2)^2 + 1',
    a: 0,
    b: 5,
    eps: 0.0001,
    result: null,
    step: 0,
    playing: false,
    timer: null,
    f: null,
    dom: null,
    speed: SPEED
  };

  function shell() {
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 一维搜索</div>' +
      '<div class="lab-head"><div><h1>区间消去法 <span class="badge brand">一维搜索</span></h1>' +
      '<p class="lab-desc">黄金分割法和斐波那契法比较两处函数值，二分法判断中点导数的符号。观察每一步保留了哪一段。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/range/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +
      '<div class="lab-body">' +
      '<aside class="panel ctrl-panel">' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>参数设置</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnResetAll">重置</button></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">算法</div>' +
      '<div class="segmented" data-seg="method">' +
      '<button data-value="golden" data-help="range-method-golden" class="active">黄金分割</button>' +
      '<button data-value="fibonacci" data-help="range-method-fibonacci">斐波那契</button>' +
      '<button data-value="bisection" data-help="range-method-bisection">二分法</button>' +
      '</div>' +
      '<p class="tiny muted" id="methodNote" style="margin:8px 0 0"></p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">目标函数</div>' +
      ui.field('f(x)', '<input class="input mono" id="fExpr" data-help="range-f" value="' + U.esc(state.fExpr) + '" spellcheck="false">', '单峰') +
      '<div class="flex wrap gap-6" style="margin-top:-4px">' +
      '<button class="btn btn-ghost btn-xs" data-preset="(x-2)^2 + 1">(x−2)²+1</button>' +
      '<button class="btn btn-ghost btn-xs" data-preset="x^4 - 3*x^2 + x">x⁴−3x²+x</button>' +
      '<button class="btn btn-ghost btn-xs" data-preset="sin(x) + 0.15*x^2">sin(x)+0.15x²</button>' +
      '</div></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">搜索区间与精度</div>' +
      '<div class="input-row">' +
      ui.field('左端点 a', '<input class="input mono" id="aVal" data-help="range-a" type="number" step="0.1" value="' + state.a + '">') +
      ui.field('右端点 b', '<input class="input mono" id="bVal" data-help="range-b" type="number" step="0.1" value="' + state.b + '">') +
      '</div>' +
      ui.field('精度 ε', '<input class="input mono" id="epsVal" data-help="range-eps" type="number" step="0.0001" min="1e-10" value="' + state.eps + '">',
        '区间长度阈值') +
      '<div class="flex wrap gap-6" style="margin-top:-4px">' +
      '<button class="btn btn-ghost btn-xs" data-eps="0.01">1e−2</button>' +
      '<button class="btn btn-ghost btn-xs" data-eps="0.001">1e−3</button>' +
      '<button class="btn btn-ghost btn-xs" data-eps="0.0001">1e−4</button>' +
      '<button class="btn btn-ghost btn-xs" data-eps="0.000001">1e−6</button>' +
      '</div>' +
      '<button class="btn btn-dark btn-block mt-1" id="btnApply" data-help="range-apply">应用参数</button>' +
      '<div class="tiny" id="errBox" style="color:var(--danger);margin-top:6px" role="alert"></div>' +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">执行</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev" title="上一步">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep" data-help="range-step"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay" data-help="range-play"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext" title="下一步">›</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm mt-1" id="btnEnd">跳到收敛</button>' +
      '<div class="flex-between mt-1"><span class="tiny muted">进度</span><span class="tiny mono" id="progress">第 0 步 / 共 0 步</span></div>' +
      ui.speedSlider(SPEED) +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">本次结果</div>' +
      '<div class="kpi-grid" style="grid-template-columns:1fr 1fr">' +
      '<div class="kpi"><div class="kpi-label">x*</div><div class="kpi-value brand" id="kpiX">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">f(x*)</div><div class="kpi-value" id="kpiF">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">迭代次数</div><div class="kpi-value" id="kpiK">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">区间长度</div><div class="kpi-value" id="kpiL">—</div></div>' +
      '</div></div>' +
      '</aside>' +

      '<section class="lab-main" id="labMain">' +
      '<div class="stale-bar hidden" id="staleBar"><b>参数未应用：</b>下方仍是上一次有效求解的结果，请点击「应用参数」更新。</div>' +
      '<div class="panel viz-wrap"><div class="panel-head">' +
      '<div class="panel-title"><span class="mark"></span>区间消去过程</div>' +
      '<span class="panel-sub" id="stepCaption">初始状态</span></div>' +
      '<div id="viz" class="chart-box"></div>' +
      '<div class="viz-legend">' +
      '<span><i style="background:#0f6b63"></i>目标函数 f(x)</span>' +
      '<span><i style="background:rgba(194,65,12,0.9)"></i>当前搜索区间</span>' +
      '<span><i style="background:#b7791f"></i>试探点 a₁ / b₁</span>' +
      '<span><i style="background:#d5cec0"></i>已舍弃区域</span>' +
      '<span class="tiny muted" style="margin-left:auto">悬停查看 x 与 f(x)</span>' +
      '</div></div>' +

      '<div class="note-inline hidden" id="uniHint"></div>' +

      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>这一步在做什么</div>' +
      '<span class="panel-sub" id="explainCap"></span></div><div id="explain"></div></div>' +

      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>迭代明细</div>' +
      '<span class="flex gap-6"><span class="panel-sub">点击行可跳转</span><button class="btn btn-ghost btn-xs" id="btnCsv" title="导出本次迭代表为 CSV"><svg><use href="#i-download"/></svg>CSV</button></span></div>' +
      '<div class="table-wrap" id="tableWrap"></div></div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>区间长度收敛</div>' +
      '<span class="panel-sub">对数纵轴</span></div><div id="conv" class="chart-box"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>方法对比</div>' +
      '<span class="panel-sub">同参数</span></div><div id="cmpChart" class="chart-box"></div><div id="cmp"></div></div>' +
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

  function markInvalid(id, bad) {
    var el = document.getElementById(id);
    if (el) el.classList.toggle('input-invalid', !!bad);
  }

  function apply() {
    stopPlay();
    var expr = document.getElementById('fExpr').value.trim();
    var a = parseFloat(document.getElementById('aVal').value);
    var b = parseFloat(document.getElementById('bVal').value);
    var eps = parseFloat(document.getElementById('epsVal').value);
    markInvalid('aVal', false); markInvalid('bVal', false); markInvalid('epsVal', false); markInvalid('fExpr', false);

    if (!isFinite(a) || !isFinite(b) || b <= a) {
      setError('区间需要满足 a < b'); markInvalid('aVal', true); markInvalid('bVal', true); return;
    }
    if (!isFinite(eps) || eps <= 0) { setError('精度 ε 必须为正数'); markInvalid('epsVal', true); return; }

    var f;
    try {
      f = root.OptLab.expr.compileUnary(expr);
      var probe = f((a + b) / 2);
      if (!isFinite(probe)) throw new Error('函数在区间内取值异常');
    } catch (e) {
      setError('表达式错误：' + e.message); markInvalid('fExpr', true);
      return;
    }

    var df = function (x) { return root.OptLab.expr.deriv(f, x); };
    try {
      state.result = A.rangeSearch({ method: state.method, f: f, df: df, a: a, b: b, eps: eps, maxIter: 200 });
    } catch (e) {
      setError(e.message);
      markInvalid('fExpr', true);
      return;
    }
    state.fExpr = expr; state.a = a; state.b = b; state.eps = eps;
    state.f = f;
    state.dom = [a - 0.12 * (b - a), b + 0.12 * (b - a)];
    setError('');
    state.step = 0;

    // 单峰性提示：区间内数值导数变号多次，说明有多个极值点
    var hint = document.getElementById('uniHint');
    var ext = A.countExtrema(f, a, b, 81);
    if (ext > 1) {
      hint.innerHTML = '<b>注意：</b>区间 [' + U.fmt(a, 4) + ', ' + U.fmt(b, 4) + '] 内检测到约 ' + ext + ' 个极值点，函数可能不是单峰的。' +
        '此时无法保证找到全局极小点，建议先根据图形缩小搜索区间。';
      hint.classList.remove('hidden');
    } else {
      hint.classList.add('hidden');
    }
    renderTable();
    renderConv();
    renderCompare();
    renderAll();
  }

  function renderAll() {
    if (!state.result) return;
    renderViz(); renderExplain(); updateKPI();
    var box = document.getElementById('tableWrap');
    box.querySelector('tr.current').classList.remove('current');
    box.querySelector('[data-row="' + state.step + '"]').classList.add('current');
    ui.followRow(box);
    var last = state.result.steps.length - 1;
    document.getElementById('progress').textContent = '第 ' + state.step + ' 步 / 共 ' + last + ' 步';
    document.getElementById('btnPrev').disabled = state.step <= 0;
    document.getElementById('btnNext').disabled = state.step >= last;
    document.getElementById('btnStep').disabled = state.step >= last;
  }

  function currentStep() {
    return state.result ? state.result.steps[state.step] : null;
  }

  /* ---------------- 图形 ---------------- */
  function renderViz() {
    var st = currentStep();
    if (!st) return;
    var W = 840, H = 360;
    var m = { l: 56, r: 24, t: 22, b: 64 };
    var svg = root.OptLab.chart.svgIn(document.getElementById('viz'), W, H,
      '区间消去过程图：当前区间 [' + U.fmt(st.a, 5) + ', ' + U.fmt(st.b, 5) + ']，长度 ' + U.fmt(st.len, 6));
    if (!svg) return;

    var f = state.f;
    var xd = state.dom;
    var yr = root.OptLab.expr.autoRange(f, xd[0], xd[1], 240);
    var xs = d3.scaleLinear().domain(xd).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain(yr).range([H - m.b, m.t]);

    var defs = svg.append('defs');
    var gid = 'band' + Math.random().toString(36).slice(2, 7);
    var grad = defs.append('linearGradient').attr('id', gid).attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 1);
    grad.append('stop').attr('offset', '0%').attr('stop-color', '#c2410c').attr('stop-opacity', 0.14);
    grad.append('stop').attr('offset', '100%').attr('stop-color', '#c2410c').attr('stop-opacity', 0.01);

    // 网格
    var yt = ys.ticks(5), xt = xs.ticks(8);
    svg.append('g').selectAll('line').data(yt).join('line')
      .attr('x1', m.l).attr('x2', W - m.r)
      .attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); })
      .attr('stroke', C.grid);
    svg.append('g').selectAll('line').data(xt).join('line')
      .attr('y1', m.t).attr('y2', H - m.b)
      .attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); })
      .attr('stroke', C.grid);

    // 已舍弃区域（原始区间中不在当前 [a,b] 内的部分）
    svg.append('rect').attr('x', xs(state.a)).attr('y', m.t)
      .attr('width', Math.max(0, xs(st.a) - xs(state.a))).attr('height', H - m.b - m.t)
      .attr('fill', '#efebe3');
    svg.append('rect').attr('x', xs(st.b)).attr('y', m.t)
      .attr('width', Math.max(0, xs(state.b) - xs(st.b))).attr('height', H - m.b - m.t)
      .attr('fill', '#efebe3');

    // 当前区间带
    svg.append('rect').attr('x', xs(st.a)).attr('y', m.t)
      .attr('width', Math.max(1, xs(st.b) - xs(st.a))).attr('height', H - m.b - m.t)
      .attr('fill', 'url(#' + gid + ')');

    // 曲线
    var pts = [];
    for (var i = 0; i <= 260; i++) {
      var xx = xd[0] + (xd[1] - xd[0]) * i / 260;
      var yy = f(xx);
      if (isFinite(yy)) pts.push([xx, yy]);
    }
    svg.append('path').datum(pts)
      .attr('d', d3.line().x(function (d) { return xs(d[0]); }).y(function (d) { return ys(d[1]); }).curve(d3.curveMonotoneX))
      .attr('fill', 'none').attr('stroke', C.curve).attr('stroke-width', 2.3);

    // 坐标轴
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('line').attr('x1', m.l).attr('x2', m.l).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('g').selectAll('text').data(yt).join('text')
      .attr('x', m.l - 8).attr('y', function (d) { return ys(d); })
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle')
      .attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(xt).join('text')
      .attr('x', function (d) { return xs(d); }).attr('y', H - m.b + 17)
      .attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return d3.format('~g')(d); });
    svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 8)
      .attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', C.muted).text('x');

    // 区间端点
    function boundary(xv, label, color, dash) {
      svg.append('line').attr('x1', xs(xv)).attr('x2', xs(xv))
        .attr('y1', m.t).attr('y2', H - m.b)
        .attr('stroke', color).attr('stroke-width', 1.4).attr('stroke-dasharray', dash || null);
      svg.append('text').attr('x', xs(xv)).attr('y', m.t - 7)
        .attr('text-anchor', Math.abs(xs(st.b) - xs(st.a)) < 18 ? (label === 'a' ? 'end' : 'start') : 'middle')
        .attr('dx', Math.abs(xs(st.b) - xs(st.a)) < 18 ? (label === 'a' ? -3 : 3) : 0)
        .attr('font-size', 11).attr('font-weight', 600).attr('fill', color).text(label);
    }

    boundary(st.a, 'a', '#c2410c');
    boundary(st.b, 'b', '#c2410c');

    // 试探点
    var trials = [];
    if (st.a1 !== null && st.a1 !== undefined) {
      if (state.method !== 'bisection') {
        trials = [
          { x: st.a1, label: 'a₁', v: st.f1 },
          { x: st.b1, label: 'b₁', v: st.f2 }
        ];
      } else {
        trials = [{ x: st.a1, label: '中点', v: st.f1 }];
      }
    }
    // 两个试探点靠得太近时（ε 很小的末几步）标签上下错位，避免叠成一个字
    var stack = trials.length === 2 && Math.abs(xs(trials[1].x) - xs(trials[0].x)) < 16;
    trials.forEach(function (t, i) {
      if (!isFinite(t.x)) return;
      svg.append('line').attr('x1', xs(t.x)).attr('x2', xs(t.x))
        .attr('y1', ys(t.v)).attr('y2', H - m.b)
        .attr('stroke', C.gold).attr('stroke-width', 1.2).attr('stroke-dasharray', '3 3');
      svg.append('circle').attr('cx', xs(t.x)).attr('cy', ys(t.v)).attr('r', 5)
        .attr('fill', '#fff').attr('stroke', C.gold).attr('stroke-width', 2.2);
      var dy = stack ? (i === 0 ? -26 : -12) : -12;
      if (ys(t.v) < m.t + 34) dy = stack && i === 1 ? 32 : 18;
      svg.append('text').attr('x', xs(t.x)).attr('y', ys(t.v) + dy)
        .attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', C.gold).attr('font-weight', 600)
        .text(t.label + (stack ? ' ' + U.fmt(t.x, 6) : ''));
    });

    // 底部区间标尺
    var trackY = H - 30;
    svg.append('line').attr('x1', xs(state.a)).attr('x2', xs(state.b)).attr('y1', trackY).attr('y2', trackY)
      .attr('stroke', '#ddd6c8').attr('stroke-width', 7).attr('stroke-linecap', 'round');
    svg.append('line').attr('x1', xs(st.a)).attr('x2', xs(st.b)).attr('y1', trackY).attr('y2', trackY)
      .attr('stroke', '#c2410c').attr('stroke-width', 7).attr('stroke-linecap', 'round');
    svg.append('text').attr('x', xs(state.a) - 4).attr('y', trackY + 4).attr('text-anchor', 'end')
      .attr('font-size', 10).attr('fill', '#918a7e').text('区间');
    svg.append('text').attr('x', (xs(st.a) + xs(st.b)) / 2).attr('y', trackY - 9)
      .attr('text-anchor', 'middle').attr('font-size', 10)
      .attr('fill', '#c2410c').attr('font-family', 'ui-monospace, monospace')
      .text('L = ' + U.fmt(st.len, 6));

    var cap = document.getElementById('stepCaption');
    if (cap) cap.textContent = 'k = ' + st.k + ' · ' + (st.k === 0 ? '初始状态' : st.decision);

    // 悬停：竖线 + x / f(x)
    var cross = svg.append('line').attr('y1', m.t).attr('y2', H - m.b)
      .attr('stroke', 'rgba(28,27,25,0.3)').attr('stroke-dasharray', '3 3').style('display', 'none');
    var dot = svg.append('circle').attr('r', 4).attr('fill', C.curve).attr('stroke', '#fff').attr('stroke-width', 1.5).style('display', 'none');
    var tag = svg.append('g').style('display', 'none');
    var tagBg = tag.append('rect').attr('rx', 4).attr('fill', '#fff').attr('stroke', C.axis);
    var tagText = tag.append('text').attr('font-size', 11).attr('font-family', 'ui-monospace, monospace').attr('fill', C.ink);
    svg.on('mousemove', function (ev) {
      var pt = d3.pointer(ev, svg.node());
      if (pt[0] < m.l || pt[0] > W - m.r || pt[1] < m.t || pt[1] > H - m.b) { hide(); return; }
      var xv = xs.invert(pt[0]), yv = f(xv);
      if (!isFinite(yv)) { hide(); return; }
      var px = xs(xv), py = ys(yv);
      cross.attr('x1', px).attr('x2', px).style('display', null);
      dot.attr('cx', px).attr('cy', py).style('display', null);
      var label = 'x = ' + U.fmt(xv, 4) + '   f(x) = ' + U.fmt(yv, 4);
      tagText.text(label);
      var tw = label.length * 6.6;
      var tx = px + 10; if (tx + tw > W - m.r) tx = px - tw - 10;
      tag.style('display', null).attr('transform', 'translate(' + tx + ',' + Math.max(m.t + 2, py - 30) + ')');
      tagBg.attr('width', tw).attr('height', 18).attr('y', -2);
      tagText.attr('x', 5).attr('y', 11);
    }).on('mouseleave', hide);
    function hide() { cross.style('display', 'none'); dot.style('display', 'none'); tag.style('display', 'none'); }
  }

  /* ---------------- 迭代表 ---------------- */
  function renderTable() {
    var box = document.getElementById('tableWrap');
    if (!box) return;
    var rows = state.result.steps.map(function (s, i) {
      var d = s.decision || '';
      var short = s.final ? (state.result.status === 'converged' ? '收敛，终止' : s.decision)
        : d.indexOf('舍弃左段') >= 0 ? '舍弃左段'
        : d.indexOf('舍弃右段') >= 0 ? '舍弃右段'
        : d.indexOf('同时舍弃') >= 0 ? '两端舍弃'
        : d.indexOf('舍弃右半') >= 0 ? '舍弃右半'
        : d.indexOf('舍弃左半') >= 0 ? '舍弃左半'
        : d.indexOf('驻点') >= 0 ? '已到驻点'
        : d;
      return '<tr class="' + (i === state.step ? 'current' : '') + '" data-row="' + i + '">' +
        '<td>' + s.k + '</td>' +
        '<td>' + U.fmt(s.a, 5) + '</td>' +
        '<td>' + U.fmt(s.b, 5) + '</td>' +
        '<td>' + U.fmt(s.len, 6) + '</td>' +
        '<td>' + U.fmt(s.a1, 5) + '</td>' +
        '<td>' + U.fmt(s.b1, 5) + '</td>' +
        '<td>' + U.fmt(s.f1, 5) + '</td>' +
        '<td>' + U.fmt(s.f2, 5) + '</td>' +
        '<td class="lft">' + U.esc(short) + '</td>' +
        '</tr>';
    }).join('');

    box.innerHTML = '<table class="data-table"><thead><tr>' +
      '<th>k</th><th>a</th><th>b</th><th>L</th><th>a₁</th><th>b₁</th><th>f(a₁)</th><th>f(b₁)</th><th style="text-align:left">操作</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>';

    box.querySelectorAll('tr[data-row]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        stopPlay(); state.step = Number(tr.dataset.row); renderAll();
      });
    });
  }

  function exportTableCsv() {
    if (!state.result) return;
    var head = ['k', 'a', 'b', 'L', 'a1', 'b1', 'f(a1)', 'f(b1)', '操作'];
    var lines = [head.join(',')].concat(state.result.steps.map(function (s) {
      return [s.k, s.a, s.b, s.len, s.a1, s.b1, s.f1, s.f2, '"' + String(s.decision || '').replace(/"/g, '""') + '"'].join(',');
    }));
    U.download('range-' + state.method + '-steps.csv', '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    ui.toast('迭代表已导出', 'ok');
  }

  /* ---------------- 收敛曲线 ---------------- */
  function renderConv() {
    var pts = state.result.steps.map(function (s) { return [s.k, Math.max(s.len, 1e-12)]; });
    root.OptLab.chart.line(document.getElementById('conv'), {
      series: [{ name: '区间长度', color: C.accent, points: pts, dots: pts.length <= 30 }],
      xLabel: '迭代 k', yLabel: 'L', height: 190, width: 520, logY: true, legend: false,
      ariaLabel: '区间长度随迭代次数下降的曲线'
    });
  }

  /* ---------------- 三法对比（表 + 图） ---------------- */
  function renderCompare() {
    var f = state.f;
    var df = function (x) { return root.OptLab.expr.deriv(f, x); };
    var runs = [];
    var rows = ['golden', 'fibonacci', 'bisection'].map(function (m) {
      var r;
      try {
        r = A.rangeSearch({ method: m, f: f, df: df, a: state.a, b: state.b, eps: state.eps, maxIter: 200 });
      } catch (e) { return ''; }
      runs.push({ m: m, r: r });
      var cls = m === state.method ? ' style="background:rgba(194,65,12,0.05)"' : '';
      return '<tr' + cls + '><td class="lft">' + METHOD_NAME[m] + (m === state.method ? ' <span class="pill">当前</span>' : '') + '</td>' +
        '<td>' + r.iterations + '</td><td>' + U.fmtSci(r.length) + '</td><td>' + U.fmt(r.x, 6) + '</td></tr>';
    }).join('');
    document.getElementById('cmp').innerHTML = '<table class="data-table"><thead><tr>' +
      '<th style="text-align:left">方法</th><th>迭代</th><th>末区间长</th><th>x*</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tiny muted" style="margin-top:8px">常规单步保留比例：黄金分割约 0.618，斐波那契随剩余步数变化，二分为 0.5。</div>';
    // 并排图：三条区间长度曲线画在同一对数坐标系
    root.OptLab.chart.line(document.getElementById('cmpChart'), {
      series: runs.map(function (x) {
        return { name: METHOD_NAME[x.m], color: METHOD_COLOR[x.m], points: x.r.steps.map(function (s) { return [s.k, Math.max(s.len, 1e-12)]; }), width: 2, dash: x.m === state.method ? null : '5 3' };
      }),
      xLabel: '迭代 k', yLabel: '区间长度 L', height: 210, width: 520, logY: true,
      ariaLabel: '三种方法的区间长度对比曲线，虚线为非当前方法'
    });
  }

  /* ---------------- 解释 ---------------- */
  function renderExplain() {
    var st = currentStep();
    var box = document.getElementById('explain');
    if (!st || !box) return;
    var formula = {
      golden: 'a₁ = a + 0.382(b−a)，b₁ = b − 0.382(b−a)',
      fibonacci: 'a₁ = a + (F<sub>k−2</sub>/F<sub>k</sub>)(b−a)，b₁ = b − (F<sub>k−2</sub>/F<sub>k</sub>)(b−a)',
      bisection: 'm = (a+b)/2，由 f′(m) 的符号决定保留哪一半'
    }[state.method];

    var atEnd = state.step >= state.result.steps.length - 1;
    var status = !atEnd ? '<span class="badge grey">迭代中 · 第 ' + st.k + ' 步</span>'
      : state.result.status === 'converged' ? '<span class="badge ok">已收敛</span>'
      : state.result.status === 'max_iter' ? '<span class="badge warn">达到最大迭代</span>'
      : '<span class="badge warn">未达精度</span>';

    var cap = document.getElementById('explainCap');
    if (cap) cap.textContent = 'k = ' + st.k;
    box.innerHTML =
      '<div class="flex-between wrap gap-10"><div class="formula" style="flex:1;min-width:240px">' + formula + '</div>' + status + '</div>' +
      '<p class="mt-1" style="font-size:13px;margin-bottom:6px">' + (st.final
        ? U.esc(st.decision) + '。当前区间长度为 ' + U.fmtSci(st.len) + '，中点为 ' + U.fmt(state.result.x, 8) + '。'
        : U.esc(st.decision) + '。' + (state.method === 'bisection'
          ? '二分法根据中点导数的符号判断保留区间。'
          : '下一步保留原区间的 <b>' + U.fmt(state.result.steps[state.step + 1].len / st.len * 100, 2) + '%</b>。')) + '</p>' +
      '<div class="kpi-grid">' +
      '<div class="kpi"><div class="kpi-label">当前 a</div><div class="kpi-value small">' + U.fmt(st.a, 6) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">当前 b</div><div class="kpi-value small">' + U.fmt(st.b, 6) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">长度 L</div><div class="kpi-value small">' + U.fmt(st.len, 6) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">收缩率 L/L₀</div><div class="kpi-value small">' + U.fmt(st.len / (state.b - state.a), 5) + '</div></div>' +
      '</div>';
  }

  function updateKPI() {
    var r = state.result;
    if (!r) return;
    document.getElementById('btnEnd').textContent = r.status === 'converged' ? '跳到收敛' : '跳到末步';
    document.getElementById('kpiX').textContent = U.fmt(r.x, 6);
    document.getElementById('kpiF').textContent = U.fmt(r.fx, 5);
    document.getElementById('kpiK').textContent = r.iterations;
    document.getElementById('kpiL').textContent = U.fmtSci(r.length);
  }

  /* ---------------- 保存 / 笔记 ---------------- */
  function summaryText() {
    var r = state.result;
    return [
      '方法：' + METHOD_NAME[state.method],
      '目标函数：f(x) = ' + state.fExpr,
      '初始区间：[' + state.a + ', ' + state.b + ']，精度 ε = ' + state.eps,
      '迭代次数：' + r.iterations + '，最终区间：[' + U.fmt(r.interval[0], 6) + ', ' + U.fmt(r.interval[1], 6) + ']',
      '终止原因：' + r.steps[r.steps.length - 1].decision,
      '区间中点：x* = ' + U.fmt(r.x, 8) + '，f(x*) = ' + U.fmt(r.fx, 8),
      '区间收缩率：' + U.fmtSci(r.length / (state.b - state.a))
    ].join('\n');
  }

  function saveRecord() {
    if (state.dirty) return null;
    if (!state.result) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var r = state.result;
    var rec = root.OptLab.store.addRecord({
      title: METHOD_NAME[state.method] + ' · ' + state.fExpr,
      lab: 'range', labName: '一维搜索 · 区间消去法', method: METHOD_NAME[state.method],
      params: { f: state.fExpr, a: state.a, b: state.b, eps: state.eps },
      metrics: { status: r.status, xStar: r.x, fStar: r.fx, iterations: r.iterations, finalLength: r.length, ratio: r.length / (state.b - state.a) },
      summary: summaryText(),
      series: { k: r.steps.map(function (s) { return s.k; }), len: r.steps.map(function (s) { return s.len; }) }
    });
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function bind() {
    document.querySelector('.ctrl-panel').addEventListener('input', function (e) {
      if (!e.target.matches('input:not([type=range])')) return;
      stopPlay();
      state.dirty = true;
      ui.setStale(true);
      e.target.classList.remove('input-invalid');
      document.getElementById('errBox').textContent = '';
    });
    var seg = document.querySelector('[data-seg="method"]');
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      state.method = b.getAttribute('data-value');
      seg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      updateMethodNote();
      apply();
    });

    document.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.getElementById('fExpr').value = b.getAttribute('data-preset');
        apply();
      });
    });
    document.querySelectorAll('[data-eps]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.getElementById('epsVal').value = b.getAttribute('data-eps');
        apply();
      });
    });

    document.getElementById('btnApply').addEventListener('click', function () { apply(); });
    document.querySelector('.ctrl-panel').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches('input:not([type=range])')) apply();
    });

    document.getElementById('btnStep').addEventListener('click', function () {
      stopPlay();
      if (state.step < state.result.steps.length - 1) { state.step++; renderAll(); }
    });
    document.getElementById('btnNext').addEventListener('click', function () {
      stopPlay();
      if (state.step < state.result.steps.length - 1) { state.step++; renderAll(); }
    });
    document.getElementById('btnPrev').addEventListener('click', function () {
      stopPlay();
      if (state.step > 0) { state.step--; renderAll(); }
    });
    document.getElementById('btnEnd').addEventListener('click', function () {
      stopPlay();
      state.step = state.result.steps.length - 1;
      renderAll();
    });
    var speedCtl = ui.bindSpeed(document.querySelector('.ctrl-panel'), function (v) {
      state.speed = v;
      if (state.playing) { clearInterval(state.timer); state.timer = setInterval(tick, v); }
    });
    state.speed = speedCtl.value();
    function tick() {
      if (state.step >= state.result.steps.length - 1) { stopPlay(); return; }
      state.step++;
      renderAll();
    }
    document.getElementById('btnPlay').addEventListener('click', function () {
      if (state.playing) { stopPlay(); return; }
      if (!state.result) return;
      if (state.step >= state.result.steps.length - 1) { state.step = 0; renderAll(); }
      state.playing = true;
      this.innerHTML = '<svg><use href="#i-pause"/></svg>暂停';
      state.speed = speedCtl.value();
      state.timer = setInterval(tick, state.speed);
    });

    document.getElementById('btnCsv').addEventListener('click', exportTableCsv);
    document.getElementById('btnSave').addEventListener('click', saveRecord);
    document.getElementById('btnNote').addEventListener('click', function () {
      var rec = saveRecord();
      if (rec) root.OptLab.app.openNoteDraft(rec);
    });
    document.getElementById('btnResetAll').addEventListener('click', function () {
      stopPlay();
      state.method = 'golden'; state.fExpr = '(x-2)^2 + 1'; state.a = 0; state.b = 5; state.eps = 0.0001;
      document.getElementById('fExpr').value = state.fExpr;
      document.getElementById('aVal').value = 0;
      document.getElementById('bVal').value = 5;
      document.getElementById('epsVal').value = 0.0001;
      document.querySelector('[data-seg="method"]').querySelectorAll('button').forEach(function (x, i) {
        x.classList.toggle('active', i === 0);
      });
      updateMethodNote(); apply();
      ui.toast('已恢复默认参数');
    });
  }

  function updateMethodNote() {
    var note = document.getElementById('methodNote');
    if (!note) return;
    note.textContent = {
      golden: '在区间的 38.2% 和 61.8% 处比较函数值，通常保留区间的 61.8%。',
      fibonacci: '比例随 Fibonacci 数变化，给定步数下区间最短。',
      bisection: '对 f′ 求零点，每次减半，需要函数可导。'
    }[state.method];
  }

  function paramsSummary() {
    if (state.dirty) return { '状态': '参数尚未应用，请先重新求解' };
    return { '目标函数': state.fExpr, '区间长 L₀': +(state.b - state.a).toFixed(6), 'ε': state.eps, '方法': METHOD_NAME[state.method] };
  }

  function render(el) {
    stopPlay();
    el.innerHTML = shell();
    document.querySelectorAll('[data-seg="method"] button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.value === state.method);
    });
    bind();
    updateMethodNote();
    apply();
    root.OptLab.assistant.setContext('range', '一维搜索 · 区间消去法', paramsSummary);
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.range = { render: render, destroy: stopPlay };
})(typeof window !== 'undefined' ? window : globalThis);
