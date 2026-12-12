/* ============================================================
 * 视图：一维搜索应用实践 · 定价与利润最大化
 * 路由：#/lab/pricing
 *
 * 问题：由历史销量拟合线性需求 q(p) = a + b·p，单位成本 c，
 *       利润 π(p) = (p − c)·q(p)，在价格区间内求最大利润对应的价格。
 * 做法：黄金分割法直接搜索 −π(p) 的极小点；与解析解 p* = −(a − b·c)/(2b) 并列校验。
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var DEFAULTS = { prices: [10, 12, 14, 16, 18, 20], demand: [120, 104, 90, 76, 60, 45], cost: 6, pmin: 5, pmax: 30, eps: 0.01 };

  var state = { fit: null, result: null, step: 0, playing: false, timer: null, speed: 700 };

  function shell() {
    var rows = DEFAULTS.prices.map(function (p, i) {
      return '<tr><td><input class="input mono cell" data-price="' + i + '" type="number" step="0.5" value="' + p + '" aria-label="价格 ' + (i + 1) + '"></td>' +
        '<td><input class="input mono cell" data-demand="' + i + '" type="number" step="1" min="0" value="' + DEFAULTS.demand[i] + '" aria-label="销量 ' + (i + 1) + '"></td>' +
        '<td class="fit-q" data-fitq="' + i + '">—</td></tr>';
    }).join('');
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 一维搜索 / 应用实践</div>' +
      '<div class="lab-head"><div><h1>定价与利润最大化 <span class="badge brand">应用实践</span></h1>' +
      '<p class="lab-desc">先由销量数据拟合线性需求 q(p) = a + b·p，再在价格区间内搜索利润 π(p) = (p − c)·q(p) 的最大点。把一维搜索用在真实问题上。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/range/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +
      '<div class="lab-body"><aside class="panel ctrl-panel">' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>实验设置</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnResetAll">重置</button></div>' +
      '<div class="ctrl-section"><div class="ctrl-section-title">历史数据（价格 / 销量）</div>' +
      '<div class="table-wrap" style="max-height:none"><table class="data-table"><thead><tr><th style="text-align:left">价格 p</th><th style="text-align:left">销量 q</th><th>拟合 q̂</th></tr></thead><tbody id="dataRows">' + rows + '</tbody></table></div></div>' +
      '<div class="ctrl-section"><div class="ctrl-section-title">参数</div>' +
      ui.field('单位成本 c', '<input class="input mono" id="costVal" type="number" step="0.5" min="0" value="' + DEFAULTS.cost + '">', '元/件') +
      '<div class="input-row">' +
      ui.field('价格下限', '<input class="input mono" id="pminVal" type="number" step="1" value="' + DEFAULTS.pmin + '">') +
      ui.field('价格上限', '<input class="input mono" id="pmaxVal" type="number" step="1" value="' + DEFAULTS.pmax + '">') +
      '</div>' +
      ui.field('精度 ε', '<input class="input mono" id="epsVal" type="number" step="0.001" value="' + DEFAULTS.eps + '">', '价格精度（元）') +
      '<button class="btn btn-dark btn-block mt-1" id="btnApply">拟合需求并求最优价</button>' +
      '<div class="tiny" id="errBox" style="color:var(--danger);margin-top:6px" role="alert"></div>' +
      '</div>' +
      '<div class="ctrl-section"><div class="ctrl-section-title">搜索过程</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev" title="上一步">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext" title="下一步">›</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm mt-1" id="btnEnd">跳到收敛</button>' +
      '<div class="flex-between mt-1"><span class="tiny muted">进度</span><span class="tiny mono" id="progress">第 0 步 / 共 0 步</span></div>' +
      ui.speedSlider(700) +
      '</div>' +
      '<div class="ctrl-section"><div class="ctrl-section-title">结果</div>' +
      '<div class="kpi-grid" style="grid-template-columns:1fr 1fr">' +
      '<div class="kpi"><div class="kpi-label">最优价 p*（搜索）</div><div class="kpi-value brand" id="kpiP">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">解析解 p*</div><div class="kpi-value" id="kpiPA">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">最大利润 π*</div><div class="kpi-value" id="kpiProfit">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">迭代次数</div><div class="kpi-value" id="kpiK">—</div></div>' +
      '</div></div>' +
      '</aside>' +

      '<section class="lab-main" id="labMain">' +
      '<div class="stale-bar hidden" id="staleBar"><b>参数未应用：</b>下方仍是上一次有效求解的结果，请重新拟合并求解。</div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>需求拟合</div><span class="panel-sub" id="fitCap">—</span></div>' +
      '<div id="fitChart" class="chart-box"></div>' +
      '<div class="viz-legend"><span><i style="background:#2b5fd9"></i>历史销量</span><span><i style="background:#0f6b63"></i>拟合需求 q(p) = a + b·p</span></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>利润曲线与搜索过程</div><span class="panel-sub" id="stepCaption">初始状态</span></div>' +
      '<div id="profitChart" class="chart-box"></div>' +
      '<div class="viz-legend"><span><i style="background:#b7791f"></i>利润 π(p)</span><span><i style="background:rgba(194,65,12,0.9)"></i>当前搜索区间</span><span class="tiny muted" style="margin-left:auto">悬停查看 p 与 π(p)</span></div></div>' +
      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>迭代明细</div></div><div class="table-wrap" id="tableWrap"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>结果解读</div></div><div id="explain" class="small" style="line-height:1.85">—</div></div>' +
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

  function readData() {
    var ps = [], qs = [];
    var bad = false;
    document.querySelectorAll('[data-price]').forEach(function (inp) {
      var v = parseFloat(inp.value);
      inp.classList.toggle('input-invalid', !isFinite(v));
      if (!isFinite(v)) bad = true; else ps.push(v);
    });
    document.querySelectorAll('[data-demand]').forEach(function (inp) {
      var v = parseFloat(inp.value);
      inp.classList.toggle('input-invalid', !isFinite(v) || v < 0);
      if (!isFinite(v) || v < 0) bad = true; else qs.push(v);
    });
    if (bad) return null;
    // 价格需互不相同，否则拟合退化
    var repeated = ps.findIndex(function (v, i) { return ps.indexOf(v) !== i; });
    if (repeated >= 0) {
      var first = ps.indexOf(ps[repeated]);
      document.querySelectorAll('[data-price]').forEach(function (inp, i) {
        inp.classList.toggle('input-invalid', ps[i] === ps[repeated]);
      });
      return { error: '第 ' + (first + 1) + '、' + (repeated + 1) + ' 行价格重复，请填写不同价格' };
    }
    return { prices: ps, demand: qs };
  }

  function profitFn(fit, cost) {
    return function (p) { return (p - cost) * (fit.a + fit.b * p); };
  }

  function apply() {
    stopPlay();
    var d = readData();
    if (!d) { setError('价格与销量需为数字，销量不能为负'); return; }
    if (d.error) { setError(d.error); return; }
    var cost = parseFloat(document.getElementById('costVal').value);
    var pmin = parseFloat(document.getElementById('pminVal').value);
    var pmax = parseFloat(document.getElementById('pmaxVal').value);
    var eps = parseFloat(document.getElementById('epsVal').value);
    if (!isFinite(cost) || cost < 0) { setError('单位成本需为非负数'); return; }
    if (!isFinite(pmin) || !isFinite(pmax) || pmax <= pmin) { setError('价格区间需满足 下限 < 上限'); return; }
    if (!isFinite(eps) || eps <= 0) { setError('精度 ε 必须为正数'); return; }
    var fit;
    try { fit = A.linearFit(d.prices, d.demand); } catch (e) { setError('拟合失败：' + e.message); return; }
    if (fit.b >= -1e-12) { setError('拟合需求未随价格明显下降，无法按开口向下的利润曲线求解，请检查销量数据'); return; }

    var pi = profitFn(fit, cost);
    var analytic = -(fit.a - fit.b * cost) / (2 * fit.b);
    var res;
    try {
      res = A.rangeSearch({ method: 'golden', f: function (p) { return -pi(p); },
        a: pmin, b: pmax, eps: eps, maxIter: 200 });
    } catch (e) { setError(e.message); return; }
    if (res.status !== 'converged') { setError(res.steps[res.steps.length - 1].decision + '，请调整精度或价格区间'); return; }
    state.fit = Object.assign({ prices: d.prices, demand: d.demand, cost: cost, pmin: pmin, pmax: pmax, eps: eps, analytic: analytic }, fit);
    state.result = res;
    state.step = 0;
    setError('');
    renderFit(); renderTable(); renderExplain();
    renderAll();
  }

  function renderAll() {
    if (!state.result) return;
    renderProfit();
    var box = document.getElementById('tableWrap');
    box.querySelector('tr.current').classList.remove('current');
    box.querySelector('[data-row="' + state.step + '"]').classList.add('current');
    ui.followRow(box);
    var last = state.result.steps.length - 1;
    document.getElementById('progress').textContent = '第 ' + state.step + ' 步 / 共 ' + last + ' 步';
    document.getElementById('btnPrev').disabled = state.step <= 0;
    document.getElementById('btnNext').disabled = state.step >= last;
    document.getElementById('btnStep').disabled = state.step >= last;
    document.getElementById('kpiP').textContent = U.fmt(state.result.x, 4);
    document.getElementById('kpiPA').textContent = U.fmt(state.fit.analytic, 4);
    document.getElementById('kpiProfit').textContent = U.fmt(profitFn(state.fit, state.fit.cost)(state.result.x), 4);
    document.getElementById('kpiK').textContent = state.result.iterations;
  }

  function renderFit() {
    var F = state.fit;
    var W = 840, H = 320, m = { l: 56, r: 24, t: 22, b: 48 };
    var svg = root.OptLab.chart.svgIn(document.getElementById('fitChart'), W, H, '需求拟合图：历史销量散点与拟合直线');
    if (!svg) return;
    var lo = F.pmin - (F.pmax - F.pmin) * 0.05, hi = F.pmax + (F.pmax - F.pmin) * 0.05;
    lo = Math.min(lo, Math.min.apply(null, F.prices));
    hi = Math.max(hi, Math.max.apply(null, F.prices));
    var allY = F.demand.slice();
    for (var i = 0; i <= 20; i++) allY.push(F.a + F.b * (lo + (hi - lo) * i / 20));
    var ymin = Math.min.apply(null, allY), ymax = Math.max.apply(null, allY);
    var pad = (ymax - ymin) * 0.12 || 1;
    var xs = d3.scaleLinear().domain([lo, hi]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain([ymin - pad, ymax + pad]).nice().range([H - m.b, m.t]);
    var xt = xs.ticks(8), yt = ys.ticks(5);
    svg.append('g').selectAll('line').data(yt).join('line').attr('x1', m.l).attr('x2', W - m.r)
      .attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); }).attr('stroke', C.grid);
    svg.append('g').selectAll('line').data(xt).join('line').attr('y1', m.t).attr('y2', H - m.b)
      .attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); }).attr('stroke', C.grid);
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('line').attr('x1', m.l).attr('x2', m.l).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('g').selectAll('text').data(yt).join('text').attr('x', m.l - 8).attr('y', function (d) { return ys(d); })
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle').attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', function (d) { return xs(d); }).attr('y', H - m.b + 17)
      .attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 8).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', C.muted).text('价格 p');
    svg.append('text').attr('transform', 'rotate(-90)').attr('x', -(m.t + H - m.b) / 2).attr('y', 14).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', C.muted).text('销量 q');
    svg.append('line').attr('x1', xs(lo)).attr('y1', ys(F.a + F.b * lo)).attr('x2', xs(hi)).attr('y2', ys(F.a + F.b * hi))
      .attr('stroke', C.curve).attr('stroke-width', 2.2);
    svg.append('g').selectAll('circle').data(F.prices.map(function (p, i) { return [p, F.demand[i]]; })).join('circle')
      .attr('cx', function (d) { return xs(d[0]); }).attr('cy', function (d) { return ys(d[1]); }).attr('r', 5).attr('fill', '#2b5fd9').attr('opacity', 0.85);
    F.prices.forEach(function (p, i) {
      var el = document.querySelector('[data-fitq="' + i + '"]');
      if (el) el.textContent = U.fmt(F.a + F.b * p, 1);
    });
    document.getElementById('fitCap').textContent = 'q = ' + U.fmt(F.a, 3) + ' ' + (F.b < 0 ? '− ' : '+ ') + U.fmt(Math.abs(F.b), 3) + '·p　R² = ' + U.fmt(F.r2, 4) + '　RMSE = ' + U.fmt(F.rmse, 3);
  }

  function renderProfit() {
    var F = state.fit, st = state.result.steps[state.step];
    var pi = profitFn(F, F.cost);
    var W = 840, H = 360, m = { l: 56, r: 24, t: 22, b: 48 };
    var svg = root.OptLab.chart.svgIn(document.getElementById('profitChart'), W, H,
      '利润曲线：当前搜索区间 [' + U.fmt(st.a, 3) + ', ' + U.fmt(st.b, 3) + ']，最优价约 ' + U.fmt(state.result.x, 4));
    if (!svg) return;
    var lo = F.pmin - (F.pmax - F.pmin) * 0.05, hi = F.pmax + (F.pmax - F.pmin) * 0.05;
    var ysArr = [];
    for (var i = 0; i <= 240; i++) { var p = lo + (hi - lo) * i / 240; var v = pi(p); if (isFinite(v)) ysArr.push(v); }
    var ymin = Math.min.apply(null, ysArr), ymax = Math.max.apply(null, ysArr);
    var padY = (ymax - ymin) * 0.12 || 1;
    var xs = d3.scaleLinear().domain([lo, hi]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain([ymin - padY, ymax + padY]).nice().range([H - m.b, m.t]);
    var xt = xs.ticks(8), yt = ys.ticks(5);
    svg.append('g').selectAll('line').data(yt).join('line').attr('x1', m.l).attr('x2', W - m.r)
      .attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); }).attr('stroke', C.grid);
    svg.append('g').selectAll('line').data(xt).join('line').attr('y1', m.t).attr('y2', H - m.b)
      .attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); }).attr('stroke', C.grid);
    // 当前搜索区间带
    svg.append('rect').attr('x', xs(F.pmin)).attr('y', m.t).attr('width', Math.max(0, xs(st.a) - xs(F.pmin))).attr('height', H - m.b - m.t).attr('fill', '#efebe3');
    svg.append('rect').attr('x', xs(st.b)).attr('y', m.t).attr('width', Math.max(0, xs(F.pmax) - xs(st.b))).attr('height', H - m.b - m.t).attr('fill', '#efebe3');
    svg.append('rect').attr('x', xs(st.a)).attr('y', m.t).attr('width', Math.max(1, xs(st.b) - xs(st.a))).attr('height', H - m.b - m.t).attr('fill', 'rgba(194,65,12,0.08)');
    // 曲线
    var pts = [];
    for (i = 0; i <= 240; i++) { p = lo + (hi - lo) * i / 240; v = pi(p); if (isFinite(v)) pts.push([p, v]); }
    svg.append('path').datum(pts).attr('d', d3.line().x(function (d) { return xs(d[0]); }).y(function (d) { return ys(d[1]); }))
      .attr('fill', 'none').attr('stroke', C.gold).attr('stroke-width', 2.4);
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('line').attr('x1', m.l).attr('x2', m.l).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('g').selectAll('text').data(yt).join('text').attr('x', m.l - 8).attr('y', function (d) { return ys(d); })
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle').attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', function (d) { return xs(d); }).attr('y', H - m.b + 17)
      .attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 8).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', C.muted).text('价格 p');
    // 边界与试探点
    var closeEnds = Math.abs(xs(st.b) - xs(st.a)) < 18;
    [['a', st.a], ['b', st.b]].forEach(function (b) {
      svg.append('line').attr('x1', xs(b[1])).attr('x2', xs(b[1])).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#c2410c').attr('stroke-width', 1.4);
      svg.append('text').attr('x', xs(b[1]) + (closeEnds ? (b[0] === 'a' ? -7 : 7) : 0)).attr('y', m.t - 7).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 600).attr('fill', '#c2410c').text(b[0]);
    });
    var trials = [];
    if (st.a1 !== null && st.a1 !== undefined) trials = [{ x: st.a1, label: 'a₁', v: -pi(st.a1) }, { x: st.b1, label: 'b₁', v: -pi(st.b1) }];
    var stack = trials.length === 2 && Math.abs(xs(trials[1].x) - xs(trials[0].x)) < 16;
    trials.forEach(function (t, i) {
      svg.append('circle').attr('cx', xs(t.x)).attr('cy', ys(pi(t.x))).attr('r', 5).attr('fill', '#fff').attr('stroke', C.gold).attr('stroke-width', 2.2);
      svg.append('text').attr('x', xs(t.x)).attr('y', ys(pi(t.x)) + (stack ? (i === 0 ? -26 : -12) : -12)).attr('text-anchor', 'middle')
        .attr('font-size', 10.5).attr('fill', C.gold).attr('font-weight', 600).text(t.label + (stack ? ' ' + U.fmt(t.x, 3) : ''));
    });
    // 最优点（解析解）
    if (F.analytic >= F.pmin && F.analytic <= F.pmax) {
      svg.append('line').attr('x1', xs(F.analytic)).attr('x2', xs(F.analytic)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#0f6b63').attr('stroke-dasharray', '2 4');
      svg.append('text').attr('x', xs(F.analytic)).attr('y', m.t + 12).attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', C.curve).text('解析解 p*');
    }
    // 悬停
    var cross = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'rgba(28,27,25,0.3)').attr('stroke-dasharray', '3 3').style('display', 'none');
    var tag = svg.append('g').style('display', 'none');
    tag.append('rect').attr('rx', 4).attr('fill', '#fff').attr('stroke', C.axis);
    var tt = tag.append('text').attr('font-size', 11).attr('font-family', 'ui-monospace, monospace').attr('fill', C.ink);
    svg.on('mousemove', function (ev) {
      var pt = d3.pointer(ev, svg.node());
      if (pt[0] < m.l || pt[0] > W - m.r) { cross.style('display', 'none'); tag.style('display', 'none'); return; }
      var p = xs.invert(pt[0]), v = pi(p);
      cross.attr('x1', xs(p)).attr('x2', xs(p)).style('display', null);
      var label = 'p = ' + U.fmt(p, 3) + '   π = ' + U.fmt(v, 2);
      tt.text(label);
      var tw = label.length * 6.6, tx = xs(p) + 10;
      if (tx + tw > W - m.r) tx = xs(p) - tw - 10;
      tag.style('display', null).attr('transform', 'translate(' + tx + ',' + Math.max(m.t + 2, ys(v) - 30) + ')');
      tag.select('rect').attr('width', tw).attr('height', 18).attr('y', -2);
      tt.attr('x', 5).attr('y', 11);
    }).on('mouseleave', function () { cross.style('display', 'none'); tag.style('display', 'none'); });
    document.getElementById('stepCaption').textContent = 'k = ' + st.k + ' · ' + (st.k === 0 ? '初始状态' : st.decision);
  }

  function renderTable() {
    var pi = profitFn(state.fit, state.fit.cost);
    var rows = state.result.steps.map(function (s, i) {
      return '<tr class="' + (i === state.step ? 'current' : '') + '" data-row="' + i + '"><td>' + s.k + '</td><td>' + U.fmt(s.a, 4) + '</td><td>' + U.fmt(s.b, 4) + '</td>' +
        '<td>' + U.fmt(s.len, 5) + '</td><td>' + U.fmt(pi((s.a + s.b) / 2), 3) + '</td></tr>';
    }).join('');
    var box = document.getElementById('tableWrap');
    box.innerHTML = '<table class="data-table"><thead><tr><th>k</th><th>a</th><th>b</th><th>L</th><th>π(中点)</th></tr></thead><tbody>' + rows + '</tbody></table>';
    box.querySelectorAll('tr[data-row]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        stopPlay(); state.step = Number(tr.dataset.row); renderAll();
      });
    });
  }

  function renderExplain() {
    var F = state.fit, R = state.result;
    var pi = profitFn(F, F.cost);
    var inRange = F.analytic >= F.pmin && F.analytic <= F.pmax;
    var diff = Math.abs(R.x - F.analytic);
    document.getElementById('explain').innerHTML =
      '<p>最小二乘拟合得到需求函数 <b>q(p) = ' + U.fmt(F.a, 3) + ' − ' + U.fmt(Math.abs(F.b), 3) + '·p</b>（R² = ' + U.fmt(F.r2, 4) + '）。' +
      '利润 π(p) = (p − ' + U.fmt(F.cost, 2) + ')·q(p) 是开口向下的抛物线。</p>' +
      '<p>黄金分割法在 [' + U.fmt(F.pmin, 1) + ', ' + U.fmt(F.pmax, 1) + '] 上搜索 ' + R.iterations + ' 步，得到 <b>p* ≈ ' + U.fmt(R.x, 4) + '</b>，最大利润 <b>π* ≈ ' + U.fmt(pi(R.x), 3) + '</b>。' +
      '抛物线顶点的解析解为 p* = −(a − b·c)/(2b) = <b>' + U.fmt(F.analytic, 4) + '</b>' + (inRange ? '，两者相差 ' + U.fmt(diff, 5) + ' 元。' + (diff <= F.eps ? '差值未超过 ε。' : '差值超过 ε，请核对数据。') : '，但解析解不在搜索区间内：此时最优点在区间边界，请核对价格上下限。') + '</p>' +
      '<p class="muted">解读：需求斜率 b = ' + U.fmt(F.b, 3) + ' 表示价格每涨 1 元销量减少 ' + U.fmt(Math.abs(F.b), 2) + ' 件；在需求曲线不变、最优点位于搜索区间内部时，单位成本每增加 1 元，最优价增加 0.5 元。试着比较成本为 6 元和 10 元的结果。</p>';
  }

  function saveRecord() {
    if (state.dirty) return null;
    if (!state.result || !state.fit) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var F = state.fit, R = state.result;
    var pi = profitFn(F, F.cost);
    var rec = root.OptLab.store.addRecord({
      title: '定价应用实践 · c=' + F.cost + '，q=' + U.fmt(F.a, 2) + '−' + U.fmt(Math.abs(F.b), 2) + 'p',
      lab: 'pricing', labName: '一维搜索 · 应用实践', method: '黄金分割法（利润最大化）',
      params: { prices: F.prices, demand: F.demand, unitCost: F.cost, priceRange: [F.pmin, F.pmax], eps: F.eps },
      metrics: { price: R.x, priceAnalytic: F.analytic, profit: pi(R.x), a: F.a, bFit: F.b, r2: F.r2, rmse: F.rmse, iterations: R.iterations },
      summary: [
        '数据：' + F.prices.length + ' 组价格-销量', '需求拟合：q = ' + U.fmt(F.a, 4) + ' − ' + U.fmt(Math.abs(F.b), 4) + '·p，R² = ' + U.fmt(F.r2, 4),
        '成本 c = ' + F.cost + '，搜索区间 [' + F.pmin + ', ' + F.pmax + ']，ε = ' + F.eps,
        '黄金分割 ' + R.iterations + ' 步，p* ≈ ' + U.fmt(R.x, 5) + '，π* ≈ ' + U.fmt(pi(R.x), 4), '解析解 p* = ' + U.fmt(F.analytic, 5)
      ].join('\n'),
      series: { k: R.steps.map(function (s) { return s.k; }), len: R.steps.map(function (s) { return s.len; }) }
    });
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function paramsSummary() {
    if (state.dirty) return { '状态': '参数尚未应用，请先重新求解' };
    var F = state.fit;
    if (!F) return null;
    return { '需求拟合': 'q = ' + U.fmt(F.a, 3) + ' − ' + U.fmt(Math.abs(F.b), 3) + 'p', '单位成本 c': F.cost, '价格区间': '[' + F.pmin + ', ' + F.pmax + ']', '解析解 p*': +F.analytic.toFixed(4) };
  }

  function bind() {
    document.querySelector('.ctrl-panel').addEventListener('input', function (e) {
      if (!e.target.matches('input:not([type=range])')) return;
      stopPlay();
      state.dirty = true;
      ui.setStale(true);
      e.target.classList.remove('input-invalid');
      if (e.target.matches('[data-price], [data-demand]')) {
        var d = readData();
        document.getElementById('errBox').textContent = d ? d.error || '' : '请填写价格和非负销量';
      } else document.getElementById('errBox').textContent = '';
    });
    var speedCtl = ui.bindSpeed(document.querySelector('.ctrl-panel'), function (v) {
      state.speed = v;
      if (state.playing) { clearInterval(state.timer); state.timer = setInterval(tick, v); }
    });
    function tick() {
      if (!state.result || state.step >= state.result.steps.length - 1) { stopPlay(); return; }
      state.step++; renderAll();
    }
    document.getElementById('btnApply').addEventListener('click', apply);
    document.querySelector('.ctrl-panel').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.type === 'number') apply();
    });
    document.getElementById('btnStep').addEventListener('click', function () { stopPlay(); tick(); });
    document.getElementById('btnNext').addEventListener('click', function () { stopPlay(); tick(); });
    document.getElementById('btnPrev').addEventListener('click', function () { stopPlay(); if (state.step > 0) { state.step--; renderAll(); } });
    document.getElementById('btnEnd').addEventListener('click', function () { stopPlay(); state.step = state.result.steps.length - 1; renderAll(); });
    document.getElementById('btnPlay').addEventListener('click', function () {
      if (state.playing) { stopPlay(); return; }
      if (!state.result) return;
      if (state.step >= state.result.steps.length - 1) { state.step = 0; renderAll(); }
      state.playing = true;
      this.innerHTML = '<svg><use href="#i-pause"/></svg>暂停';
      state.timer = setInterval(tick, speedCtl.value());
    });
    document.getElementById('btnSave').addEventListener('click', saveRecord);
    document.getElementById('btnNote').addEventListener('click', function () { var rec = saveRecord(); if (rec) root.OptLab.app.openNoteDraft(rec); });
    document.getElementById('btnResetAll').addEventListener('click', function () {
      stopPlay();
      document.querySelectorAll('[data-price]').forEach(function (inp, i) { inp.value = DEFAULTS.prices[i]; });
      document.querySelectorAll('[data-demand]').forEach(function (inp, i) { inp.value = DEFAULTS.demand[i]; });
      document.getElementById('costVal').value = DEFAULTS.cost;
      document.getElementById('pminVal').value = DEFAULTS.pmin;
      document.getElementById('pmaxVal').value = DEFAULTS.pmax;
      document.getElementById('epsVal').value = DEFAULTS.eps;
      apply(); ui.toast('已恢复默认数据');
    });
  }

  function render(el) {
    stopPlay();
    el.innerHTML = shell();
    bind();
    apply();
    root.OptLab.assistant.setContext('pricing', '一维搜索 · 应用实践：定价与利润最大化', paramsSummary);
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.pricing = { render: render, destroy: stopPlay };
})(typeof window !== 'undefined' ? window : globalThis);
