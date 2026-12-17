/* ============================================================
 * 视图：启发式算法（模拟退火与遗传算法，二维盒约束可视化）
 * 左侧参数区 + 右侧等高线上的种群/采样点、收敛曲线、逐代明细与两法对比
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var PRESETS = A.HEUR_PRESETS;

  var STATUS_TEXT = {
    converged: ['退火完成', 'ok'], max_iter: ['达到设定步数', 'warn']
  };

  var state = {
    presetId: 'rastrigin', method: 'sa',
    expr: PRESETS[0].text, f: PRESETS[0].f,
    bx: PRESETS[0].bounds.x.slice(), by: PRESETS[0].bounds.y.slice(),
    T0: 5, cooling: 0.9, markov: 40, Tmin: 0.01,
    popSize: 40, generations: 60, pc: 0.9, pm: 0.2, tournament: 3,
    seed: 7,
    result: null, cmp: null, step: 0, playing: false, timer: null, dirty: false
  };

  function normExpr(s) { return String(s || '').replace(/\s+/g, ''); }

  function num(v, d) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e5 || a < 1e-4)) return v.toExponential(2);
    return U.fmt(v, d);
  }

  function activePreset() {
    var key = normExpr(state.expr);
    for (var i = 0; i < PRESETS.length; i++) if (normExpr(PRESETS[i].text) === key) return PRESETS[i];
    return null;
  }

  function problem() {
    var p = activePreset();
    if (p && p.optimum && (p.optimum[0] < state.bx[0] || p.optimum[0] > state.bx[1] ||
        p.optimum[1] < state.by[0] || p.optimum[1] > state.by[1])) {
      return Object.assign({}, p, { optimum: null, optimumF: null, note: '预设最优点超出当前搜索范围，不计算最优值差。' });
    }
    if (p) return p;
    return {
      id: 'custom', name: '自定义函数', text: state.expr, f: state.f,
      bounds: { x: state.bx.slice(), y: state.by.slice() },
      optimum: null, optimumF: null,
      note: '自定义函数：搜索范围按下方填写的上下界确定；没有解析最优值，只能看最优值是否还在下降。'
    };
  }

  function isSA() { return state.method === 'sa'; }

  function shell() {
    var presetBtns = PRESETS.map(function (p) {
      return '<button class="btn btn-ghost btn-xs" data-preset="' + p.id + '" data-help="heur-preset">' + p.name + '</button>';
    }).join('');
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 启发式算法</div>' +
      '<div class="lab-head"><div><h1>启发式算法 · 模拟退火与遗传算法 <span class="badge teal">启发式</span></h1>' +
      '<p class="lab-desc">不用梯度，只在一个矩形搜索范围里反复“采样”：模拟退火以 exp(−Δ/T) 的概率接受变差的解，遗传算法让一群解通过选择、交叉与变异逐代进化。多峰函数上它们能跳出局部极小，代价是函数求值次数远多于梯度法。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/heur/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +

      '<div class="lab-body"><aside class="panel ctrl-panel">' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>参数设置</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnResetAll">重置</button></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">算法</div>' +
      '<div class="segmented" data-seg="method">' +
      '<button data-value="sa" class="active" data-help="heur-method">模拟退火</button>' +
      '<button data-value="ga" data-help="heur-method">遗传算法</button>' +
      '</div><p class="tiny muted" id="methodNote" style="margin:8px 0 0"></p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">目标函数</div>' +
      ui.field('f(x, y)', '<input class="input mono" id="fExpr" data-help="heur-f" value="' + U.esc(state.expr) + '" spellcheck="false">') +
      '<div class="flex wrap gap-6" id="presetBox">' + presetBtns + '</div>' +
      '<p class="tiny muted" id="presetNote" style="margin:8px 0 0"></p>' +
      '<div class="input-row" style="margin-top:8px">' +
      ui.field('x 下界', '<input class="input mono" id="bx0" data-help="heur-bounds" type="number" step="0.5" value="' + state.bx[0] + '">') +
      ui.field('x 上界', '<input class="input mono" id="bx1" data-help="heur-bounds" type="number" step="0.5" value="' + state.bx[1] + '">') +
      '</div>' +
      '<div class="input-row">' +
      ui.field('y 下界', '<input class="input mono" id="by0" data-help="heur-bounds" type="number" step="0.5" value="' + state.by[0] + '">') +
      ui.field('y 上界', '<input class="input mono" id="by1" data-help="heur-bounds" type="number" step="0.5" value="' + state.by[1] + '">') +
      '</div>' +
      '<p class="tiny muted" style="margin:6px 0 0">两种算法都只在矩形范围内采样，变量写作 <code>x</code>、<code>y</code>（即 x₁、x₂）。</p>' +
      '<button class="btn btn-dark btn-block" id="btnApply" data-help="heur-apply" style="margin-top:8px">应用参数</button>' +
      '<div class="tiny" id="errBox" role="alert" style="color:var(--danger);margin-top:6px"></div></div>' +

      '<div class="ctrl-section" id="saBox"><div class="ctrl-section-title">模拟退火参数</div>' +
      '<div class="input-row">' +
      ui.field('初始温度 T₀', '<input class="input mono" id="T0Val" data-help="heur-sa" type="number" step="0.5" min="0.001" value="' + state.T0 + '">') +
      ui.field('降温系数 α', '<input class="input mono" id="coolVal" data-help="heur-sa" type="number" step="0.01" min="0.01" max="0.999" value="' + state.cooling + '">') +
      '</div>' +
      '<div class="input-row">' +
      ui.field('每温度步数 L', '<input class="input mono" id="markovVal" data-help="heur-sa" type="number" step="5" min="1" max="500" value="' + state.markov + '">') +
      ui.field('终止温度', '<input class="input mono" id="TminVal" data-help="heur-sa" type="number" step="0.005" min="0.000001" value="' + state.Tmin + '">') +
      '</div>' +
      '<p class="tiny muted" style="margin:6px 0 0">T ← αT 逐层降温；温度越高越容易接受变差的解，温度趋近 0 时退化为只接受改进的局部搜索。</p></div>' +

      '<div class="ctrl-section" id="gaBox" style="display:none"><div class="ctrl-section-title">遗传算法参数</div>' +
      '<div class="input-row">' +
      ui.field('种群规模 N', '<input class="input mono" id="popVal" data-help="heur-ga" type="number" step="4" min="4" max="200" value="' + state.popSize + '">') +
      ui.field('进化代数 G', '<input class="input mono" id="genVal" data-help="heur-ga" type="number" step="5" min="1" max="300" value="' + state.generations + '">') +
      '</div>' +
      '<div class="input-row">' +
      ui.field('交叉概率 p_c', '<input class="input mono" id="pcVal" data-help="heur-ga" type="number" step="0.05" min="0" max="1" value="' + state.pc + '">') +
      ui.field('变异概率 p_m', '<input class="input mono" id="pmVal" data-help="heur-ga" type="number" step="0.05" min="0" max="1" value="' + state.pm + '">') +
      '</div>' +
      '<div class="input-row">' +
      ui.field('锦标赛规模 k', '<input class="input mono" id="tourVal" data-help="heur-ga" type="number" step="1" min="2" max="20" value="' + state.tournament + '">') +
      ui.field('随机种子', '<input class="input mono" id="seedVal" data-help="heur-seed" type="number" step="1" min="0" value="' + state.seed + '">') +
      '</div>' +
      '<p class="tiny muted" style="margin:6px 0 0">实数编码 + 锦标赛选择 + 算术交叉 + 高斯变异，并保留当代最优个体（精英保留），因此最优值单调不增。同一种子可完全复现。</p></div>' +

      '<div class="ctrl-section" id="seedBox"><div class="ctrl-section-title">随机种子</div>' +
      '<div class="input-row">' +
      ui.field('种子', '<input class="input mono" id="seedVal2" data-help="heur-seed" type="number" step="1" min="0" value="' + state.seed + '">') +
      '</div><p class="tiny muted" style="margin:6px 0 0">相同种子 + 相同参数 = 完全相同的轨迹；换种子可观察随机性对结果的影响。</p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">执行</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev" aria-label="上一步">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep" data-help="heur-step"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay" data-help="heur-play"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext" aria-label="下一步">›</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm mt-1" id="btnEnd">跳到末步</button>' +
      '<div class="flex-between mt-1"><span class="tiny muted">进度</span><span class="tiny mono" id="progress">第 0 步 / 共 0 步</span></div>' +
      ui.speedSlider(700) +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">当前状态</div>' +
      '<div class="kpi-grid" style="grid-template-columns:1fr 1fr">' +
      '<div class="kpi"><div class="kpi-label">最优值 f_best</div><div class="kpi-value brand" id="kpiBest">—</div></div>' +
      '<div class="kpi"><div class="kpi-label" id="kpiCurLabel">当前值 f</div><div class="kpi-value" id="kpiCur">—</div></div>' +
      '<div class="kpi"><div class="kpi-label" id="kpiStepLabel">温度 T</div><div class="kpi-value" id="kpiStep">—</div></div>' +
      '<div class="kpi"><div class="kpi-label" id="kpiExtraLabel">接受率</div><div class="kpi-value" id="kpiExtra">—</div></div>' +
      '</div><div id="statusBadge" class="mt-1"></div></div>' +
      '</aside>' +

      '<section class="lab-main" id="labMain">' +
      '<div class="stale-bar hidden" id="staleBar"><b>参数未应用：</b>下方仍是上一次有效求解的结果，请点击「应用参数」更新。</div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>' +
      '<span id="vizTitle">采样点与当前最优</span></div>' +
      '<span class="panel-sub" id="trailCap"></span>' +
      '<span class="panel-sub" id="stepCaption">初始状态</span></div>' +
      '<div id="viz" class="chart-box"></div>' +
      '<div class="viz-legend">' +
      '<span><i style="background:#6d28d9"></i><span id="legPoints">本温度接受的采样点</span></span>' +
      '<span><i style="background:#c2410c"></i>最优点的移动路径</span>' +
      '<span><i style="background:#0f6b63"></i>当前最优解</span>' +
      '<span><i style="background:#1c1b19"></i>已知全局最优点 x*</span>' +
      '</div></div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>逐层/逐代明细</div>' +
      '<span class="panel-sub">点击行跳转</span></div><div class="table-wrap" id="tableWrap"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>最优值收敛</div>' +
      '<span class="panel-sub">对数轴</span></div><div id="conv" class="chart-box"></div></div>' +
      '</div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>两法对比</div>' +
      '<span class="panel-sub">同一函数、同一搜索范围与种子</span></div><div id="cmp"></div></div>' +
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
    var expr = document.getElementById('fExpr').value.trim();
    var bx = [parseFloat(document.getElementById('bx0').value), parseFloat(document.getElementById('bx1').value)];
    var by = [parseFloat(document.getElementById('by0').value), parseFloat(document.getElementById('by1').value)];
    var seedInput = document.getElementById(isSA() ? 'seedVal2' : 'seedVal');
    var seed = seedInput.valueAsNumber;

    if (!expr) { setError('请先填写目标函数 f(x, y)'); return; }
    if (!(bx[0] < bx[1]) || !(by[0] < by[1]) || !bx.every(isFinite) || !by.every(isFinite)) {
      setError('搜索范围必须满足下界 < 上界，且为有限数'); return;
    }
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) {
      setError('种子请填写 0～4294967295 的整数'); return;
    }

    var compiled;
    try {
      var scopeFn = root.OptLab.expr.compile(expr);
      compiled = function (x, y) { return scopeFn({ x: x, y: y }); };
      var probe = compiled((bx[0] + bx[1]) / 2, (by[0] + by[1]) / 2);
      if (!isFinite(probe)) throw new Error('在搜索范围中心处取值不是有限数，请检查定义域');
    } catch (e) {
      setError('表达式错误：' + e.message);
      return;
    }

    state.expr = expr;
    state.f = compiled;
    state.bx = bx; state.by = by;
    state.seed = seed;
    document.getElementById('seedVal2').value = seed;
    if (document.getElementById('seedVal')) document.getElementById('seedVal').value = seed;

    var cfg = { f: compiled, bounds: { x: bx, y: by }, seed: seed };
    var saCfg = Object.assign({}, cfg, {
      T0: parseFloat(document.getElementById('T0Val').value),
      cooling: parseFloat(document.getElementById('coolVal').value),
      markov: document.getElementById('markovVal').valueAsNumber,
      Tmin: parseFloat(document.getElementById('TminVal').value)
    });
    var gaCfg = Object.assign({}, cfg, {
      popSize: document.getElementById('popVal').valueAsNumber,
      generations: document.getElementById('genVal').valueAsNumber,
      pc: parseFloat(document.getElementById('pcVal').value),
      pm: parseFloat(document.getElementById('pmVal').value),
      tournament: document.getElementById('tourVal').valueAsNumber
    });

    state.T0 = saCfg.T0; state.cooling = saCfg.cooling;
    state.markov = saCfg.markov; state.Tmin = saCfg.Tmin;
    state.popSize = gaCfg.popSize; state.generations = gaCfg.generations;
    state.pc = gaCfg.pc; state.pm = gaCfg.pm; state.tournament = gaCfg.tournament;

    try {
      // 两法对比用同一函数、同一范围与同一种子；主结果取当前选中的方法
      var saRes = A.saSolve(saCfg);
      var gaRes = A.gaSolve(gaCfg);
      state.cmp = { sa: saRes, ga: gaRes };
      state.result = isSA() ? saRes : gaRes;
    } catch (e2) {
      setError('参数错误：' + e2.message);
      return;
    }

    state.step = 0;
    setError('');
    renderTable();
    renderAll();
  }

  /* ---------------- 绘图 ---------------- */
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
      (isSA() ? '模拟退火' : '遗传算法') + ' 在「' + p.name + '」上的采样点与最优解，第 ' + state.step + ' 步');
    if (!svg) return;

    var dom = { x0: state.bx[0], x1: state.bx[1], y0: state.by[0], y1: state.by[1] };
    var xs = d3.scaleLinear().domain([dom.x0, dom.x1]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain([dom.y0, dom.y1]).range([H - m.b, m.t]);
    var f = state.f;

    var NX = 76, NY = 56, i, j;
    var vals = new Array(NX * NY);
    var vmin = Infinity, vmax = -Infinity;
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

    var clipId = 'heurClip';
    svg.append('defs').append('clipPath').attr('id', clipId)
      .append('rect').attr('x', m.l).attr('y', m.t)
      .attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);
    var inner = svg.append('g').attr('clip-path', 'url(#' + clipId + ')');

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
              .attr('stroke', 'rgba(28,27,25,0.20)').attr('stroke-width', 0.9);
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

    // 已知全局最优点
    if (p.optimum) {
      var ox = xs(p.optimum[0]), oy = ys(p.optimum[1]);
      svg.append('circle').attr('cx', ox).attr('cy', oy).attr('r', 6)
        .attr('fill', 'none').attr('stroke', '#1c1b19').attr('stroke-width', 1.5).attr('stroke-dasharray', '3 2');
      svg.append('circle').attr('cx', ox).attr('cy', oy).attr('r', 1.8).attr('fill', '#1c1b19');
      svg.append('text').attr('x', ox + 9).attr('y', oy - 8).attr('font-size', 10.5).attr('fill', '#1c1b19')
        .text('x* = (' + U.fmt(p.optimum[0], 2) + ', ' + U.fmt(p.optimum[1], 2) + ')');
    }

    // 本步的全部采样点（SA 为该温度内被接受的候选点，GA 为该代种群）
    (st.points || []).forEach(function (pt) {
      if (!isFinite(pt[0]) || !isFinite(pt[1])) return;
      inner.append('circle').attr('cx', xs(pt[0])).attr('cy', ys(pt[1])).attr('r', 2.6)
        .attr('fill', 'rgba(109,40,217,0.55)');
    });

    // 最优点的移动路径（只画已回放到的位置，重复位置会自动连成一点）
    var trail = state.result.steps.slice(0, state.step + 1).map(function (s) { return s.best; })
      .filter(function (b) { return b && isFinite(b[0]) && isFinite(b[1]); });
    if (trail.length > 1) {
      inner.append('path').datum(trail.map(function (b) { return [xs(b[0]), ys(b[1])]; }))
        .attr('d', d3.line().x(function (d) { return d[0]; }).y(function (d) { return d[1]; }))
        .attr('fill', 'none').attr('stroke', 'rgba(194,65,12,0.75)').attr('stroke-width', 1.8)
        .attr('stroke-dasharray', '5 4');
    }

    var best = st.best;
    if (best) {
      svg.append('circle').attr('cx', xs(best[0])).attr('cy', ys(best[1])).attr('r', 6.5)
        .attr('fill', '#0f6b63').attr('stroke', '#0f6b63').attr('stroke-width', 2.2);
      svg.append('text').attr('x', xs(best[0]) + 9).attr('y', ys(best[1]) - 8)
        .attr('font-size', 10.5).attr('fill', '#0f6b63').attr('font-weight', 700)
        .text('f = ' + num(st.bestF, 5));
    }

    var cap = document.getElementById('stepCaption');
    if (cap) {
      cap.textContent = isSA()
        ? '温度 T = ' + num(st.T, 3) + ' · 当前 f = ' + num(st.f, 5)
        : '第 ' + st.gen + ' 代 · 平均 f = ' + num(st.meanF, 4);
    }
    var tc = document.getElementById('trailCap');
    if (tc) tc.textContent = (st.points || []).length + ' 个采样点';
  }

  /* ---------------- 表格与图表 ---------------- */
  function renderTable() {
    var box = document.getElementById('tableWrap');
    var sa = isSA();
    var rows = state.result.steps.map(function (s, i) {
      return '<tr class="' + (i === state.step ? 'current' : '') + '" data-row="' + i + '">' +
        '<td>' + (sa ? s.level : s.gen) + '</td>' +
        '<td>' + (sa ? num(s.T, 3) : '—') + '</td>' +
        '<td>' + num(s.bestF, 5) + '</td>' +
        '<td>' + (sa ? num(s.f, 5) : num(s.meanF, 5)) + '</td>' +
        '<td>' + (sa ? (s.acceptRate === null ? '—' : Math.round(s.acceptRate * 100) + '%') : num(s.diversity, 3)) + '</td>' +
        '<td>' + num(s.best[0], 4) + '</td>' +
        '<td>' + num(s.best[1], 4) + '</td>' +
        '</tr>';
    }).join('');
    box.innerHTML = '<table class="data-table"><thead><tr><th>' + (sa ? '层' : '代') + '</th>' +
      '<th>' + (sa ? '温度' : '—') + '</th><th>最优 f</th><th>' + (sa ? '当前 f' : '平均 f') + '</th>' +
      '<th>' + (sa ? '接受率' : '多样性') + '</th><th>x_best</th><th>y_best</th></tr></thead><tbody>' + rows + '</tbody></table>';
    box.querySelectorAll('tr[data-row]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        stopPlay(); state.step = Number(tr.dataset.row); renderAll();
      });
    });
  }

  function renderConv() {
    var bestPts = [], meanPts = [];
    state.result.steps.forEach(function (s, i) {
      var xv = isSA() ? s.level : s.gen;
      if (s.bestF > 0) bestPts.push([xv, s.bestF]);
      if (!isSA() && s.meanF > 0) meanPts.push([xv, s.meanF]);
    });
    var series = [{ name: '最优值 f_best', color: C.accent, points: bestPts, width: 2.2 }];
    if (meanPts.length) series.push({ name: '种群平均 f', color: C.violet, points: meanPts, width: 1.6, dash: '5 3' });
    root.OptLab.chart.line(document.getElementById('conv'), {
      series: series, xLabel: isSA() ? '温度层 k' : '代数 g', yLabel: '函数值',
      height: 250, width: 520, logY: true,
      ariaLabel: '最优值随迭代下降的曲线'
    });
  }

  function renderCompare() {
    var rows = [
      { key: 'sa', name: '模拟退火', res: state.cmp && state.cmp.sa },
      { key: 'ga', name: '遗传算法', res: state.cmp && state.cmp.ga }
    ].map(function (o) {
      var r = o.res;
      if (!r) return '';
      var active = o.key === state.method;
      var gap = state.result && problem().optimum ? r.bestF - problem().optimumF : null;
      return '<tr' + (active ? ' style="background:rgba(194,65,12,0.05)"' : '') + '>' +
        '<td class="lft">' + o.name + (active ? ' <span class="pill">当前</span>' : '') + '</td>' +
        '<td>' + num(r.bestF, 5) + '</td>' +
        '<td>' + (gap === null ? '—' : num(gap, 3)) + '</td>' +
        '<td>' + r.evaluations + '</td>' +
        '<td>' + num(r.best[0], 4) + '</td>' +
        '<td>' + num(r.best[1], 4) + '</td></tr>';
    }).join('');
    document.getElementById('cmp').innerHTML = '<table class="data-table"><thead><tr>' +
      '<th style="text-align:left">算法</th><th>最优 f</th><th>与全局最优差</th><th>求值次数</th><th>x_best</th><th>y_best</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tiny muted" style="margin-top:8px">' +
      '两种算法都不使用梯度：模拟退火靠“以一定概率接受劣解”跳出局部极小，遗传算法靠种群并行搜索与交叉组合信息。' +
      '求值次数是最直接的成本指标——同样精度下它们通常比梯度法贵一到两个数量级。' +
      '</div>';
  }

  function renderExplain() {
    var st = cur();
    var badge = STATUS_TEXT[state.result.status] || [state.result.status, 'grey'];
    var p = problem();
    var html;
    if (isSA()) {
      html = '<div class="formula">P(接受) = 1（Δ ≤ 0）；P(接受) = exp(−Δ/T)（Δ &gt; 0）</div>' +
        '<p class="mt-1" style="font-size:13px">' +
        (st.level === 0
          ? '初始温度 T₀ = ' + num(st.T, 3) + '，从 (x, y) = (' + num(st.x, 4) + ', ' + num(st.y, 4) +
            ') 出发，初始最优值 ' + num(st.bestF, 6) + '。'
          : '第 ' + st.level + ' 层：温度降到 T = ' + num(st.T, 4) + '，本层接受率 ' + Math.round(st.acceptRate * 100) +
            '%，当前 f = ' + num(st.f, 6) + '，历史最优 f_best = ' + num(st.bestF, 6) +
            '。此时函数值变差 ' + num(st.T, 3) + ' 的候选解仍有 exp(−1) ≈ 0.368 的概率被接受，' +
            '这正是它能跳出局部极小的原因；温度继续降低后，这一概率迅速趋于 0。') + '</p>';
    } else {
      html = '<div class="formula">选择（锦标赛 k = ' + state.tournament + '）→ 交叉（p_c = ' + state.pc +
        '）→ 变异（p_m = ' + state.pm + '）→ 精英保留</div>' +
        '<p class="mt-1" style="font-size:13px">第 ' + st.gen + ' 代：种群 ' + state.popSize + ' 个个体，最优 f = ' +
        num(st.bestF, 6) + '，平均 f = ' + num(st.meanF, 6) + '，多样性（个体到中心的均方距离）' + num(st.diversity, 3) +
        '。多样性下降说明种群逐渐聚拢，此时主要靠变异跳出局部极小。</p>';
    }
    document.getElementById('explain').innerHTML = html +
      '<div class="flex-between mt-1"><span class="tiny muted">运行状态</span><span class="badge ' + badge[1] + '">' + badge[0] + '</span></div>' +
      '<div class="tiny muted" style="margin-top:6px">' + p.note + '</div>';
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
    var sa = isSA();
    document.getElementById('kpiBest').textContent = num(st.bestF, 6);
    document.getElementById('kpiCurLabel').textContent = sa ? '当前值 f' : '种群平均 f';
    document.getElementById('kpiCur').textContent = sa ? num(st.f, 6) : num(st.meanF, 6);
    document.getElementById('kpiStepLabel').textContent = sa ? '温度 T' : '代数 g';
    document.getElementById('kpiStep').textContent = sa ? num(st.T, 3) : st.gen;
    document.getElementById('kpiExtraLabel').textContent = sa ? '接受率' : '多样性';
    document.getElementById('kpiExtra').textContent = sa
      ? (st.acceptRate === null ? '—' : Math.round(st.acceptRate * 100) + '%')
      : num(st.diversity, 3);
    var badge = STATUS_TEXT[state.result.status] || [state.result.status, 'grey'];
    document.getElementById('statusBadge').innerHTML = '<span class="badge ' + badge[1] + '">' + badge[0] + '</span>' +
      ' <span class="tiny muted">共 ' + state.result.evaluations + ' 次函数求值</span>';
    document.getElementById('vizTitle').textContent = sa ? '采样点与当前最优' : '种群分布与当前最优';
    document.getElementById('legPoints').textContent = sa ? '本温度接受的采样点' : '本代种群个体';
  }

  /* ---------------- 保存与助教 ---------------- */
  function summaryText() {
    var r = state.result;
    var p = problem();
    var lines = [
      '目标函数：' + p.name + '，f(x, y) = ' + state.expr,
      '搜索范围：x ∈ [' + state.bx[0] + ', ' + state.bx[1] + ']，y ∈ [' + state.by[0] + ', ' + state.by[1] + ']，随机种子 ' + state.seed
    ];
    if (isSA()) {
      lines.push('模拟退火：T₀ = ' + state.T0 + '，降温系数 α = ' + state.cooling +
        '，每温度步数 L = ' + state.markov + '，终止温度 ' + state.Tmin + '，共 ' + r.steps.length + ' 层');
    } else {
      lines.push('遗传算法：种群 ' + state.popSize + '，进化 ' + state.generations + ' 代，交叉概率 ' + state.pc +
        '，变异概率 ' + state.pm + '，锦标赛规模 ' + state.tournament);
    }
    lines.push('函数求值：' + r.evaluations + ' 次');
    lines.push('结果：x* ≈ (' + num(r.best[0], 6) + ', ' + num(r.best[1], 6) + ')，f(x*) = ' + num(r.bestF, 8) +
      (p.optimum ? '，与已知最优值相差 ' + num(r.bestF - p.optimumF, 3) : ''));
    return lines.join('\n');
  }

  function saveRecord() {
    if (state.dirty || !state.result) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var r = state.result;
    var p = problem();
    var sa = isSA();
    var params = {
      problem: p.name, f: state.expr,
      bounds: 'x ∈ [' + state.bx[0] + ', ' + state.bx[1] + ']，y ∈ [' + state.by[0] + ', ' + state.by[1] + ']',
      seed: state.seed
    };
    if (sa) {
      params.T0 = state.T0; params.cooling = state.cooling;
      params.markov = state.markov; params.Tmin = state.Tmin;
    } else {
      params.popSize = state.popSize; params.generations = state.generations;
      params.pc = state.pc; params.pm = state.pm; params.tournament = state.tournament;
    }
    var rec = root.OptLab.store.addRecord({
      title: (sa ? '模拟退火' : '遗传算法') + ' · ' + p.name,
      lab: 'heur', labName: '启发式算法 · 模拟退火与遗传算法',
      method: (sa ? '模拟退火' : '遗传算法') + '（种子 ' + state.seed + '）',
      params: params,
      metrics: {
        x: r.best[0], y: r.best[1], bestF: r.bestF, evaluations: r.evaluations,
        iterations: r.steps.length - 1, seed: state.seed,
        gap: p.optimum ? r.bestF - p.optimumF : null, status: r.status
      },
      summary: summaryText(),
      series: {
        k: r.steps.map(function (s, i) { return sa ? s.level : s.gen; }),
        bestF: r.steps.map(function (s) { return s.bestF; }),
        meanF: r.steps.map(function (s) { return sa ? s.f : s.meanF; })
      }
    });
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function paramsSummary() {
    if (state.dirty) return { '状态': '参数尚未应用，请先重新求解' };
    var o = {
      '目标函数': state.expr,
      '搜索范围': 'x ∈ [' + state.bx[0] + ', ' + state.bx[1] + ']，y ∈ [' + state.by[0] + ', ' + state.by[1] + ']',
      '算法': isSA() ? '模拟退火' : '遗传算法',
      '随机种子': state.seed
    };
    if (isSA()) {
      o['初始温度 T₀'] = state.T0;
      o['降温系数 α'] = state.cooling;
    } else {
      o['种群规模'] = state.popSize;
      o['进化代数'] = state.generations;
    }
    return o;
  }

  /* ---------------- 交互 ---------------- */
  function toggleFields() {
    var p = problem();
    var cur2 = activePreset();
    document.getElementById('methodNote').textContent = isSA()
      ? '模拟退火：单点搜索，以 exp(−Δ/T) 的概率接受变差的解；实现简单，参数是“温度曲线”。'
      : '遗传算法：种群并行搜索，靠选择、交叉与变异逐代进化；参数是种群规模与交叉、变异概率。';
    document.getElementById('saBox').style.display = isSA() ? '' : 'none';
    document.getElementById('gaBox').style.display = isSA() ? 'none' : '';
    document.getElementById('seedBox').style.display = isSA() ? '' : 'none';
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

    var segMethod = document.querySelector('[data-seg="method"]');
    segMethod.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      var from = isSA() ? 'seedVal2' : 'seedVal';
      var to = isSA() ? 'seedVal' : 'seedVal2';
      document.getElementById(to).value = document.getElementById(from).value;
      state.method = b.getAttribute('data-value');
      segMethod.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      toggleFields();
      apply();
    });

    document.querySelectorAll('#presetBox [data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-preset'), p = null;
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) p = PRESETS[i];
        if (!p) return;
        state.presetId = id;
        state.expr = p.text;
        state.f = p.f;
        state.bx = p.bounds.x.slice();
        state.by = p.bounds.y.slice();
        document.getElementById('fExpr').value = p.text;
        document.getElementById('bx0').value = state.bx[0];
        document.getElementById('bx1').value = state.bx[1];
        document.getElementById('by0').value = state.by[0];
        document.getElementById('by1').value = state.by[1];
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
      var p = PRESETS[0];
      state.presetId = p.id;
      state.method = 'sa';
      state.expr = p.text; state.f = p.f;
      state.bx = p.bounds.x.slice(); state.by = p.bounds.y.slice();
      state.T0 = 5; state.cooling = 0.9; state.markov = 40; state.Tmin = 0.01;
      state.popSize = 40; state.generations = 60; state.pc = 0.9; state.pm = 0.2; state.tournament = 3;
      state.seed = 7;
      document.getElementById('fExpr').value = state.expr;
      document.getElementById('bx0').value = state.bx[0];
      document.getElementById('bx1').value = state.bx[1];
      document.getElementById('by0').value = state.by[0];
      document.getElementById('by1').value = state.by[1];
      document.getElementById('T0Val').value = state.T0;
      document.getElementById('coolVal').value = state.cooling;
      document.getElementById('markovVal').value = state.markov;
      document.getElementById('TminVal').value = state.Tmin;
      document.getElementById('popVal').value = state.popSize;
      document.getElementById('genVal').value = state.generations;
      document.getElementById('pcVal').value = state.pc;
      document.getElementById('pmVal').value = state.pm;
      document.getElementById('tourVal').value = state.tournament;
      document.getElementById('seedVal').value = state.seed;
      document.getElementById('seedVal2').value = state.seed;
      segMethod.querySelectorAll('button').forEach(function (x) {
        x.classList.toggle('active', x.dataset.value === 'sa');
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
    root.OptLab.assistant.setContext('heur', '启发式算法 · 模拟退火与遗传算法', paramsSummary);
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.heur = { render: render, destroy: stopPlay };
})(typeof window !== 'undefined' ? window : globalThis);
