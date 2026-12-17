/* ============================================================
 * 视图：支持向量机与 SMO（线性分类 / 核技巧三维视图）
 *
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var S = {
    tab: 'smo',
    data: [],
    seed: 20260419,
    preset: 'sep',
    C: 1,
    tol: 0.01,
    maxUpdates: 200,
    gamma: 1,
    model: null,
    step: 0,
    playing: false,
    timer: null,
    scene: null,
    kModel: null,
    kC: 4,
    kSeed: 7,
    custom: null,
    speed: 620
  };

  /* ---------------- CSV 上传 ---------------- */
  /** 解析 x,y,label 三列 CSV（可带表头）；返回 {ok, X, y, error, line} */
  function parseDatasetCSV(text) {
    var rows = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
    var X = [], y = [], pos = 0, first = true;
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i].trim()) continue;
      var r = U.parseCSV(rows[i])[0] || [];
      if (first && r.length === 3 && r.every(function (v) { return /[a-zA-Z一-龥]/.test(v); })) { first = false; continue; }
      first = false;
      var reason = r.length !== 3 ? '应有 x、y、label 三列' :
        r.some(function (v) { return !v.trim() || !Number.isFinite(Number(v)); }) ? '请填写完整的数值' :
        Math.abs(Number(r[2])) !== 1 ? 'label 应为 +1 或 −1' : '';
      if (reason) return { ok: false, error: '第 ' + (i+1) + ' 行：' + reason, line: i+1 };
      X.push([Number(r[0]), Number(r[1])]); y.push(Number(r[2])); if (Number(r[2]) > 0) pos++;
    }
    if (X.length < 6) return { ok: false, error: '至少需要 6 个样本' };
    if (pos === 0 || pos === y.length) return { ok: false, error: '两类样本都要出现，当前只有一类' };
    return { ok: true, X: X, y: y, n: y.length, pos: pos, neg: y.length - pos };
  }

  /* ---------------- 数据生成 ---------------- */
  function rng(seed) { return A.mulberry32(seed); }

  function gauss(r) {
    var u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function makeData(preset, seed) {
    var r = rng(seed || 1), pts = [], i;
    if (preset === 'sep') {
      for (i = 0; i < 22; i++) pts.push({ x: 1.55 + gauss(r) * 0.55, y: 1.5 + gauss(r) * 0.55, label: 1 });
      for (i = 0; i < 22; i++) pts.push({ x: -1.55 + gauss(r) * 0.55, y: -1.5 + gauss(r) * 0.55, label: -1 });
    } else if (preset === 'noise') {
      for (i = 0; i < 26; i++) pts.push({ x: 1.05 + gauss(r) * 0.85, y: 0.95 + gauss(r) * 0.85, label: 1 });
      for (i = 0; i < 26; i++) pts.push({ x: -1.05 + gauss(r) * 0.85, y: -0.95 + gauss(r) * 0.85, label: -1 });
    } else if (preset === 'circle') {
      for (i = 0; i < 26; i++) {
        var a1 = r() * Math.PI * 2, rr1 = 0.35 + r() * 0.55;
        pts.push({ x: Math.cos(a1) * rr1, y: Math.sin(a1) * rr1, label: 1 });
      }
      for (i = 0; i < 32; i++) {
        var a2 = r() * Math.PI * 2, rr2 = 1.85 + r() * 0.7;
        pts.push({ x: Math.cos(a2) * rr2, y: Math.sin(a2) * rr2, label: -1 });
      }
    } else {
      for (i = 0; i < 14; i++) {
        pts.push({ x: 1.35 + gauss(r) * 0.4, y: 1.35 + gauss(r) * 0.4, label: 1 });
        pts.push({ x: -1.35 + gauss(r) * 0.4, y: -1.35 + gauss(r) * 0.4, label: 1 });
        pts.push({ x: 1.35 + gauss(r) * 0.4, y: -1.35 + gauss(r) * 0.4, label: -1 });
        pts.push({ x: -1.35 + gauss(r) * 0.4, y: 1.35 + gauss(r) * 0.4, label: -1 });
      }
    }
    return pts;
  }

  var PRESET_NAME = { sep: '线性可分双簇', noise: '重叠双簇（软间隔）', circle: '同心圆（非线性）', xor: '异或四簇', custom: '自定义数据（CSV 上传）' };

  function shell() {
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 支持向量机</div>' +
      '<div class="lab-head"><div><h1>支持向量机与 SMO <span class="badge" style="background:rgba(29,78,216,.1);color:#1d4ed8">约束优化 · 二次规划</span></h1>' +
      '<p class="lab-desc">训练一个最大间隔分类器：SMO 每次只优化一对拉格朗日乘子，最终只有支持向量（α &gt; 0）决定超平面。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/svm/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +

      '<div class="lab-body"><aside class="panel ctrl-panel">' +
      '<div class="tiny" id="errBox" style="color:var(--danger);padding:0 0 6px" role="alert"></div>' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>实验设置</div>' +
      '<span class="badge" id="modeBadge">SMO</span></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">视图</div>' +
      '<div class="segmented" data-seg="tab">' +
      '<button data-value="smo" class="active" data-help="svm-tab-smo">二维分类</button>' +
      '<button data-value="kernel" data-help="svm-tab-kernel">核技巧 3D</button>' +
      '</div></div>' +

      '<div id="smoCtl">' +
      '<div class="ctrl-section"><div class="ctrl-section-title">数据集</div>' +
      '<select class="select" id="preset" aria-label="数据集"><option value="custom" disabled>自定义 CSV</option>' +
      ['sep', 'noise', 'circle', 'xor'].map(function (k) {
        return '<option value="' + k + '"' + (k === 'sep' ? ' selected' : '') + '>' + PRESET_NAME[k] + '</option>';
      }).join('') + '</select>' +
      '<div class="flex gap-6 mt-1"><button class="btn btn-ghost btn-xs" id="btnResample">重新采样</button>' +
      '<button class="btn btn-ghost btn-xs" id="btnTrain">重新训练</button>' +
      '<button class="btn btn-ghost btn-xs" id="btnUpload" data-help="svm-upload"><svg><use href="#i-download"/></svg>上传 CSV</button>' +
      '<input type="file" id="fileCsv" accept=".csv,text/csv" class="hidden">' +
      '</div>' +
      ui.field('随机种子', '<input class="input mono" id="seedVal" type="number" step="1" min="0" value="' + S.seed + '">', '决定数据集') +
      '<div class="tiny muted" id="dataInfo"></div></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">超参数</div>' +
      ui.field('惩罚参数 C', '<input class="input mono" id="cVal" data-help="svm-C" type="number" step="0.5" min="0.01" value="' + S.C + '">', '软间隔，修改后自动重训') +
      '<div class="input-row">' +
      ui.field('KKT 容差', '<input class="input mono" id="tolVal" type="number" step="0.001" min="0.0001" value="' + S.tol + '">') +
      ui.field('最大更新', '<input class="input mono" id="iterVal" data-help="svm-max" type="number" step="10" min="1" value="' + S.maxUpdates + '">') +
      '</div>' +
      ui.field('核函数', '<select class="select" aria-label="核函数" id="kernelType"><option value="linear">线性核 linear</option><option value="rbf">高斯核 RBF</option><option value="poly">多项式核 poly</option></select>') +
      '<div id="gammaWrap" class="hidden">' + ui.field('核参数 γ', '<input class="input mono" id="gammaVal" type="number" step="0.1" value="' + S.gamma + '">') + '</div>' +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">训练过程</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext">›</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block btn-sm mt-1" id="btnEnd">跳到收敛</button>' +
      '<div class="flex-between mt-1"><span class="tiny muted">乘子更新</span><span class="tiny mono" id="progress">0 / 0</span></div>' +
      ui.speedSlider(620) +
      '</div>' +
      '</div>' +

      '<div id="kernelCtl" class="hidden">' +
      '<div class="ctrl-section"><div class="ctrl-section-title">数据</div>' +
      '<p class="tiny muted" style="margin:0 0 8px">内圈为正类、外圈为负类，在二维中线性不可分。映射 φ(x)=(x₁, x₂, x₁²+x₂²) 后可用平面切开。</p>' +
      '<button class="btn btn-ghost btn-xs" id="btnKernelResample">重新采样</button></div>' +
      '<div class="ctrl-section"><div class="ctrl-section-title">超参数</div>' +
      ui.field('惩罚参数 C', '<input class="input mono" id="kCVal" type="number" step="1" min="0.1" value="' + S.kC + '">') +
      '</div>' +
      '<div class="ctrl-section"><div class="panel-sub" style="line-height:1.9">' +
      '<div>支持向量：<b id="kSV">—</b></div>' +
      '<div>训练准确率：<b id="kAcc">—</b></div>' +
      '<div>平面法向：<b id="kW">—</b></div>' +
      '</div></div>' +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">模型指标</div>' +
      '<div class="kpi-grid" style="grid-template-columns:1fr 1fr">' +
      '<div class="kpi"><div class="kpi-label">支持向量</div><div class="kpi-value brand" id="kpiSV">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">准确率</div><div class="kpi-value" id="kpiAcc">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">间隔 2/‖w‖</div><div class="kpi-value small" id="kpiMargin">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">更新次数</div><div class="kpi-value small" id="kpiIter">—</div></div>' +
      '</div></div>' +
      '</aside>' +

      '<section class="lab-main">' +
      '<div id="smoMain">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>决策边界与支持向量</div>' +
      '<span class="panel-sub" id="vizCap">—</span></div>' +
      '<div id="viz" class="chart-box"></div>' +
      '<div class="viz-legend">' +
      '<span><i style="background:#e2580f"></i>正类 y=+1</span>' +
      '<span><i style="background:#2b5fd9"></i>负类 y=−1</span>' +
      '<span><i style="background:#0f6b63"></i>决策边界 f(x)=0</span>' +
      '<span><i style="background:#b7791f"></i>间隔边界 f(x)=±1</span>' +
      '</div></div>' +
      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>当前乘子状态</div>' +
      '<span class="panel-sub" id="stepCap">—</span></div><div id="alphaBox"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>目标函数与精度</div>' +
      '<span class="panel-sub">随更新次数变化</span></div><div id="conv"></div></div>' +
      '</div></div>' +

      '<div id="kernelMain" class="hidden">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>特征空间中的分离平面</div>' +
      '<span class="panel-sub">拖动可旋转</span></div>' +
      '<canvas aria-label="升维样本和分离平面，拖动旋转，滚轮缩放" id="scene3d" style="width:100%;display:block;border-radius:10px;background:linear-gradient(180deg,#fbfaf7,#f4f1ea)"></canvas></div>' +
      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>切回二维：圆形的边界</div></div><div id="k2d" class="chart-box"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>为什么升维有效</div></div>' +
      '<p style="font-size:13px">原空间中正类在圆心附近、负类在外圈，任何直线都切不开。取映射</p>' +
      '<div class="formula">φ(x) = (x₁, x₂, x₁² + x₂²)</div>' +
      '<p style="font-size:13px;margin-top:10px">点被抬到一个旋转抛物面上，内圈点低、外圈点高，于是存在一个水平方向的平面把两类分开。该平面与原空间相交，投影回去就是一个圆。</p>' +
      '<p class="tiny muted" style="margin-bottom:0">核函数 K(x,z)=φ(x)ᵀφ(z) 让我们无需显式计算 φ 就能得到同样的分类器——这就是核技巧。</p>' +
      '</div></div></div>' +
      '</section></div></div>';
  }

  /* ---------------- 训练 ---------------- */
  function setError(msg, el) {
    var e = document.getElementById('errBox');
    if (e) e.textContent = msg || '';
    document.querySelectorAll('.ctrl-panel input').forEach(function (i) { i.classList.remove('input-invalid'); });
    if (el) el.classList.add('input-invalid');
  }

  /** 读取超参数输入框；非法时标红并返回 null */
  function readHyper() {
    var cEl = document.getElementById('cVal'), tEl = document.getElementById('tolVal'), mEl = document.getElementById('iterVal'), gEl = document.getElementById('gammaVal');
    var C = parseFloat(cEl.value), tol = parseFloat(tEl.value), max = parseInt(mEl.value, 10);
    var gamma = gEl ? parseFloat(gEl.value) : 1;
    if (!isFinite(C) || C <= 0) { setError('惩罚参数 C 必须为正数', cEl); return null; }
    if (!isFinite(tol) || tol <= 0) { setError('KKT 容差必须为正数', tEl); return null; }
    if (!isFinite(max) || max < 1) { setError('最大更新次数至少为 1', mEl); return null; }
    if (document.getElementById('kernelType').value !== 'linear' && (!isFinite(gamma) || gamma <= 0)) { setError('核参数 γ 必须为正数', gEl); return null; }
    setError('');
    return { C: C, tol: tol, max: max, gamma: gamma, kernel: { type: document.getElementById('kernelType').value, gamma: gamma, coef0: 1, degree: 2 } };
  }

  function train(jumpToEnd) {
    var hp = readHyper();
    stopPlay();
    if (!hp) { ui.setStale(true); return; }
    S.C = hp.C; S.tol = hp.tol; S.maxUpdates = hp.max; S.gamma = hp.gamma;
    try {
      S.model = A.smo({
        X: S.data.map(function (p) { return [p.x, p.y]; }), y: S.data.map(function (p) { return p.label; }),
        C: S.C, tol: S.tol, maxUpdates: S.maxUpdates, kernel: hp.kernel
      });
    } catch (e) { setError('训练失败：' + e.message); return; }
    ui.setStale(false);
    S.step = 0;
    // 直接看到结果是常见诉求：训练完成先停在末态；点"播放"会从 0 开始回放
    setStep(jumpToEnd === false ? 0 : S.model.steps.length);
    updateDataInfo();
  }

  function updateDataInfo() {
    var el = document.getElementById('dataInfo');
    if (!el) return;
    var pos = S.data.filter(function (p) { return p.label > 0; }).length;
    el.textContent = '当前数据：' + (S.preset === 'custom' ? '自定义 CSV' : PRESET_NAME[S.preset]) + '，' + S.data.length + ' 个样本（+1 类 ' + pos + '，−1 类 ' + (S.data.length - pos) + '）' +
      (S.preset === 'custom' ? '' : '，种子 ' + S.seed);
  }

  function snapshot(idx) {
    if (!S.model) return null;
    if (idx <= 0) {
      return { alpha: new Array(S.data.length).fill(0), b: 0, initial: true };
    }
    var st = S.model.steps[idx - 1];
    return st ? { alpha: st.alpha, b: st.b, step: st } : null;
  }

  /* ---------------- 决策值 ---------------- */
  function decisionAt(snap, x, y) {
    var kernel = S.model.kernel;
    var s = snap.b;
    for (var i = 0; i < S.data.length; i++) {
      if (snap.alpha[i] === 0) continue;
      s += snap.alpha[i] * S.data[i].label * A.kernelValue([S.data[i].x, S.data[i].y], [x, y], kernel);
    }
    return s;
  }

  function weightAt(snap) {
    var wx = 0, wy = 0;
    for (var i = 0; i < S.data.length; i++) {
      wx += snap.alpha[i] * S.data[i].label * S.data[i].x;
      wy += snap.alpha[i] * S.data[i].label * S.data[i].y;
    }
    return [wx, wy];
  }

  /**
   * 构造把"网格索引坐标"映射到屏幕像素的 path 生成器。
   * 直接对几何坐标做变换，避免用 <g scale()> 导致线宽被同比放大。
   */
  function makeContourPath(xs, ys, dom, nx, ny) {
    var stepX = (dom.x1 - dom.x0) / (nx - 1);
    var stepY = (dom.y1 - dom.y0) / (ny - 1);
    var proj = d3.geoTransform({
      point: function (x, y) {
        this.stream.point(xs(dom.x0 + x * stepX), ys(dom.y1 - y * stepY));
      }
    });
    return d3.geoPath(proj);
  }

  /* ---------------- 二维绘图 ---------------- */
  function domainOf() {
    var xs = S.data.map(function (p) { return p.x; });
    var ys = S.data.map(function (p) { return p.y; });
    var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
    var cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
    var half = Math.max(
      (Math.max.apply(null, xs) - Math.min.apply(null, xs)),
      (Math.max.apply(null, ys) - Math.min.apply(null, ys))
    ) / 2 * 1.45 + 0.3;
    return { x0: cx - half, x1: cx + half, y0: cy - half, y1: cy + half };
  }

  function renderSmo() {
    if (!S.model) return;
    var snap = snapshot(S.step);
    var dom = domainOf();
    var W = 840, H = 420;
    var m = { l: 48, r: 22, t: 20, b: 44 };
    var svg = root.OptLab.chart.svgIn(document.getElementById('viz'), W, H, '分类边界、样本与支持向量');
    if (!svg) return;

    var xs = d3.scaleLinear().domain([dom.x0, dom.x1]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain([dom.y0, dom.y1]).range([H - m.b, m.t]);

    var defs = svg.append('defs');
    var clipId = 'clip' + Math.random().toString(36).slice(2, 7);
    defs.append('clipPath').attr('id', clipId).append('rect')
      .attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);

    var xt = xs.ticks(8), yt = ys.ticks(6);
    svg.append('g').selectAll('line').data(yt).join('line')
      .attr('x1', m.l).attr('x2', W - m.r).attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); })
      .attr('stroke', C.grid);
    svg.append('g').selectAll('line').data(xt).join('line')
      .attr('y1', m.t).attr('y2', H - m.b).attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); })
      .attr('stroke', C.grid);
    // 零轴
    if (dom.y0 < 0 && dom.y1 > 0) {
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', ys(0)).attr('y2', ys(0))
        .attr('stroke', 'rgba(28,27,25,0.22)');
    }
    if (dom.x0 < 0 && dom.x1 > 0) {
      svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('x1', xs(0)).attr('x2', xs(0))
        .attr('stroke', 'rgba(28,27,25,0.22)');
    }

    var grid = svg.append('g').attr('clip-path', 'url(#' + clipId + ')');

    // 决策函数等高线
    if (!snap.initial) {
      var nx = 52, ny = 40;
      var vals = [];
      for (var j = 0; j < ny; j++) {
        var yy = dom.y1 - (dom.y1 - dom.y0) * j / (ny - 1);
        for (var i = 0; i < nx; i++) {
          var xx = dom.x0 + (dom.x1 - dom.x0) * i / (nx - 1);
          vals.push(decisionAt(snap, xx, yy));
        }
      }
      var cont = d3.contours().size([nx, ny]).thresholds([0, 1, -1])(vals);
      var path = makeContourPath(xs, ys, dom, nx, ny);

      // 正类区域淡色填充
      cont.forEach(function (c) {
        if (Math.abs(c.value - 0) < 1e-9) {
          grid.append('path').attr('d', path(c)).attr('fill', 'rgba(226,88,15,0.07)').attr('stroke', 'none');
        }
      });
      // 边界与间隔线
      cont.forEach(function (c) {
        var isZero = Math.abs(c.value) < 1e-9;
        grid.append('path').attr('d', path(c))
          .attr('fill', 'none')
          .attr('stroke', isZero ? '#0f6b63' : '#b7791f')
          .attr('stroke-width', isZero ? 2.2 : 1.2)
          .attr('stroke-dasharray', isZero ? null : '5 4')
          .attr('opacity', isZero ? 1 : 0.8);
      });
    }

    // 样本点
    S.data.forEach(function (p, idx) {
      var positive = p.label > 0;
      svg.append('circle').attr('cx', xs(p.x)).attr('cy', ys(p.y)).attr('r', 5)
        .attr('fill', positive ? '#e2580f' : '#2b5fd9')
        .attr('stroke', '#fff').attr('stroke-width', 1.5);
      var a = snap.alpha[idx] || 0;
      if (a > 1e-6) {
        svg.append('circle').attr('cx', xs(p.x)).attr('cy', ys(p.y))
          .attr('r', 8.5).attr('fill', 'none')
          .attr('stroke', '#b7791f').attr('stroke-width', 1.6)
          .attr('stroke-dasharray', '2 2');
      }
    });

    // 坐标轴
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('g').selectAll('text').data(xt).join('text')
      .attr('x', function (d) { return xs(d); }).attr('y', H - m.b + 17).attr('text-anchor', 'middle')
      .attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(yt).join('text')
      .attr('x', m.l - 8).attr('y', function (d) { return ys(d); }).attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle').attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return d3.format('~g')(d); });

    var cap = document.getElementById('vizCap');
    if (cap) {
      cap.textContent = snap.initial ? '尚未开始训练：所有 α = 0'
        : '第 ' + S.step + ' 次更新 · 支持向量 ' + (snap.step ? snap.step.svCount : 0) + ' 个';
    }
    renderAlpha(snap);
    updateKpi(snap);
  }

  function renderAlpha(snap) {
    var box = document.getElementById('alphaBox');
    if (snap.initial) {
      box.innerHTML = '<div class="note-inline">初始时所有乘子 α<sub>i</sub> = 0，模型还没有形成判别边界。点击「单步」开始第一次乘子更新。</div>';
      document.getElementById('stepCap').textContent = '初始状态';
      return;
    }
    var st = snap.step;
    var rows = S.data.map(function (p, i) {
      var a = snap.alpha[i];
      if (a <= 1e-6 && i !== st.i && i !== st.j) return '';
      return '<tr class="' + (i === st.i || i === st.j ? 'current' : '') + '">' +
        '<td>#' + i + '</td><td>' + U.fmt(p.x, 2) + '</td><td>' + U.fmt(p.y, 2) + '</td>' +
        '<td>' + (p.label > 0 ? '+1' : '−1') + '</td><td>' + U.fmt(a, 4) + '</td></tr>';
    }).join('');
    box.innerHTML = '<table class="data-table"><thead><tr><th>样本</th><th>x₁</th><th>x₂</th><th>y</th><th>α</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="5" class="txt">暂无支持向量</td></tr>') + '</tbody></table>' +
      '<div class="tiny muted" style="margin-top:8px">本次更新：α<sub>' + st.i + '</sub> → ' + U.fmt(st.alphaI, 4) +
      '，α<sub>' + st.j + '</sub> → ' + U.fmt(st.alphaJ, 4) + '，b = ' + U.fmt(st.b, 4) + '</div>';
    document.getElementById('stepCap').textContent = '第 ' + st.iteration + ' 次更新';
  }

  function updateKpi(snap) {
    var sv = 0;
    for (var i = 0; i < S.data.length; i++) if ((snap.alpha[i] || 0) > 1e-6) sv++;
    document.getElementById('kpiSV').textContent = sv;
    document.getElementById('kpiAcc').textContent = snap.initial ? '—' : (snap.step ? (snap.step.accuracy * 100).toFixed(1) + '%' : '—');
    var w = weightAt(snap);
    var norm = Math.hypot(w[0], w[1]);
    document.getElementById('kpiMargin').textContent = norm > 1e-9 ? U.fmt(2 / norm, 3) : '—';
    document.getElementById('kpiIter').textContent = S.model.iterations;

    // 收敛曲线：对偶目标函数值（单调不减）
    var pts = [[0, 0]].concat(S.model.steps.map(function (s) { return [s.iteration, s.objective]; }));
    root.OptLab.chart.line(document.getElementById('conv'), {
      series: [{ name: '对偶目标值', color: C.curve, points: pts, width: 2, area: true }],
      xLabel: '乘子更新次数', yLabel: 'W(α)', height: 210, width: 500, legend: false
    });
  }

  /* ---------------- 核技巧 ---------------- */
  function renderKernel() {
    var pts = S.kData || makeData('circle', S.kSeed);
    S.kData = pts;
    var X = pts.map(function (p) { return [p.x, p.y]; });
    var y = pts.map(function (p) { return p.label; });
    var X3 = pts.map(function (p) { return [p.x, p.y, p.x * p.x + p.y * p.y]; });

    var m = A.smo({ X: X3, y: y, C: S.kC, tol: 0.01, maxUpdates: 400, kernel: { type: 'linear' } });
    S.kModel = m;

    var plane = { w: m.w, b: m.b };
    if (S.scene) {
      S.scene.setData({
        points: pts.map(function (p, i) { return { p: [p.x, p.y, p.x * p.x + p.y * p.y], label: p.label }; }),
        plane: plane.w && Math.hypot(plane.w[0], plane.w[1], plane.w[2]) > 1e-6 ? plane : null
      });
    }

    document.getElementById('kpiSV').textContent = m.supportVectors.length;
    document.getElementById('kpiAcc').textContent = (m.accuracy * 100).toFixed(1) + '%';
    document.getElementById('kpiMargin').textContent = '—';
    document.getElementById('kpiIter').textContent = m.iterations;

    document.getElementById('kSV').textContent = m.supportVectors.length + ' / ' + pts.length;
    document.getElementById('kAcc').textContent = (m.accuracy * 100).toFixed(1) + '%';
    document.getElementById('kW').textContent = m.w ? '[' + m.w.map(function (v) { return U.fmt(v, 2); }).join(', ') + ']' : '—';

    // 2D 边界
    var dom = { x0: -3, x1: 3, y0: -3, y1: 3 };
    var W = 460, H = 340, mm = { l: 40, r: 16, t: 16, b: 34 };
    var svg = root.OptLab.chart.svgIn(document.getElementById('k2d'), W, H, '同心圆分类边界');
    var xs = d3.scaleLinear().domain([dom.x0, dom.x1]).range([mm.l, W - mm.r]);
    var ys = d3.scaleLinear().domain([dom.y0, dom.y1]).range([H - mm.b, mm.t]);
    var xt = xs.ticks(6), yt = ys.ticks(5);
    svg.append('g').selectAll('line').data(yt).join('line')
      .attr('x1', mm.l).attr('x2', W - mm.r).attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); })
      .attr('stroke', C.grid);
    svg.append('g').selectAll('line').data(xt).join('line')
      .attr('y1', mm.t).attr('y2', H - mm.b).attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); })
      .attr('stroke', C.grid);

    var w = m.w || [0, 0, 0];
    // 用等高线绘制圆形边界更稳妥
    var nx = 70, ny = 60, vals = [];
    for (var j = 0; j < ny; j++) {
      var yy = dom.y1 - (dom.y1 - dom.y0) * j / (ny - 1);
      for (var k = 0; k < nx; k++) {
        var xx = dom.x0 + (dom.x1 - dom.x0) * k / (nx - 1);
        vals.push(w[0] * xx + w[1] * yy + w[2] * (xx * xx + yy * yy) + m.b);
      }
    }
    var cont = d3.contours().size([nx, ny]).thresholds([0])(vals);
    var path2 = makeContourPath(xs, ys, dom, nx, ny);
    cont.forEach(function (c) {
      svg.append('path').attr('d', path2(c)).attr('fill', 'rgba(226,88,15,0.06)')
        .attr('stroke', '#0f6b63').attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    });

    pts.forEach(function (p) {
      svg.append('circle').attr('cx', xs(p.x)).attr('cy', ys(p.y)).attr('r', 4)
        .attr('fill', p.label > 0 ? '#e2580f' : '#2b5fd9').attr('stroke', '#fff').attr('stroke-width', 1.3);
    });
    svg.append('g').selectAll('text').data(xt).join('text')
      .attr('x', function (d) { return xs(d); }).attr('y', H - mm.b + 15).attr('text-anchor', 'middle')
      .attr('font-size', 9.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(yt).join('text')
      .attr('x', mm.l - 6).attr('y', function (d) { return ys(d); }).attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle').attr('font-size', 9.5).attr('fill', C.muted)
      .text(function (d) { return d3.format('~g')(d); });
  }

  /* ---------------- 保存 ---------------- */
  function summaryText() {
    var m = S.model;
    if (!m) return '';
    return [
      '数据集：' + (S.preset === 'custom' ? '自定义 CSV（' + (S.custom && S.custom.name) + '）' : PRESET_NAME[S.preset]) + '（' + S.data.length + ' 个样本，种子 ' + S.seed + '）',
      '核函数：' + (m.kernel.type || 'linear') + (m.kernel.type === 'rbf' ? '，γ = ' + m.kernel.gamma : ''),
      '参数：C = ' + S.C + '，容差 = ' + S.tol + '，最大更新 = ' + S.maxUpdates,
      '更新次数：' + m.iterations + '，支持向量：' + m.supportVectors.length + ' 个',
      '训练准确率：' + (m.accuracy * 100).toFixed(2) + '%',
      '对偶目标值：' + U.fmt(m.dualObjective, 6),
      m.w ? '权重向量：w = [' + m.w.map(function (v) { return U.fmt(v, 4); }).join(', ') + ']，b = ' + U.fmt(m.b, 4) : ''
    ].filter(Boolean).join('\n');
  }

  function saveRecord() {
    if (!S.model) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var m = S.model;
    var rec;
    if (S.tab === 'kernel') {
      // 核技巧视图：记录三维升维实验本身，而不是二维 SMO 模型
      var km = S.kModel, pts = S.kData || [];
      rec = root.OptLab.store.addRecord({
        title: '核技巧 · 同心圆升维（φ(x) = (x₁, x₂, x₁²+x₂²)）', lab: 'svm', labName: '支持向量机与 SMO', method: '核技巧（线性核，三维特征）',
        params: { preset: 'kernel3d', C: S.kC, seed: S.kSeed, sampleCount: pts.length },
        metrics: { accuracy: km.accuracy, supportVectors: km.supportVectors.length, iterations: km.iterations, b: km.b },
        summary: '映射 φ(x) = (x₁, x₂, x₁²+x₂²) 后用线性核 SMO 求解。\n惩罚参数 C = ' + S.kC + '，样本 ' + pts.length + ' 个，种子 ' + S.kSeed +
          '\n支持向量 ' + km.supportVectors.length + ' 个，训练准确率 ' + (km.accuracy * 100).toFixed(2) + '%\n平面法向量 w = [' + (km.w || []).map(function (v) { return U.fmt(v, 4); }).join(', ') + ']，b = ' + U.fmt(km.b, 4),
        series: null
      });
    } else {
      rec = root.OptLab.store.addRecord({
        title: 'SMO · ' + (S.preset === 'custom' ? '自定义 CSV' : PRESET_NAME[S.preset]),
        lab: 'svm', labName: '支持向量机与 SMO', method: 'SMO（' + (m.kernel.type || 'linear') + ' 核）',
        params: { preset: S.preset, source: S.preset === 'custom' ? 'custom' : 'builtin', seed: S.preset === 'custom' ? null : S.seed, sampleCount: S.data.length, C: S.C, tol: S.tol, maxUpdates: S.maxUpdates, kernel: m.kernel },
        metrics: { accuracy: m.accuracy, supportVectors: m.supportVectors.length, iterations: m.iterations, b: m.b, converged: m.converged },
        summary: summaryText() + (m.converged ? '' : '\n注意：达到最大更新次数仍未满足 KKT 条件（未收敛）。'),
        series: { k: m.steps.map(function (s) { return s.iteration; }), acc: m.steps.map(function (s) { return s.accuracy; }) }
      });
    }
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function paramsSummary() {
    if (S.tab === 'kernel') return { '实验': '核技巧三维视图', '惩罚参数 C': S.kC, '随机种子': S.kSeed };
    return { '数据集': S.preset === 'custom' ? '自定义 CSV' : PRESET_NAME[S.preset], '样本数': S.data.length, '惩罚参数 C': S.C, '核函数': S.model ? S.model.kernel.type : 'linear', '最大更新': S.maxUpdates };
  }

  /* ---------------- 交互 ---------------- */
  function stopPlay() {
    S.playing = false;
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    var b = document.getElementById('btnPlay');
    if (b) b.innerHTML = '<svg><use href="#i-play"/></svg>播放';
  }

  function setStep(k) {
    var last = S.model ? S.model.steps.length : 0;
    S.step = Math.max(0, Math.min(k, last));
    renderSmo();
    var conv = S.model && S.model.converged;
    var atEnd = S.step >= last;
    document.getElementById('progress').textContent = '第 ' + S.step + ' 次更新 / 共 ' + last + ' 次' +
      (atEnd && last ? (conv ? ' · 已收敛' : ' · 未收敛') : '');
    document.getElementById('btnPrev').disabled = S.step <= 0;
    document.getElementById('btnNext').disabled = atEnd;
    document.getElementById('btnStep').disabled = atEnd;
    var end = document.getElementById('btnEnd');
    if (end) end.textContent = conv ? '跳到收敛' : '跳到末尾（未收敛）';
    var cap = document.getElementById('vizCap');
    if (cap && atEnd && last && !conv) {
      cap.textContent += '；达到最大更新 ' + S.maxUpdates + ' 次仍未满足 KKT（容差 ' + S.tol + '），可增大"最大更新"或调整 C';
    }
  }

  function bind() {
    var speedCtl = ui.bindSpeed(document.querySelector('.ctrl-panel'), function (v) {
      S.speed = v;
      if (S.playing) { clearInterval(S.timer); S.timer = setInterval(step, v); }
    });
    function step() {
      if (S.step >= S.model.steps.length) { stopPlay(); return; }
      setStep(S.step + 1);
    }
    var seg = document.querySelector('[data-seg="tab"]');
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      S.tab = b.dataset.value;
      seg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      document.getElementById('smoCtl').classList.toggle('hidden', S.tab !== 'smo');
      document.getElementById('kernelCtl').classList.toggle('hidden', S.tab !== 'kernel');
      document.getElementById('smoMain').classList.toggle('hidden', S.tab !== 'smo');
      document.getElementById('kernelMain').classList.toggle('hidden', S.tab !== 'kernel');
      document.getElementById('modeBadge').textContent = S.tab === 'smo' ? 'SMO' : '核技巧';
      root.OptLab.assistant.setContext('svm', S.tab === 'smo' ? 'SVM · SMO 训练' : 'SVM · 核技巧三维视图', paramsSummary);
      if (S.tab === 'kernel') {
        stopPlay();
        if (!S.scene) S.scene = root.OptLab.scene3d.create(document.getElementById('scene3d'), { height: 400 });
        S.scene.resume();
        S.scene.resize();
        refreshKernel();
      } else {
        if (S.scene) S.scene.pause();
        if (readHyper()) { ui.setStale(false); setStep(S.step); }
        else ui.setStale(true);
      }
    });

    function refreshKernel() {
      var el = document.getElementById('kCVal');
      var valid = Number(el.value) > 0 && Number.isFinite(Number(el.value));
      ui.setStale(!valid);
      setError(valid ? '' : '惩罚参数 C 必须为正数', valid ? null : el);
      if (!valid) return;
      S.kC = Number(el.value);
      renderKernel();
    }

    function usePreset(name, seed) {
      S.preset = name; S.seed = seed; S.custom = null;
      S.data = makeData(name, seed);
      var sv = document.getElementById('seedVal');
      if (sv) sv.value = seed;
      document.getElementById('preset').value = name;
      train();
    }
    document.getElementById('preset').addEventListener('change', function () {
      if (this.value === 'custom') { document.getElementById('fileCsv').click(); return; }
      if (!readHyper()) { this.value = S.preset; return; }
      usePreset(this.value, S.seed);
    });
    document.getElementById('seedVal').addEventListener('change', function () {
      if (S.preset === 'custom') return;
      var v = parseInt(this.value, 10);
      if (!isFinite(v) || v < 0) { setError('随机种子应为非负整数', this); return; }
      setError('');
      usePreset(S.preset, v);
    });
    document.getElementById('btnResample').addEventListener('click', function () {
      if (S.preset === 'custom') { ui.toast('自定义数据集不能重新采样，可重新上传 CSV', ''); return; }
      if (!readHyper()) return;
      usePreset(S.preset, Math.floor(Math.random() * 1e6));
      ui.toast('已重新采样 ' + S.data.length + ' 个样本（种子 ' + S.seed + '）');
    });
    document.getElementById('btnTrain').addEventListener('click', function () { train(false); });
    // 超参数即时生效：改动即重训，界面始终与模型一致
    ['cVal', 'tolVal', 'iterVal', 'gammaVal'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('change', function () { train(); });
    });
    document.getElementById('kernelType').addEventListener('change', function () {
      document.getElementById('gammaWrap').classList.toggle('hidden', this.value === 'linear');
      train();
    });
    document.getElementById('btnUpload').addEventListener('click', function () { document.getElementById('fileCsv').click(); });
    document.getElementById('fileCsv').addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) { this.value = ''; document.getElementById('preset').value = S.preset === 'custom' ? 'sep' : S.preset; return; }
      var input = this;
      U.readFileText(file, function (err, text) {
        if (!input.isConnected) return;
        if (err) { setError(err.message); return; }
        var r = parseDatasetCSV(text);
        if (!r.ok) {
          setError('CSV 无法使用：' + r.error);
          return;
        }
        if (!readHyper()) return;
        document.getElementById('preset').value = 'custom';
        S.preset = 'custom'; S.custom = { X: r.X, y: r.y, name: file.name };
        S.data = r.X.map(function (p, i) { return { x: p[0], y: p[1], label: r.y[i] }; });
        train();
        ui.toast('已载入 ' + file.name + '：' + r.n + ' 个样本', 'ok');
      });
      this.value = '';
    });

    document.getElementById('btnStep').addEventListener('click', function () { stopPlay(); setStep(S.step + 1); });
    document.getElementById('btnNext').addEventListener('click', function () { stopPlay(); setStep(S.step + 1); });
    document.getElementById('btnPrev').addEventListener('click', function () { stopPlay(); setStep(S.step - 1); });
    document.getElementById('btnEnd').addEventListener('click', function () { stopPlay(); setStep(S.model.steps.length); });
    document.getElementById('btnPlay').addEventListener('click', function () {
      if (S.playing) { stopPlay(); return; }
      if (S.step >= S.model.steps.length) S.step = 0;
      S.playing = true;
      this.innerHTML = '<svg><use href="#i-pause"/></svg>暂停';
      S.timer = setInterval(step, speedCtl.value());
    });

    document.getElementById('btnKernelResample').addEventListener('click', function () {
      S.kSeed = Math.floor(Math.random() * 1e6);
      S.kData = makeData('circle', S.kSeed);
      refreshKernel();
    });
    document.getElementById('kCVal').addEventListener('change', function () {
      refreshKernel();
    });

    document.getElementById('btnSave').addEventListener('click', saveRecord);
    document.getElementById('btnNote').addEventListener('click', function () {
      var rec = saveRecord();
      if (rec) root.OptLab.app.openNoteDraft(rec);
    });
  }

  function render(el, params) {
    stopPlay();
    S.tab = 'smo';
    S.preset = 'sep'; S.custom = null;
    S.seed = 20260419;
    S.data = makeData('sep', S.seed);
    S.kData = makeData('circle', S.kSeed);
    S.scene = null;
    S.C = 1; S.tol = 0.01; S.maxUpdates = 200;
    el.innerHTML = shell();
    bind();
    S.C = 1; S.tol = 0.01; S.maxUpdates = 200;
    train();
    root.OptLab.assistant.setContext('svm', '支持向量机与 SMO', paramsSummary);
    if (params && params.tab === 'kernel') {
      var btn = document.querySelector('[data-seg="tab"] button[data-value="kernel"]');
      if (btn) btn.click();
    }
  }

  function destroy() {
    stopPlay();
    if (S.scene) { S.scene.destroy(); S.scene = null; }
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.svm = { render: render, destroy: destroy };
})(typeof window !== 'undefined' ? window : globalThis);
