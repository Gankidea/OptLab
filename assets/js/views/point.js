/* ============================================================
 * 视图：一维搜索 · 导数法（梯度下降 / 牛顿 / 割线）
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var NAME = { gd: '梯度下降法', newton: '牛顿法', secant: '割线法' };
  var STATUS_TEXT = {
    converged: ['已收敛', 'ok'], max_iter: ['达到最大迭代', 'warn'],
    diverged: ['迭代发散', 'bad'], breakdown: ['算法失效', 'bad'], stagnant: ['步长过小', 'warn']
  };

  var state = {
    method: 'gd', fExpr: 'x^2 - 4*x + 4', x0: 0, xPrev: 0.5, alpha: 0.2,
    tol: 1e-6, maxIter: 40, result: null, cmp: null, step: 0,
    playing: false, timer: null, f: null
  };

  function shell() {
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 一维搜索</div>' +
      '<div class="lab-head"><div><h1>导数法 <span class="badge teal">一维搜索</span></h1>' +
      '<p class="lab-desc">从一个初始点出发，沿"下降方向"移动到下一个点。三种方法的区别在于：方向用一阶导、二阶导，还是用差商近似二阶导。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/point/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +

      '<div class="lab-body"><aside class="panel ctrl-panel">' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>参数设置</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnResetAll">重置</button></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">算法</div>' +
      '<div class="segmented" data-seg="method">' +
      '<button data-value="gd" class="active" data-help="point-method-gd">梯度下降</button>' +
      '<button data-value="newton" data-help="point-method-newton">牛顿法</button>' +
      '<button data-value="secant" data-help="point-method-secant">割线法</button>' +
      '</div><p class="tiny muted" id="methodNote" style="margin:8px 0 0"></p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">目标函数</div>' +
      ui.field('f(x)', '<input class="input mono" id="fExpr" data-help="point-f" value="' + U.esc(state.fExpr) + '" spellcheck="false">') +
      '<div class="flex wrap gap-6" style="margin-top:-4px">' +
      '<button class="btn btn-ghost btn-xs" data-preset="x^2 - 4*x + 4">x²−4x+4</button>' +
      '<button class="btn btn-ghost btn-xs" data-preset="x^4 - 3*x^2 + x">x⁴−3x²+x</button>' +
      '<button class="btn btn-ghost btn-xs" data-preset="exp(x) - 3*x">eˣ−3x</button>' +
      '<button class="btn btn-ghost btn-xs" data-preset="cos(x) + 0.1*x^2">cos(x)+0.1x²</button>' +
      '</div></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">初始条件</div>' +
      '<div class="input-row">' +
      ui.field('初始点 x₀', '<input class="input mono" id="x0Val" data-help="point-x0" type="number" step="0.1" value="' + state.x0 + '">') +
      '<div id="prevWrap">' + ui.field('前一点 x₋₁', '<input class="input mono" id="xPrevVal" type="number" step="0.1" value="' + state.xPrev + '">', '割线法') + '</div>' +
      '</div>' +
      '<div id="alphaWrap">' + ui.field('学习率 α', '<input class="input mono" id="alphaVal" data-help="point-alpha" type="number" step="0.01" min="0.0001" value="' + state.alpha + '">', '步长') + '</div>' +
      '<div class="input-row">' +
      ui.field('容差 ε', '<input class="input mono" id="tolVal" type="number" step="0.000001" value="' + state.tol + '" title="停止条件 |f′(x)| < ε">') +
      ui.field('最大迭代', '<input class="input mono" id="iterVal" type="number" step="1" min="1" max="5000" value="' + state.maxIter + '">') +
      '</div>' +
      '<button class="btn btn-dark btn-block" id="btnApply" data-help="point-apply">应用参数</button>' +
      '<div class="tiny" id="errBox" role="alert" style="color:var(--danger);margin-top:6px"></div>' +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">执行</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev" aria-label="上一步">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep" data-help="point-step"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay" data-help="point-play"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext" aria-label="下一步">›</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm mt-1" id="btnEnd">跳到收敛</button>' +
      '<div class="flex-between mt-1"><span class="tiny muted">进度</span><span class="tiny mono" id="progress">第 0 步 / 共 0 步</span></div>' +
      ui.speedSlider(700) +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">当前状态</div>' +
      '<div class="kpi-grid" style="grid-template-columns:1fr 1fr">' +
      '<div class="kpi"><div class="kpi-label">xₖ</div><div class="kpi-value brand" id="kpiX">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">f(xₖ)</div><div class="kpi-value" id="kpiF">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">f′(xₖ)</div><div class="kpi-value" id="kpiG">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">迭代</div><div class="kpi-value" id="kpiK">—</div></div>' +
      '</div><div id="statusBadge" class="mt-1"></div></div>' +
      '</aside>' +

      '<section class="lab-main" id="labMain">' +
      '<div class="stale-bar hidden" id="staleBar"><b>参数未应用：</b>下方仍是上一次有效求解的结果，请点击「应用参数」更新。</div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>迭代轨迹</div>' +
      '<span class="panel-sub" id="trailCap"></span>' +
      '<span class="panel-sub" id="stepCaption">初始点</span></div>' +
      '<div id="viz" class="chart-box"></div>' +
      '<div class="viz-legend">' +
      '<span><i style="background:#0f6b63"></i>f(x)</span>' +
      '<span><i style="background:#c2410c"></i>迭代点</span>' +
      '<span><i style="background:#b7791f"></i>当前点切线</span>' +
      '<span><i style="background:#c9c3b8"></i>到 x 轴的投影</span>' +
      '</div></div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>迭代明细</div>' +
      '<span class="panel-sub">点击行跳转</span></div><div class="table-wrap" id="tableWrap"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>梯度范数下降</div>' +
      '<span class="panel-sub">|f′(xₖ)|，对数轴</span></div><div id="conv" class="chart-box"></div></div>' +
      '</div>' +

      '<div class="note-inline hidden" id="derivHint"></div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>三法对比</div>' +
      '<span class="panel-sub">同一 f、同一起点</span></div><div id="trajChart" class="chart-box"></div><div id="cmp"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>这一步在做什么</div></div><div id="explain"></div></div>' +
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

  function apply() {
    stopPlay();
    var expr = document.getElementById('fExpr').value.trim();
    var x0 = parseFloat(document.getElementById('x0Val').value);
    var xPrev = parseFloat(document.getElementById('xPrevVal').value);
    var alpha = parseFloat(document.getElementById('alphaVal').value);
    var tol = parseFloat(document.getElementById('tolVal').value);
    var maxIter = document.getElementById('iterVal').valueAsNumber;
    setError('');

    if (!isFinite(x0)) { setError('请填写有效的初始点'); return; }
    if (!isFinite(tol) || tol <= 0) { setError('梯度容差必须为正'); return; }
    if (!Number.isSafeInteger(maxIter) || maxIter < 1 || maxIter > 5000) { setError('最大迭代次数请填写 1～5000 的整数'); return; }
    if (state.method === 'gd' && (!isFinite(alpha) || alpha <= 0)) { setError('学习率必须为正'); return; }
    if (state.method === 'secant' && !isFinite(xPrev)) { setError('割线法需要两个初始点，请填写前一点 x₋₁'); return; }

    if (!isFinite(alpha) || alpha <= 0) alpha = state.alpha;
    if (!isFinite(xPrev)) xPrev = state.xPrev;
    var f;
    try {
      f = root.OptLab.expr.compileUnary(expr);
      if (!isFinite(f(x0))) throw new Error('函数在该点取值异常');
    } catch (e) {
      setError('表达式错误：' + e.message);
      return;
    }

    state.fExpr = expr; state.f = f; state.x0 = x0; state.alpha = alpha;
    state.tol = tol; state.maxIter = maxIter; state.xPrev = xPrev;

    try {
      state.result = A.pointSearch({
        method: state.method, f: f, x0: x0, xPrev: xPrev,
        alpha: alpha, tol: tol, maxIter: maxIter
      });
    } catch (e) { setError(e.message); return; }

    // 三法对比：同一起点、同一容差；割线法沿用用户设置的 x₋₁，保证与主结果一致
    state.cmp = ['gd', 'newton', 'secant'].map(function (m) {
      try {
        return A.pointSearch({
          method: m, f: f, x0: x0, xPrev: xPrev,
          alpha: alpha, tol: tol, maxIter: maxIter
        });
      } catch (e) { return null; }
    });

    state.step = 0;
    setError('');

    // 可导性提示：初始点两侧的单侧差商符号相反或相差悬殊，说明数值微分在该点不可靠
    var hint = document.getElementById('derivHint');
    var h = 1e-5 * Math.max(1, Math.abs(x0));
    var dF = (f(x0 + h) - f(x0)) / h, dB = (f(x0) - f(x0 - h)) / h;
    var gap = Math.abs(dF - dB);
    var halfGap = Math.abs(f(x0 + h / 2) + f(x0 - h / 2) - 2 * f(x0)) / (h / 2);
    var unreliable = !isFinite(dF) || !isFinite(dB) ||
      (gap > 0.5 * Math.max(Math.abs(dF), Math.abs(dB)) && halfGap > gap * 0.8);
    if (unreliable) {
      hint.innerHTML = '<b>注意：</b>初始点 x₀ = ' + U.fmt(x0, 4) + ' 两侧的差商分别为 ' + U.fmt(dF, 4) + ' 与 ' + U.fmt(dB, 4) +
        '，数值微分在这里不可靠（函数可能在 x₀ 处不可导，如 |x| 在 0 处）。此处的梯度值与收敛判断仅供参考，建议换一个初始点。';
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

  function cur() { return state.result.steps[state.step]; }

  function renderViz() {
    var st = cur();
    if (!st) return;
    var W = 840, H = 350;
    var m = { l: 58, r: 26, t: 22, b: 50 };
    var svg = root.OptLab.chart.svgIn(document.getElementById('viz'), W, H, NAME[state.method] + '迭代轨迹，第 ' + st.k + ' 步，当前点与切线');
    if (!svg) return;
    var f = state.f;

    var xs0 = state.result.steps.map(function (s) { return s.x; }).filter(isFinite);
    var lo = Math.min.apply(null, xs0.concat([state.x0]));
    var hi = Math.max.apply(null, xs0.concat([state.x0]));
    var span = Math.max(hi - lo, Math.abs(hi) * 0.4, 1);
    lo -= span * 0.45; hi += span * 0.45;
    if (hi - lo > 1e6) { lo = -50; hi = 50; }

    var yr = root.OptLab.expr.autoRange(f, lo, hi, 240);
    var xs = d3.scaleLinear().domain([lo, hi]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain(yr).range([H - m.b, m.t]);

    var yt = ys.ticks(5), xt = xs.ticks(8);
    svg.append('g').selectAll('line').data(yt).join('line')
      .attr('x1', m.l).attr('x2', W - m.r).attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); })
      .attr('stroke', C.grid);
    svg.append('g').selectAll('line').data(xt).join('line')
      .attr('y1', m.t).attr('y2', H - m.b).attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); })
      .attr('stroke', C.grid);

    var pts = [];
    for (var i = 0; i <= 300; i++) {
      var xx = lo + (hi - lo) * i / 300;
      var yy = f(xx);
      if (isFinite(yy) && yy > yr[0] - 1e6 && yy < yr[1] + 1e6) pts.push([xx, yy]);
    }
    svg.append('path').datum(pts)
      .attr('d', d3.line().x(function (d) { return xs(d[0]); }).y(function (d) { return ys(d[1]); }).curve(d3.curveMonotoneX))
      .attr('fill', 'none').attr('stroke', C.curve).attr('stroke-width', 2.2);

    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('line').attr('x1', m.l).attr('x2', m.l).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('g').selectAll('text').data(yt).join('text')
      .attr('x', m.l - 8).attr('y', function (d) { return ys(d); }).attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle').attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(xt).join('text')
      .attr('x', function (d) { return xs(d); }).attr('y', H - m.b + 17)
      .attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return d3.format('~g')(d); });
    svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 10)
      .attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', C.muted).text('x');

    var visited = state.result.steps.slice(0, state.step + 1).filter(function (s) { return isFinite(s.x) && isFinite(s.fx); });

    // 轨迹连线（沿函数曲线）
    if (visited.length > 1) {
      svg.append('path').datum(visited.map(function (s) { return [s.x, s.fx]; }))
        .attr('d', d3.line().x(function (d) { return xs(d[0]); }).y(function (d) { return ys(d[1]); }).curve(d3.curveLinear))
        .attr('fill', 'none').attr('stroke', 'rgba(194,65,12,0.28)').attr('stroke-width', 1.4)
        .attr('stroke-dasharray', '4 3');
    }

    // 投影到 x 轴
    visited.forEach(function (s, idx) {
      svg.append('line').attr('x1', xs(s.x)).attr('x2', xs(s.x))
        .attr('y1', ys(s.fx)).attr('y2', H - m.b)
        .attr('stroke', idx === visited.length - 1 ? 'rgba(194,65,12,0.5)' : '#d9d3c7')
        .attr('stroke-dasharray', '2 3');
      svg.append('circle').attr('cx', xs(s.x)).attr('cy', H - m.b).attr('r', 2.2)
        .attr('fill', idx === visited.length - 1 ? '#c2410c' : '#bdb6a9');
    });

    // 所有点
    visited.forEach(function (s, idx) {
      var isLast = idx === visited.length - 1;
      svg.append('circle').attr('cx', xs(s.x)).attr('cy', ys(s.fx))
        .attr('r', isLast ? 6 : 4)
        .attr('fill', isLast ? '#c2410c' : '#fff')
        .attr('stroke', '#c2410c').attr('stroke-width', isLast ? 2 : 1.6);
      var next = visited[idx + 1];
      if (isLast || (visited.length <= 22 && Math.abs(xs(next.x) - xs(s.x)) > 35)) {
        svg.append('text').attr('x', xs(s.x) + 7).attr('y', ys(s.fx) - 8)
          .attr('font-size', 9.5).attr('fill', isLast ? '#c2410c' : '#918a7e')
          .attr('font-weight', isLast ? 700 : 400)
          .text('k=' + s.k);
      }
    });

    // 当前点切线
    if (st.g !== undefined && isFinite(st.g) && isFinite(st.fx)) {
      var dx = (hi - lo) * 0.16;
      var x1 = Math.max(lo, st.x - dx), x2 = Math.min(hi, st.x + dx);
      var y1 = st.fx + st.g * (x1 - st.x), y2 = st.fx + st.g * (x2 - st.x);
      svg.append('line').attr('x1', xs(x1)).attr('y1', ys(y1)).attr('x2', xs(x2)).attr('y2', ys(y2))
        .attr('stroke', C.gold).attr('stroke-width', 1.8).attr('stroke-dasharray', '5 3').attr('opacity', 0.9);
      svg.append('text').attr('x', Math.max(m.l, Math.min(W - m.r - 150, xs(x1) + 4)))
        .attr('y', Math.max(m.t + 12, Math.min(H - m.b - 10, ys(y1) - 6)))
        .attr('font-size', 10).attr('fill', C.gold).text('斜率 = f′(xₖ) = ' + U.fmt(st.g, 3));
    }

    var cap = document.getElementById('stepCaption');
    if (cap) cap.textContent = 'k = ' + st.k + ' · x = ' + U.fmt(st.x, 6) + (st.note ? ' · ' + st.note : '');
    var tc = document.getElementById('trailCap');
    if (tc) tc.textContent = '已访问 ' + visited.length + ' 个点';
  }

  function renderTable() {
    var box = document.getElementById('tableWrap');
    var rows = state.result.steps.map(function (s, i) {
      return '<tr class="' + (i === state.step ? 'current' : '') + '" data-row="' + i + '">' +
        '<td>' + s.k + '</td>' +
        '<td>' + U.fmt(s.x, 7) + '</td>' +
        '<td>' + U.fmt(s.fx, 6) + '</td>' +
        '<td>' + U.fmt(s.g, 6) + '</td>' +
        (state.method === 'newton' ? '<td>' + U.fmt(s.g2, 4) + '</td>' : '<td>' + U.fmt(s.step, 6) + '</td>') +
        '</tr>';
    }).join('');
    box.innerHTML = '<table class="data-table"><thead><tr><th>k</th><th>xₖ</th><th>f(xₖ)</th><th>f′(xₖ)</th>' +
      (state.method === 'newton' ? '<th>f″(xₖ)</th>' : '<th>Δx</th>') + '</tr></thead><tbody>' + rows + '</tbody></table>';
    box.querySelectorAll('tr[data-row]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        stopPlay(); state.step = Number(tr.dataset.row); renderAll();
      });
    });
  }

  function renderConv() {
    var series = [{ name: '当前方法', color: C.accent, points: [], width: 2.4 }];
    state.result.steps.forEach(function (s) {
      if (isFinite(s.g) && s.k > 0) series[0].points.push([s.k, Math.max(Math.abs(s.g), 1e-12)]);
    });
    ['gd', 'newton', 'secant'].forEach(function (m, i) {
      if (m === state.method) return;
      var r = state.cmp && state.cmp[['gd', 'newton', 'secant'].indexOf(m)];
      if (!r) return;
      var pts = [];
      r.steps.forEach(function (s) { if (isFinite(s.g) && s.k > 0) pts.push([s.k, Math.max(Math.abs(s.g), 1e-12)]); });
      series.push({ name: NAME[m], color: [C.curve, C.violet, C.blue][i], points: pts, dash: '4 3', width: 1.6 });
    });
    root.OptLab.chart.line(document.getElementById('conv'), {
      series: series, xLabel: '迭代 k', yLabel: '|f′(xₖ)|', height: 250, width: 520, logY: true,
      ariaLabel: '三种方法的梯度范数下降曲线'
    });
  }

  function renderCompare() {
    var names = ['gd', 'newton', 'secant'];
    var rows = names.map(function (m, i) {
      var r = state.cmp && state.cmp[i];
      if (!r) return '';
      var st = STATUS_TEXT[r.status] || [r.status, 'grey'];
      return '<tr' + (m === state.method ? ' style="background:rgba(194,65,12,0.05)"' : '') + '>' +
        '<td class="lft">' + NAME[m] + (m === state.method ? ' <span class="pill">当前</span>' : '') + '</td>' +
        '<td>' + r.iterations + '</td>' +
        '<td>' + U.fmt(r.x, 6) + '</td>' +
        '<td class="lft"><span class="badge ' + st[1] + '">' + st[0] + '</span></td></tr>';
    }).join('');
    document.getElementById('cmp').innerHTML = '<table class="data-table"><thead><tr>' +
      '<th style="text-align:left">方法</th><th>迭代</th><th>x*</th><th style="text-align:left">状态</th></tr></thead><tbody>' +
      rows + '</tbody></table>' +
      '<div class="tiny muted" style="margin-top:8px">' + (state.method === 'gd'
        ? '提示：一维二次函数上，α &lt; 2/L 才能保证收敛（L 为 f″ 的上界）。'
        : '提示：牛顿法与割线法在极小点附近收敛更快，但对初始点与函数光滑性更敏感。') + '</div>';
    // 并排图：三种方法的迭代点 xₖ 随步数变化
    var traj = [];
    names.forEach(function (m, i) {
      var r = state.cmp && state.cmp[i];
      if (!r) return;
      traj.push({ name: NAME[m], color: [C.accent, C.violet, C.blue][i], width: 2, dash: m === state.method ? null : '5 3',
        points: r.steps.map(function (s) { return [s.k, s.x]; }).filter(function (p) { return isFinite(p[1]) && Math.abs(p[1]) < 1e6; }) });
    });
    root.OptLab.chart.line(document.getElementById('trajChart'), {
      series: traj, xLabel: '迭代 k', yLabel: '迭代点 xₖ', height: 220, width: 520,
      ariaLabel: '三种方法的迭代点轨迹对比曲线'
    });
  }

  function renderExplain() {
    var st = cur();
    var badge = STATUS_TEXT[state.result.status] || [state.result.status, 'grey'];
    var formula = {
      gd: 'x<sub>k+1</sub> = x<sub>k</sub> − α·f′(x<sub>k</sub>)',
      newton: 'x<sub>k+1</sub> = x<sub>k</sub> − f′(x<sub>k</sub>) / f″(x<sub>k</sub>)',
      secant: 'x<sub>k+1</sub> = x<sub>k</sub> − (x<sub>k</sub>−x<sub>k−1</sub>)·f′(x<sub>k</sub>) / (f′(x<sub>k</sub>) − f′(x<sub>k−1</sub>))'
    }[state.method];

    document.getElementById('explain').innerHTML =
      '<div class="formula">' + formula + '</div>' +
      '<p class="mt-1" style="font-size:13px">' +
      (st.k === 0 ? '初始点处的梯度决定了第一步的方向与步长。' :
        '从 x<sub>' + (st.k - 1) + '</sub> 移动到 x<sub>' + st.k + '</sub>，位移 Δx = ' + U.fmt(st.step, 6) +
        '。梯度绝对值从 ' + U.fmt(Math.abs(state.result.steps[st.k - 1].g), 5) + ' 变为 ' + U.fmt(Math.abs(st.g), 5) + '。') +
      '</p>' +
      '<div class="flex-between mt-1"><span class="tiny muted">运行状态</span><span class="badge ' + badge[1] + '">' + badge[0] + '</span></div>';
  }

  function updateKPI() {
    var st = cur();
    document.getElementById('kpiX').textContent = U.fmt(st.x, 6);
    document.getElementById('kpiF').textContent = U.fmt(st.fx, 6);
    document.getElementById('kpiG').textContent = U.fmt(st.g, 5);
    document.getElementById('btnEnd').textContent = state.result.status === 'converged' ? '跳到收敛' : '跳到末步';
    document.getElementById('kpiK').textContent = state.result.iterations;
    var badge = STATUS_TEXT[state.result.status] || [state.result.status, 'grey'];
    document.getElementById('statusBadge').innerHTML = '<span class="badge ' + badge[1] + '">' + badge[0] + '</span>' +
      ' <span class="tiny muted">|f′| = ' + U.fmt(Math.abs(state.result.g), 8) + '</span>';
  }

  function summaryText() {
    var r = state.result;
    return [
      '方法：' + NAME[state.method],
      '目标函数：f(x) = ' + state.fExpr,
      '初始点：x₀ = ' + state.x0 + (state.method === 'gd' ? '，学习率 α = ' + state.alpha : ''),
      '容差：|f′| < ' + state.tol + '，最大迭代 ' + state.maxIter,
      '迭代次数：' + r.iterations + '，终止状态：' + (STATUS_TEXT[r.status] ? STATUS_TEXT[r.status][0] : r.status),
      '结果：x* = ' + U.fmt(r.x, 8) + '，f(x*) = ' + U.fmt(r.fx, 8) + '，f′(x*) = ' + U.fmt(r.g, 8)
    ].join('\n');
  }

  function saveRecord() {
    if (state.dirty) return null;
    if (!state.result) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var r = state.result;
    var rec = root.OptLab.store.addRecord({
      title: NAME[state.method] + ' · ' + state.fExpr,
      lab: 'point', labName: '一维搜索 · 导数法', method: NAME[state.method],
      params: Object.assign({ f: state.fExpr, x0: state.x0, tol: state.tol, maxIter: state.maxIter },
        state.method === 'gd' ? { alpha: state.alpha } : state.method === 'secant' ? { xPrev: state.xPrev } : {}),
      metrics: { xStar: r.x, fStar: r.fx, grad: r.g, iterations: r.iterations, status: r.status },
      summary: summaryText(),
      series: { k: r.steps.map(function (s) { return s.k; }), grad: r.steps.map(function (s) { return Math.abs(s.g); }) }
    });
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function paramsSummary() {
    if (state.dirty) return { '状态': '参数尚未应用，请先重新求解' };
    var o = { '目标函数': state.fExpr, '初始点 x₀': state.x0, '容差 ε': state.tol, '方法': NAME[state.method] };
    if (state.method === 'gd') o['学习率 α'] = state.alpha;
    if (state.method === 'secant') o['前一点 x₋₁'] = state.xPrev;
    return o;
  }

  function toggleFields() {
    document.getElementById('alphaWrap').style.display = state.method === 'gd' ? '' : 'none';
    document.getElementById('prevWrap').style.display = state.method === 'secant' ? '' : 'none';
    document.getElementById('methodNote').textContent = {
      gd: '一阶方法：只需梯度，实现最简单；步长过大会发散，过小则收敛慢。',
      newton: '二阶方法：用曲率信息直接跳到二次近似的最小点（要求 f″ > 0）。',
      secant: '一维拟牛顿法：用两点梯度差商近似二阶导数，需要两个初始点。'
    }[state.method];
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
    function tick() {
      if (state.step >= state.result.steps.length - 1) { stopPlay(); return; }
      state.step++; renderAll();
    }
    var speedCtl = ui.bindSpeed(document.querySelector('.ctrl-panel'), function (v) {
      if (state.playing) { clearInterval(state.timer); state.timer = setInterval(tick, v); }
    });
    var seg = document.querySelector('[data-seg="method"]');
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      state.method = b.getAttribute('data-value');
      seg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      toggleFields();
      apply();
    });
    document.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.getElementById('fExpr').value = b.getAttribute('data-preset');
        apply();
      });
    });
    document.getElementById('btnApply').addEventListener('click', apply);
    document.querySelector('.ctrl-panel').addEventListener('keydown', function (e) {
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
      state.method = 'gd';
      document.getElementById('fExpr').value = 'x^2 - 4*x + 4';
      document.getElementById('x0Val').value = 0;
      document.getElementById('xPrevVal').value = 0.5;
      document.getElementById('alphaVal').value = 0.2;
      document.getElementById('tolVal').value = 0.000001;
      document.getElementById('iterVal').value = 40;
      document.querySelector('[data-seg="method"]').querySelectorAll('button').forEach(function (x, i) {
        x.classList.toggle('active', i === 0);
      });
      toggleFields(); apply(); ui.toast('已恢复默认参数');
    });
  }

  function render(el) {
    stopPlay();
    el.innerHTML = shell();
    document.querySelectorAll('[data-seg="method"] button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.value === state.method);
    });
    bind(); toggleFields(); apply();
    root.OptLab.assistant.setContext('point', '一维搜索 · 导数法', paramsSummary);
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.point = { render: render, destroy: stopPlay };
})(typeof window !== 'undefined' ? window : globalThis);
