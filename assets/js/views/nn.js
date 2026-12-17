/* ============================================================
 * 视图：神经网络优化（反向传播 + 一阶优化器对比）
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var OPT_NAME = { sgd: 'SGD', momentum: 'Momentum', rmsprop: 'RMSprop', adam: 'Adam' };
  var OPT_COLOR = { sgd: '#918a7e', momentum: '#1d4ed8', rmsprop: '#0f6b63', adam: '#c2410c' };

  var PRESETS = {
    sin: { name: '正弦曲线 sin(x)', f: function (x) { return Math.sin(x); }, range: [-3.2, 3.2] },
    damp: { name: '衰减振荡 e^(−x²/6)·sin(2x)', f: function (x) { return Math.exp(-x * x / 6) * Math.sin(2 * x); }, range: [-3.2, 3.2] },
    abs: { name: '绝对值 |x| − 1', f: function (x) { return Math.abs(x) - 1; }, range: [-3, 3] },
    step: { name: '阶跃 tanh(4x)', f: function (x) { return Math.tanh(4 * x); }, range: [-3, 3] },
    custom: { name: '自定义曲线（在下方输入）', f: null, range: [-3.2, 3.2] }
  };

  var NET_PRESETS = {
    small: { name: '1–8–4–1（小）', layers: [1, 8, 4, 1], acts: ['tanh', 'tanh'] },
    mid: { name: '1–16–16–1（中）', layers: [1, 16, 16, 1], acts: ['tanh', 'tanh'] },
    wide: { name: '1–32–16–1（宽）', layers: [1, 32, 16, 1], acts: ['tanh', 'tanh'] }
  };

  var S = {
    preset: 'sin', net: 'mid', act: 'tanh', optimizer: 'adam', compare: true,
    lr: 0.03, epochs: 500, sched: 'cosine', loss: 'mse',
    data: [], models: {}, model: null, frame: 0, playing: false, timer: null, trainTimer: null, seed: 42,
    expr: 'sin(x) + 0.3*sin(3*x)', targetFn: null
  };

  function buildData() {
    var p = PRESETS[S.preset];
    var fn = p.f;
    if (!fn) {
      // 自定义曲线：表达式只用变量 x，编译失败或采样点无定义时明确报错
      var g = root.OptLab.expr.compile(S.expr);
      fn = function (x) { return g({ x: x }); };
    }
    S.targetFn = fn;
    var arr = [];
    for (var i = 0; i < 48; i++) {
      var x = p.range[0] + (p.range[1] - p.range[0]) * i / 47;
      var y = fn(x);
      if (!Number.isFinite(y)) throw new Error('采样点 x = ' + U.fmt(x, 4) + ' 处无有限函数值，请检查定义域');
      arr.push({ x: x, y: y });
    }
    return arr;
  }

  /** 目标曲线的可读名称：自定义时带上表达式，便于记录与笔记追溯 */
  function targetName() {
    return S.preset === 'custom' ? '自定义曲线 y = ' + S.expr : PRESETS[S.preset].name;
  }

  function shell() {
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 神经网络优化</div>' +
      '<div class="lab-head"><div><h1>神经网络优化 <span class="badge" style="background:rgba(190,18,60,.1);color:#be123c">深度学习</span></h1>' +
      '<p class="lab-desc">用一个小型全连接网络拟合曲线。网络结构与初始权重完全相同，只更换优化器，观察损失下降的差异。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/nn/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +

      '<div class="lab-body"><aside class="panel ctrl-panel">' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>实验设置</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnReset">重置</button></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">数据</div>' +
      ui.field('目标曲线', '<select class="select" id="preset">' + Object.keys(PRESETS).map(function (k) {
        return '<option value="' + k + '"' + (k === S.preset ? ' selected' : '') + '>' + PRESETS[k].name + '</option>';
      }).join('') + '</select>') +
      '<div id="customWrap" style="display:' + (S.preset === 'custom' ? '' : 'none') + ';margin-top:8px">' +
      ui.field('y(x)', '<input class="input mono" id="customExpr" data-help="nn-expr" value="' + U.esc(S.expr) + '" spellcheck="false">') +
      '<p class="tiny muted" style="margin:4px 0 0">变量用 <code>x</code>，支持 sin/cos/exp/sqrt 等；改完点「开始训练」。</p>' +
      '</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnResample">加噪（固定种子）</button></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">网络结构</div>' +
      ui.field('隐藏层', '<select class="select" id="netSel">' + Object.keys(NET_PRESETS).map(function (k) {
        return '<option value="' + k + '"' + (k === S.net ? ' selected' : '') + '>' + NET_PRESETS[k].name + '</option>';
      }).join('') + '</select>') +
      ui.field('激活函数', '<select class="select" id="actSel">' +
      '<option value="tanh">tanh</option><option value="relu">ReLU</option><option value="sigmoid">sigmoid</option></select>') +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">优化器</div>' +
      ui.field('优化器', '<select class="select" id="optSel" data-help="nn-opt">' +
      Object.keys(OPT_NAME).map(function (k) {
        return '<option value="' + k + '"' + (k === S.optimizer ? ' selected' : '') + '>' + OPT_NAME[k] + '</option>';
      }).join('') + '</select>', '主曲线') +
      '<label class="switch" style="margin-bottom:10px"><input type="checkbox" id="cmpChk"' + (S.compare ? ' checked' : '') + '>' +
      '<span class="track"></span><span>训练四种优化器并对比</span></label>' +
      ui.field('学习率 η', '<input class="input mono" id="lrVal" data-help="nn-lr" type="number" step="any" min="0" value="' + S.lr + '">', '修改后点"开始训练"') +
      ui.field('学习率调度', '<select class="select" id="schedSel">' +
      '<option value="constant">恒定</option><option value="step">阶梯下降</option>' +
      '<option value="exp">指数衰减</option><option value="cosine" selected>余弦退火</option></select>') +
      ui.field('训练轮数', '<input class="input mono" id="epochVal" type="number" step="1" min="50" max="5000" value="' + S.epochs + '">', '50～5000') +
      '<button class="btn btn-dark btn-block" id="btnTrain" data-help="nn-train">开始训练</button>' +
      '<div class="tiny" id="trainHint" role="status" style="color:var(--muted-2);margin-top:6px"></div>' +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">训练回放</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev" aria-label="上一帧">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext" aria-label="下一帧">›</button>' +
      '</div>' +
      '<div class="flex-between mt-1"><span class="tiny muted">epoch</span><span class="tiny mono" id="progress">0 / 0</span></div>' +
      '<input type="range" id="replay" min="0" max="0" step="1" value="0" aria-label="训练回放进度">' +
      ui.speedSlider(120) +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">结果</div>' +
      '<div class="kpi-grid" style="grid-template-columns:1fr 1fr">' +
      '<div class="kpi"><div class="kpi-label">最终损失</div><div class="kpi-value brand" id="kpiLoss">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">参数量</div><div class="kpi-value" id="kpiParams">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">当前 epoch</div><div class="kpi-value small" id="kpiEpoch">—</div></div>' +
      '<div class="kpi"><div class="kpi-label">当前 η</div><div class="kpi-value small" id="kpiLr">—</div></div>' +
      '</div></div>' +
      '</aside>' +

      '<section class="lab-main">' +
      '<div id="trainStatus" class="stale-bar hidden"></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>拟合效果</div>' +
      '<span class="panel-sub" id="fitCap">—</span></div><div id="fit" class="chart-box"></div>' +
      '<div class="viz-legend"><span><i style="background:#1c1b19"></i>真实函数</span>' +
      '<span><i style="background:#c2410c"></i>网络输出</span>' +
      '<span><i style="background:#2b5fd9"></i>训练样本</span></div></div>' +

      '<div class="split-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>损失曲线</div>' +
      '<span class="panel-sub">对数纵轴，悬停查看数值</span></div><div id="loss" class="chart-box"></div></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>优化器对比</div>' +
      '<span class="panel-sub">相同初始化</span></div><div id="cmpBox"></div></div>' +
      '</div>' +

      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>反向传播在算什么</div></div>' +
      '<div class="split-2 even" style="align-items:start">' +
      '<div><div class="formula">δ<sup>(L)</sup> = ∂L/∂ŷ ⊙ σ′(z<sup>(L)</sup>)<br>δ<sup>(l)</sup> = (W<sup>(l+1)</sup>)ᵀδ<sup>(l+1)</sup> ⊙ σ′(z<sup>(l)</sup>)<br>∂L/∂W<sup>(l)</sup> = δ<sup>(l)</sup>(a<sup>(l−1)</sup>)ᵀ</div>' +
      '<p class="tiny muted" style="margin-top:8px">误差从输出层逐层回传，每层的梯度由"上一层激活值 × 本层误差"构成。</p></div>' +
      '<div><div class="formula" id="updateFormula">θ ← θ − η·m̂/(√v̂+ε)　（Adam）</div>' +
      '<p class="tiny muted" style="margin-top:8px" id="updateNote">Adam 同时使用一阶动量与二阶矩估计，并对偏差做修正，因此前期步长不会被初始化偏差拖慢。</p></div>' +
      '</div></div>' +
      '</section></div></div>';
  }

  function stopPlay() {
    S.playing = false;
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    var b = document.getElementById('btnPlay');
    if (b) b.innerHTML = '<svg><use href="#i-play"/></svg>播放';
  }

  // 输入一旦变化就取消未完成的计算，旧图仅供对照，不能保存或回放。
  function invalidate(message, busy) {
    clearTimeout(S.trainTimer);
    stopPlay();
    S.model = null;
    S.models = {};
    var status = document.getElementById('trainStatus');
    status.textContent = message;
    status.classList.remove('hidden');
    status.parentNode.classList.add('stale');
    document.getElementById('trainHint').textContent = message;
    document.getElementById('btnTrain').disabled = !!busy;
    ['btnSave', 'btnNote', 'btnPlay', 'btnStep', 'btnPrev', 'btnNext', 'replay'].forEach(function (id) {
      document.getElementById(id).disabled = true;
    });
  }

  function train() {
    var lrEl = document.getElementById('lrVal'), epEl = document.getElementById('epochVal');
    var lr = Number(lrEl.value), ep = Number(epEl.value);
    var badLr = !isFinite(lr) || lr <= 0;
    var badEp = !Number.isInteger(ep) || ep < 50 || ep > 5000;
    lrEl.classList.toggle('input-invalid', badLr);
    epEl.classList.toggle('input-invalid', badEp);
    lrEl.setAttribute('aria-invalid', String(badLr));
    epEl.setAttribute('aria-invalid', String(badEp));
    if (badLr || badEp) {
      invalidate('未训练，请填写正学习率及 50～5000 之间的整数轮数。');
      (badLr ? lrEl : epEl).focus();
      return;
    }
    invalidate('训练中，请稍候…', true);
    S.lr = lr; S.epochs = ep;
    try {
      S.data = buildData();
    } catch (e) {
      invalidate('目标曲线无法计算：' + e.message);
      return;
    }
    if (S.noise) {
      var r = A.mulberry32(9);
      S.data = S.data.map(function (d) { return { x: d.x, y: d.y + (r() - 0.5) * 0.12 }; });
    }
    var X = S.data.map(function (d) { return [d.x]; });
    var Y = S.data.map(function (d) { return [d.y]; });
    var net = NET_PRESETS[S.net];
    var acts = [S.act, S.act];

    var list = S.compare ? ['sgd', 'momentum', 'rmsprop', 'adam'] : [S.optimizer];
    var t0 = performance.now();
    var models = {}, index = 0, job;
    var hint = document.getElementById('trainHint');
    var status = document.getElementById('trainStatus');
    var lastProgress = 0;

    function advance() {
      var until = performance.now() + 16;
      while (index < list.length) {
        var opt = list[index];
        if (!job) job = A.trainMLPSteps({
          X: X, Y: Y, layers: net.layers, acts: acts,
          optimizer: opt, lr: lr, epochs: ep, sched: S.sched, seed: S.seed
        });
        var result;
        try { result = job.next(); }
        catch (e) { invalidate('训练停止：' + e.message); return; }
        if (result.done) {
          models[opt] = result.value;
          index++; job = null;
        } else if (ep > 500 && performance.now() >= until) {
          var percent = Math.floor((index * ep + result.value) * 100 / (ep * list.length));
          if (percent >= lastProgress + 5) {
            lastProgress = percent;
            status.textContent = hint.textContent = '训练中 · ' + OPT_NAME[opt] + ' · 总进度 ' + percent + '%';
          }
          S.trainTimer = setTimeout(advance, 0);
          return;
        }
      }
      var dt = performance.now() - t0;
      S.models = models;
      S.model = models[S.optimizer];
      S.frame = S.model.snapshots.length - 1;
      status.classList.add('hidden');
      status.parentNode.classList.remove('stale');
      ['btnSave', 'btnNote', 'btnTrain', 'btnPlay'].forEach(function (id) {
        document.getElementById(id).disabled = false;
      });
      renderAll();
      hint.textContent = '训练完成，用时 ' + dt.toFixed(0) + ' ms（' + list.length + ' 个优化器 × ' + ep + ' epoch）';
    }
    advance();
  }

  function renderAll() {
    renderLoss();
    renderCompare();
    renderFrame();
  }

  function renderFrame() {
    renderFit();
    updateKpi();
    var last = S.model.snapshots.length - 1;
    var ep = S.model.snapshots[S.frame].epoch;
    document.getElementById('progress').textContent = 'epoch ' + ep + ' / ' + S.epochs;
    document.getElementById('btnPrev').disabled = S.frame <= 0;
    document.getElementById('btnNext').disabled = S.frame >= last;
    document.getElementById('btnStep').disabled = S.frame >= last;
    var rep = document.getElementById('replay');
    if (rep) { rep.max = last; rep.value = S.frame; rep.disabled = last <= 0; rep.setAttribute('aria-valuetext', '第 ' + ep + ' 轮，损失 ' + U.fmtSci(S.model.snapshots[S.frame].loss)); }
  }

  function renderFit() {
    var snap = S.model.snapshots[S.frame];
    var W = 840, H = 340;
    var m = { l: 56, r: 24, t: 20, b: 44 };
    var svg = root.OptLab.chart.svgIn(document.getElementById('fit'), W, H, '目标函数、训练样本与第 ' + snap.epoch + ' 轮拟合曲线');
    if (!svg) return;
    var p = PRESETS[S.preset];
    var lo = p.range[0] - 0.3, hi = p.range[1] + 0.3;
    var trueFn = S.targetFn || p.f;
    var ys0 = S.data.map(function (d) { return d.y; });
    var ymin = Math.min.apply(null, ys0), ymax = Math.max.apply(null, ys0);
    var pad = (ymax - ymin) * 0.18 + 0.1;

    var xs = d3.scaleLinear().domain([lo, hi]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain([ymin - pad, ymax + pad]).range([H - m.b, m.t]);

    var xt = xs.ticks(8), yt = ys.ticks(5);
    svg.append('g').selectAll('line').data(yt).join('line')
      .attr('x1', m.l).attr('x2', W - m.r).attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); })
      .attr('stroke', C.grid);
    svg.append('g').selectAll('line').data(xt).join('line')
      .attr('y1', m.t).attr('y2', H - m.b).attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); })
      .attr('stroke', C.grid);

    // 真实函数
    var truth = [];
    for (var i = 0; i <= 220; i++) {
      var x = lo + (hi - lo) * i / 220;
      truth.push([x, trueFn(x)]);
    }
    svg.append('path').datum(truth)
      .attr('d', d3.line().x(function (d) { return xs(d[0]); }).y(function (d) { return ys(d[1]); }))
      .attr('fill', 'none').attr('stroke', '#1c1b19').attr('stroke-width', 1.4).attr('stroke-dasharray', '5 4').attr('opacity', 0.5);

    // 网络输出
    var pred = [];
    for (var j = 0; j <= 220; j++) {
      var xx = lo + (hi - lo) * j / 220;
      var yv = A.predictWith(snap, S.model.layers, S.model.acts, xx);
      if (isFinite(yv)) pred.push([xx, yv]);
    }
    svg.append('path').datum(pred)
      .attr('d', d3.line().x(function (d) { return xs(d[0]); }).y(function (d) { return ys(d[1]); }))
      .attr('fill', 'none').attr('stroke', '#c2410c').attr('stroke-width', 2.4);

    // 样本
    svg.append('g').selectAll('circle').data(S.data).join('circle')
      .attr('cx', function (d) { return xs(d.x); }).attr('cy', function (d) { return ys(d.y); })
      .attr('r', 3).attr('fill', '#2b5fd9').attr('opacity', 0.75);

    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('g').selectAll('text').data(xt).join('text')
      .attr('x', function (d) { return xs(d); }).attr('y', H - m.b + 17).attr('text-anchor', 'middle')
      .attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(yt).join('text')
      .attr('x', m.l - 8).attr('y', function (d) { return ys(d); }).attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle').attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return d3.format('~g')(d); });

    document.getElementById('fitCap').textContent = 'epoch ' + snap.epoch + ' · loss = ' + U.fmtSci(snap.loss) +
      ' · ' + OPT_NAME[S.model.optimizer];
  }

  function renderLoss() {
    var series = [];
    var keys = S.compare ? ['sgd', 'momentum', 'rmsprop', 'adam'] : [S.model.optimizer];
    keys.forEach(function (k) {
      if (!S.models[k]) return;
      var pts = [];
      S.models[k].lossHistory.forEach(function (v, i) {
        if (i === S.epochs || i % Math.max(1, Math.floor(S.epochs / 220)) === 0) pts.push([i, Math.max(v, 1e-10)]);
      });
      series.push({ name: OPT_NAME[k], color: OPT_COLOR[k], points: pts, width: k === S.model.optimizer ? 2.4 : 1.4 });
    });
    root.OptLab.chart.line(document.getElementById('loss'), {
      series: series, xLabel: 'epoch', yLabel: 'MSE', height: 240, width: 520, logY: true,
      ariaLabel: S.compare ? '四种优化器的损失曲线' : OPT_NAME[S.optimizer] + ' 的损失曲线'
    });

    var formula = {
      sgd: 'θ ← θ − η·g',
      momentum: 'v ← βv − η·g；θ ← θ + v',
      rmsprop: 's ← βs + (1−β)g²；θ ← θ − η·g/(√s+ε)',
      adam: 'm ← β₁m + (1−β₁)g；v ← β₂v + (1−β₂)g²；θ ← θ − η·m̂/(√v̂+ε)'
    }[S.model.optimizer];
    var note = {
      sgd: '最朴素的更新规则，学习率稍大就会在陡峭方向震荡。',
      momentum: '累积历史梯度形成"惯性"，能加速穿过平坦区域并抑制震荡。',
      rmsprop: '用梯度平方的滑动平均为每个参数单独缩放步长。',
      adam: '一阶动量 + 二阶矩估计 + 偏差修正，可按各参数的历史梯度调整步长。'
    }[S.model.optimizer];
    document.getElementById('updateFormula').textContent = formula;
    document.getElementById('updateNote').textContent = note;
  }

  function renderCompare() {
    var keys = ['sgd', 'momentum', 'rmsprop', 'adam'];
    var rows = keys.map(function (k) {
      var m = S.models[k];
      if (!m) return '<tr class="muted-row"><td class="txt">' + OPT_NAME[k] + '</td><td>—</td><td>—</td><td class="txt">未训练</td></tr>';
      return '<tr' + (k === S.model.optimizer ? ' style="background:rgba(194,65,12,0.05)"' : '') + '>' +
        '<td class="txt"><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:' + OPT_COLOR[k] + ';margin-right:5px"></span>' +
        OPT_NAME[k] + '</td>' +
        '<td>' + U.fmtSci(m.finalLoss) + '</td>' +
        '<td>' + U.fmt(m.lossHistory[0] / Math.max(m.finalLoss, 1e-12), 1) + '×</td>' +
        '<td class="txt">' + (k === S.model.optimizer ? '当前展示' : '') + '</td></tr>';
    }).join('');
    document.getElementById('cmpBox').innerHTML = '<table class="data-table"><thead><tr>' +
      '<th style="text-align:left">优化器</th><th>最终损失</th><th>降幅</th><th style="text-align:left"></th></tr></thead><tbody>' +
      rows + '</tbody></table><div class="tiny muted" style="margin-top:8px">降幅 = 初始损失 / 最终损失。</div>';
  }

  function updateKpi() {
    var m = S.model;
    document.getElementById('kpiLoss').textContent = U.fmtSci(m.finalLoss);
    var params = 0;
    m.weights.forEach(function (w) { w.forEach(function (r) { params += r.length; }); });
    m.biases.forEach(function (b) { params += b.length; });
    document.getElementById('kpiParams').textContent = params;
    var snap = m.snapshots[S.frame];
    document.getElementById('kpiEpoch').textContent = snap.epoch;
    document.getElementById('kpiLr').textContent = U.fmt(m.lrHistory[snap.epoch] || S.lr, 5);
  }

  function summaryText() {
    var m = S.model;
    var net = NET_PRESETS[S.net];
    return [
      '目标函数：' + targetName(),
      '网络结构：' + net.name + '，激活函数 ' + S.act,
      '优化器：' + OPT_NAME[m.optimizer] + '，学习率 η = ' + S.lr + '，调度：' + S.sched,
      '训练轮数：' + S.epochs + '，批大小：全批量（48 个样本）',
      '最终损失：' + U.fmtSci(m.finalLoss),
      S.compare ? '四种优化器最终损失：' + ['sgd', 'momentum', 'rmsprop', 'adam']
        .filter(function (k) { return S.models[k]; })
        .map(function (k) { return OPT_NAME[k] + ' ' + U.fmtSci(S.models[k].finalLoss); }).join('，') : ''
    ].filter(Boolean).join('\n');
  }

  function saveRecord() {
    if (!S.model) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var m = S.model;
    var rec = root.OptLab.store.addRecord({
      title: '神经网络 · ' + targetName(),
      lab: 'nn', labName: '神经网络优化', method: OPT_NAME[m.optimizer],
      params: { preset: S.preset, f: S.preset === 'custom' ? S.expr : null, layers: m.layers, act: S.act, optimizer: m.optimizer, lr: S.lr, epochs: S.epochs, sched: S.sched, noise: S.noise, seed: S.seed },
      metrics: {
        finalLoss: m.finalLoss, params: (function () {
          var n = 0;
          m.weights.forEach(function (w) { w.forEach(function (r) { n += r.length; }); });
          m.biases.forEach(function (b) { n += b.length; });
          return n;
        })()
      },
      summary: summaryText(),
      series: { epoch: m.lossHistory.map(function (_, i) { return i; }), loss: m.lossHistory }
    });
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function paramsSummary() {
    if (!S.model) return { '状态': document.getElementById('trainHint').textContent };
    return { '目标曲线': targetName(), '网络': NET_PRESETS[S.net].name, '激活函数': S.act, '学习率 η': S.lr, '调度': S.sched, '训练轮数': S.epochs, '加噪': S.noise ? '是' : '否' };
  }

  function bind() {
    var speedCtl = ui.bindSpeed(document.querySelector('.ctrl-panel'), function (v) {
      if (S.playing) { clearInterval(S.timer); S.timer = setInterval(step, v); }
    });
    function step() {
      if (S.frame < S.model.snapshots.length - 1) { S.frame++; renderFrame(); }
      if (S.frame >= S.model.snapshots.length - 1) stopPlay();
    }
    document.getElementById('replay').addEventListener('input', function () {
      stopPlay();
      if (S.model) { S.frame = Number(this.value); renderFrame(); }
    });
    ['lrVal', 'epochVal'].forEach(function (id) {
      var input = document.getElementById(id);
      input.addEventListener('input', function () {
        input.classList.remove('input-invalid');
        input.removeAttribute('aria-invalid');
        invalidate('参数已更改，请点击「开始训练」更新结果。');
      });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') train(); });
    });
    document.getElementById('preset').addEventListener('change', function () {
      S.preset = this.value;
      document.getElementById('customWrap').style.display = S.preset === 'custom' ? '' : 'none';
      if (S.preset === 'custom') document.getElementById('customExpr').focus();
      train();
    });
    document.getElementById('customExpr').addEventListener('input', function () {
      S.expr = this.value;
      invalidate('目标曲线已更改，请按回车或点击「开始训练」。');
    });
    document.getElementById('customExpr').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') train();
    });
    document.getElementById('btnResample').addEventListener('click', function () {
      S.noise = !S.noise;
      this.textContent = S.noise ? '去噪（恢复原始曲线）' : '加噪（固定种子）';
      train();
    });
    document.getElementById('netSel').addEventListener('change', function () { S.net = this.value; train(); });
    document.getElementById('actSel').addEventListener('change', function () { S.act = this.value; train(); });
    document.getElementById('optSel').addEventListener('change', function () {
      stopPlay();
      S.optimizer = this.value;
      if (!S.models[S.optimizer]) { train(); return; }
      S.model = S.models[S.optimizer];
      S.frame = S.model.snapshots.length - 1;
      renderAll();
    });
    document.getElementById('cmpChk').addEventListener('change', function () { S.compare = this.checked; train(); });
    document.getElementById('schedSel').addEventListener('change', function () { S.sched = this.value; train(); });
    document.getElementById('btnTrain').addEventListener('click', train);
    ['btnStep', 'btnNext'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () { stopPlay(); step(); });
    });
    document.getElementById('btnPrev').addEventListener('click', function () {
      stopPlay();
      if (S.frame > 0) { S.frame--; renderFrame(); }
    });
    document.getElementById('btnPlay').addEventListener('click', function () {
      if (S.playing) { stopPlay(); return; }
      if (S.frame >= S.model.snapshots.length - 1) { S.frame = 0; renderFrame(); }
      S.playing = true;
      this.innerHTML = '<svg><use href="#i-pause"/></svg>暂停';
      S.timer = setInterval(step, speedCtl.value());
    });
    document.getElementById('btnSave').addEventListener('click', saveRecord);
    document.getElementById('btnNote').addEventListener('click', function () {
      var rec = saveRecord();
      if (rec) root.OptLab.app.openNoteDraft(rec);
    });
    document.getElementById('btnReset').addEventListener('click', function () {
      S.preset = 'sin'; S.net = 'mid'; S.act = 'tanh'; S.optimizer = 'adam';
      S.compare = true; S.lr = 0.03; S.epochs = 500; S.sched = 'cosine'; S.noise = false;
      document.getElementById('preset').value = 'sin';
      document.getElementById('customWrap').style.display = 'none';
      document.getElementById('netSel').value = 'mid';
      document.getElementById('actSel').value = 'tanh';
      document.getElementById('optSel').value = 'adam';
      document.getElementById('cmpChk').checked = true;
      document.getElementById('lrVal').value = 0.03;
      document.getElementById('epochVal').value = 500;
      document.getElementById('schedSel').value = 'cosine';
      document.getElementById('btnResample').textContent = '加噪（固定种子）';
      document.getElementById('lrVal').classList.remove('input-invalid'); document.getElementById('epochVal').classList.remove('input-invalid');
      train(); ui.toast('已恢复默认设置');
    });
  }

  function render(el) {
    stopPlay();
    S.optimizer = 'adam'; S.compare = true; S.preset = 'sin'; S.net = 'mid';
    S.act = 'tanh'; S.lr = 0.03; S.epochs = 500; S.sched = 'cosine'; S.noise = false;
    el.innerHTML = shell();
    bind();
    train();
    root.OptLab.assistant.setContext('nn', '神经网络优化实验', paramsSummary);
  }

  function destroy() { clearTimeout(S.trainTimer); stopPlay(); }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.nn = { render: render, destroy: destroy };
})(typeof window !== 'undefined' ? window : globalThis);
