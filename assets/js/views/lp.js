/* ============================================================
 * 视图：线性规划（单纯形法 / 两阶段法）
 *
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var A = root.OptLab.algo;
  var C = root.OptLab.chart.colors;
  var ui = root.OptLab.ui;

  var PRESETS = {
    simplex: {
      n: 2, sense: 'max', c: [2, 3],
      rows: [
        { a: [1, 2], rel: '<=', b: 8 },
        { a: [4, 0], rel: '<=', b: 16 },
        { a: [0, 4], rel: '<=', b: 12 }
      ]
    },
    twophase: {
      n: 2, sense: 'min', c: [1, 1],
      rows: [
        { a: [2, 1], rel: '>=', b: 4 },
        { a: [1, 3], rel: '>=', b: 6 }
      ]
    },
    infeasible: {
      n: 2, sense: 'max', c: [1, 1],
      rows: [
        { a: [1, 1], rel: '<=', b: 1 },
        { a: [1, 1], rel: '>=', b: 3 }
      ]
    }
  };

  var S = {
    solved: null,      // 上一次求解所用的模型快照（图与图例只读这里）
    dirty: false,      // 用户改动了输入但尚未求解
    speed: 900,
    tab: 'simplex',
    n: 2,
    sense: 'max',
    c: [2, 3],
    rows: [],
    result: null,
    step: 0,
    playing: false,
    timer: null
  };

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function loadPreset(key) {
    var p = clone(PRESETS[key] || PRESETS.simplex);
    S.n = p.n; S.sense = p.sense; S.c = p.c; S.rows = p.rows;
  }

  function shell() {
    return '<div class="container page">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 线性规划</div>' +
      '<div class="lab-head"><div><h1>单纯形法与两阶段法 <span class="badge" style="background:rgba(109,40,217,.1);color:#6d28d9">线性规划</span></h1>' +
      '<p class="lab-desc">所有变量默认满足 x<sub>j</sub> ≥ 0。系统自动完成标准化（松弛 / 剩余 / 人工变量），逐步展示单纯形表的入基、出基与主元消去。</p></div>' +
      '<div class="lab-actions">' +
      '<a class="btn btn-teal btn-sm" href="#/lab/lp/intro"><svg><use href="#i-book"/></svg>原理</a>' +
      '<button class="btn btn-ghost btn-sm" id="btnNote"><svg><use href="#i-spark"/></svg>AI 总结</button>' +
      '<button class="btn btn-primary btn-sm" id="btnSave"><svg><use href="#i-save"/></svg>保存记录</button>' +
      '</div></div>' +

      '<div class="lab-body"><aside class="panel ctrl-panel">' +
      '<div class="panel-head"><div class="panel-title"><span class="mark"></span>模型设置</div>' +
      '<button class="btn btn-ghost btn-xs" id="btnResetAll" title="放弃当前输入，恢复本方法的示例">重置示例</button></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">方法</div>' +
      '<div class="segmented" data-seg="tab">' +
      '<button data-value="simplex" data-help="lp-tab-simplex" class="active">单纯形法</button>' +
      '<button data-value="twophase" data-help="lp-tab-twophase">两阶段法</button>' +
      '</div><p class="tiny muted" id="tabNote" style="margin:8px 0 0"></p></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">目标函数</div>' +
      '<div class="segmented" data-seg="sense" style="margin-bottom:10px">' +
      '<button data-value="max" class="active">最大化 max</button>' +
      '<button data-value="min">最小化 min</button>' +
      '</div>' +
      '<div class="field-label"><span>目标系数 c</span><span class="hint">z = Σ cⱼxⱼ</span></div>' +
      '<div class="input-row" id="objRow"></div>' +
      '<div class="field"><div class="field-label"><span>变量个数</span></div>' +
      '<div class="segmented" data-seg="dim"><button data-value="2" class="active">2 个</button><button data-value="3">3 个</button></div></div>' +
      '</div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">约束条件</div>' +
      '<div id="consEditor"></div>' +
      '<div class="flex gap-6"><button class="btn btn-ghost btn-xs" id="btnAddRow"><svg><use href="#i-plus"/></svg>添加约束</button>' +
      '<button class="btn btn-ghost btn-xs" id="btnDelRow">删除末行</button></div>' +
      '<div class="tiny muted" style="margin-top:6px">右端项为负时系统自动翻转不等号。</div>' +
      '</div>' +

      '<div class="ctrl-section">' +
      '<button class="btn btn-dark btn-block" id="btnSolve" data-help="lp-solve">求解</button>' +
      '<div class="tiny" id="errBox" style="color:var(--danger);margin-top:6px"></div>' +
      '<div class="flex wrap gap-6 mt-1">' +
      '<button class="btn btn-ghost btn-xs" data-preset="simplex">标准示例</button>' +
      '<button class="btn btn-ghost btn-xs" data-preset="twophase">两阶段示例</button>' +
      '<button class="btn btn-ghost btn-xs" data-preset="infeasible">无可行解</button>' +
      '</div></div>' +

      '<div class="ctrl-section"><div class="ctrl-section-title">逐步查看</div>' +
      '<div class="play-bar">' +
      '<button class="btn btn-soft btn-sm" id="btnPrev">‹</button>' +
      '<button class="btn btn-primary btn-sm" id="btnStep"><svg><use href="#i-step"/></svg>单步</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnPlay"><svg><use href="#i-play"/></svg>播放</button>' +
      '<button class="btn btn-ghost btn-sm" id="btnNext">›</button>' +
      '</div>' +
      '<div class="flex-between mt-1"><span class="tiny muted">进度</span><span class="tiny mono" id="progress">表 1 / 共 1 张</span></div>' +
      ui.speedSlider(900) +
      '</div>' +
      '</aside>' +

      '<section class="lab-main" id="labMain">' +
      '<div class="stale-bar hidden" id="dirtyBar"><b>模型已修改：</b>可行域图与单纯形表仍显示上一次求解的结果，点左侧「求解」更新。</div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>可行域与迭代路径</div>' +
      '<span class="panel-sub" id="vizCap">二维视图（仅 n = 2）</span></div>' +
      '<div id="viz" class="chart-box"></div>' +
      '<div class="constraint-legend" id="consLegend"></div></div>' +

      '<div class="panel" data-help="lp-table"><div class="panel-head"><div class="panel-title"><span class="mark"></span>单纯形表</div>' +
      '<span class="panel-sub" id="tabCap">—</span></div>' +
      '<div id="tableau" style="overflow:auto"></div>' +
      '<div class="viz-legend" style="margin-top:8px">' +
      '<span><i style="background:rgba(183,121,31,.5)"></i>入基列</span>' +
      '<span><i style="background:rgba(29,78,216,.25)"></i>出基行</span>' +
      '<span><i style="background:#b7791f"></i>主元</span>' +
      '</div></div>' +

      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>结果与解释</div>' +
      '<span class="panel-sub" id="resCap"></span></div><div id="result"></div></div>' +
      '</section></div></div>';
  }

  function renderObjRow() {
    var box = document.getElementById('objRow');
    box.style.gridTemplateColumns = 'repeat(' + S.n + ',1fr)';
    var h = '';
    for (var j = 0; j < S.n; j++) {
      h += '<input class="input mono" aria-label="目标系数 ' + (j+1) + '" data-c="' + j + '" type="number" step="0.5" value="' + S.c[j] + '">';
    }
    box.innerHTML = h;
  }

  function renderCons() {
    var box = document.getElementById('consEditor');
    box.innerHTML = S.rows.map(function (r, i) {
      var coefs = '';
      for (var j = 0; j < S.n; j++) {
        coefs += '<input class="input mono" data-row="' + i + '" aria-label="约束 ' + (i+1) + ' 系数 ' + (j+1) + '" data-a="' + j + '" type="number" step="0.5" value="' + r.a[j] + '" style="width:52px;padding:5px 6px">';
      }
      return '<div class="flex gap-6" style="align-items:center;margin-bottom:6px;flex-wrap:nowrap">' +
        '<span class="tiny muted" style="width:14px">' + (i + 1) + '</span>' +
        coefs +
        '<select class="select" data-row="' + i + '" aria-label="约束 ' + (i+1) + ' 关系" data-rel style="width:58px;padding:5px 6px">' +
        ['<=', '>=', '='].map(function (x) { return '<option' + (r.rel === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') +
        '</select>' +
        '<input class="input mono" data-row="' + i + '" aria-label="约束 ' + (i+1) + ' 右端项" data-b type="number" step="0.5" value="' + r.b + '" style="width:56px;padding:5px 6px">' +
        '</div>';
    }).join('');
    box.querySelectorAll('[data-a]').forEach(function (inp) {
      inp.addEventListener('input', function () { setNum(inp, function (v) { S.rows[+inp.dataset.row].a[+inp.dataset.a] = v; }); });
    });
    box.querySelectorAll('[data-rel]').forEach(function (sel) {
      sel.addEventListener('change', function () { S.rows[+sel.dataset.row].rel = sel.value; markDirty(); });
    });
    box.querySelectorAll('[data-b]').forEach(function (inp) {
      inp.addEventListener('input', function () { setNum(inp, function (v) { S.rows[+inp.dataset.row].b = v; }); });
    });
  }

  /** 数字输入框统一处理：留空记为 NaN 并标红，不再静默当作 0 */
  function setNum(inp, assign) {
    var v = inp.value.trim() === '' ? NaN : parseFloat(inp.value);
    inp.classList.toggle('input-invalid', !isFinite(v));
    assign(v);
    markDirty();
  }

  function markDirty() {
    stopPlay();
    S.dirty = true;
    ui.setStale(true);
    var bar = document.getElementById('dirtyBar');
    if (bar) {
      bar.classList.toggle('hidden', !S.solved);
      document.getElementById('labMain').classList.toggle('stale', !!S.solved);
    }
  }

  function hasEmptyInput() {
    var bad = false;
    ['#objRow input', '#consEditor input[type=number]'].forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (inp) {
        var empty = inp.value.trim() === '';
        inp.classList.toggle('input-invalid', empty);
        if (empty) bad = true;
      });
    });
    return bad;
  }

  function bindStatic() {
    var speedCtl = ui.bindSpeed(document.querySelector('.ctrl-panel'), function (v) {
      S.speed = v;
      if (S.playing) { clearInterval(S.timer); S.timer = setInterval(step, v); }
    });
    S.speed = speedCtl.value();
    function step() {
      if (S.step >= S.result.steps.length - 1) { stopPlay(); return; }
      S.step++; renderStep();
    }
    var segTab = document.querySelector('[data-seg="tab"]');
    segTab.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      var target = b.dataset.value;
      if (target === S.tab) return;
      var go = function () {
        S.tab = target;
        segTab.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
        loadPreset(S.tab); renderObjRow(); renderCons(); updateTabNote(); solve();
      };
      // 标签本质是"载入哪组示例"：用户已改动模型时先确认，避免静默丢弃输入
      if (S.dirty) {
        ui.confirm('切换到「' + b.textContent + '」会载入对应示例，<b>当前输入的模型将被替换</b>。是否继续？', { okText: '载入示例' })
          .then(function (ok) { if (ok) go(); });
      } else go();
    });

    var segSense = document.querySelector('[data-seg="sense"]');
    segSense.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      S.sense = b.dataset.value;
      segSense.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      solve();
    });

    var segDim = document.querySelector('[data-seg="dim"]');
    segDim.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (!b) return;
      var n = +b.dataset.value;
      if (n === S.n) return;
      S.n = n;
      segDim.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      S.c = S.c.slice(0, n).concat(new Array(Math.max(0, n - S.c.length)).fill(0));
      S.rows.forEach(function (r) {
        r.a = r.a.slice(0, n).concat(new Array(Math.max(0, n - r.a.length)).fill(0));
      });
      renderObjRow(); renderCons(); solve();
    });

    document.getElementById('objRow').addEventListener('input', function (e) {
      if (e.target.dataset.c === undefined) return;
      setNum(e.target, function (v) { S.c[+e.target.dataset.c] = v; });
    });

    document.getElementById('btnAddRow').addEventListener('click', function () {
      if (S.rows.length >= 6) { ui.toast('最多 6 条约束', 'err'); return; }
      S.rows.push({ a: new Array(S.n).fill(0), rel: '<=', b: 1 });
      renderCons();
      markDirty();
    });
    document.getElementById('btnDelRow').addEventListener('click', function () {
      if (S.rows.length <= 1) { ui.toast('至少保留一条约束', 'err'); return; }
      S.rows.pop(); renderCons();
      markDirty();
    });
    document.getElementById('btnSolve').addEventListener('click', solve);
    document.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (S.dirty && !window.confirm('载入示例将替换当前输入，继续吗？')) return;
        loadPreset(b.dataset.preset);
        S.tab = b.dataset.preset === 'twophase' ? 'twophase' : 'simplex';
        document.querySelector('[data-seg="tab"]').querySelectorAll('button').forEach(function (x) {
          x.classList.toggle('active', x.dataset.value === S.tab);
        });
        document.querySelector('[data-seg="sense"]').querySelectorAll('button').forEach(function (x) {
          x.classList.toggle('active', x.dataset.value === S.sense);
        });
        document.querySelector('[data-seg="dim"]').querySelectorAll('button').forEach(function (x) {
          x.classList.toggle('active', +x.dataset.value === S.n);
        });
        renderObjRow(); renderCons(); updateTabNote(); solve();
      });
    });
    document.getElementById('btnResetAll').addEventListener('click', function () {
      loadPreset(S.tab); renderObjRow(); renderCons(); solve(); ui.toast('已恢复为' + (S.tab === 'simplex' ? '单纯形法' : '两阶段法') + '示例');
    });

    document.getElementById('btnStep').addEventListener('click', function () {
      stopPlay(); if (S.step < S.result.steps.length - 1) { S.step++; renderStep(); }
    });
    document.getElementById('btnNext').addEventListener('click', function () {
      stopPlay(); if (S.step < S.result.steps.length - 1) { S.step++; renderStep(); }
    });
    document.getElementById('btnPrev').addEventListener('click', function () {
      stopPlay(); if (S.step > 0) { S.step--; renderStep(); }
    });
    document.getElementById('btnPlay').addEventListener('click', function () {
      if (S.playing) { stopPlay(); return; }
      if (S.step >= S.result.steps.length - 1) S.step = 0;
      S.playing = true;
      this.innerHTML = '<svg><use href="#i-pause"/></svg>暂停';
      S.speed = speedCtl.value();
      S.timer = setInterval(step, S.speed);
    });

    document.getElementById('btnSave').addEventListener('click', saveRecord);
    document.getElementById('btnNote').addEventListener('click', function () {
      var rec = saveRecord();
      if (rec) root.OptLab.app.openNoteDraft(rec);
    });
  }

  function updateTabNote() {
    document.getElementById('tabNote').textContent = S.tab === 'simplex'
      ? '适用于已化为标准形（约束均为 ≤，右端项非负）的问题。'
      : '含 ≥ 或 = 约束时引入人工变量，先求第一阶段再转入第二阶段。';
  }

  function stopPlay() {
    S.playing = false;
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    var b = document.getElementById('btnPlay');
    if (b) b.innerHTML = '<svg><use href="#i-play"/></svg>播放';
  }

  function solve() {
    stopPlay();
    ['tab','dim','sense'].forEach(function (key) {
      document.querySelectorAll('[data-seg="' + key + '"] button').forEach(function (btn) {
        var active = btn.dataset.value === String(key === 'dim' ? S.n : S[key]);
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    });
    var err = document.getElementById('errBox');
    err.textContent = '';
    if (!S.rows.length) { err.textContent = '至少需要一条约束'; return; }
    if (hasEmptyInput()) { err.textContent = '有系数框留空，请填写数值或填 0'; return; }

    var res;
    try {
      res = A.lpSolve({
        c: S.c.slice(), A: S.rows.map(function (r) { return r.a.slice(); }),
        b: S.rows.map(function (r) { return r.b; }),
        rel: S.rows.map(function (r) { return r.rel; }),
        sense: S.sense, maxIter: 60
      });
    } catch (e) {
      err.textContent = '求解失败：' + e.message;
      return;
    }
    ui.setStale(false);
    S.result = res;
    S.step = 0;
    S.dirty = false;
    S.solved = { n: S.n, sense: S.sense, c: S.c.slice(), rows: S.rows.map(function (r) { return { a: r.a.slice(), rel: r.rel, b: r.b }; }) };
    var bar = document.getElementById('dirtyBar');
    if (bar) { bar.classList.add('hidden'); document.getElementById('labMain').classList.remove('stale'); }
    renderStep();
  }

  function renderStep() {
    renderTableau();
    renderViz();
    renderResult();
    var last = S.result.steps.length - 1;
    document.getElementById('progress').textContent = '表 ' + (S.step + 1) + ' / 共 ' + (last + 1) + ' 张';
    document.getElementById('btnPrev').disabled = S.step <= 0;
    document.getElementById('btnNext').disabled = S.step >= last;
    document.getElementById('btnStep').disabled = S.step >= last;
  }

  /* ---------------- 单纯形表 ---------------- */
  function renderTableau() {
    var st = S.result.steps[S.step];
    var box = document.getElementById('tableau');
    if (!st) { box.innerHTML = '<div class="empty">没有迭代步骤</div>'; return; }

    var headers = st.headers;
    var enter = st.enteringIdx;
    var leave = st.leavingRow;

    var head = '<tr><th>c<sub>B</sub></th><th>基</th><th>b</th>' +
      headers.map(function (h, j) {
        return '<th class="' + (j === enter ? 'enter-col' : '') + '">' + h + '</th>';
      }).join('') + '<th>θ</th></tr>';

    var body = st.basis.map(function (b, i) {
      var tds = '<td>' + U.fmt(st.cB[i], 3) + '</td><td class="basis">' + b + '</td><td>' + U.fmt(st.b[i], 4) + '</td>';
      for (var j = 0; j < headers.length; j++) {
        var cls = '';
        if (j === enter) cls = 'enter-col';
        if (i === leave && j === enter) cls = 'pivot';
        tds += '<td class="' + cls + '">' + U.fmt(st.a[i][j], 4) + '</td>';
      }
      var th = st.theta && st.theta[i] !== null && st.theta[i] !== undefined ? U.fmt(st.theta[i], 4) : '—';
      tds += '<td>' + th + '</td>';
      return '<tr class="' + (i === leave ? 'leave-row' : '') + '">' + tds + '</tr>';
    }).join('');

    var sigma = '<tr><td colspan="3" class="sigma-row" style="text-align:left">σ<sub>j</sub> = c<sub>j</sub> − z<sub>j</sub></td>' +
      (st.sigma || []).map(function (v, j) {
        return '<td class="sigma-row ' + (j === enter ? 'enter-col' : '') + (v < -1e-9 ? ' neg' : '') + '">' + U.fmt(v, 3) + '</td>';
      }).join('') + '<td class="sigma-row"></td></tr>';

    box.innerHTML = '<table class="data-table simplex-table"><thead>' + head + '</thead><tbody>' + body + sigma + '</tbody></table>';

    var statusText = {
      iterating: '继续迭代', optimal: '已达最优', unbounded: '问题无界', max_iter: '达到最大迭代'
    }[st.status] || st.status;
    // 只有真正经过第一阶段（存在人工变量）时才标注阶段
    var phaseText = st.phase === 1 ? '第一阶段' : (S.result.phase1 ? '第二阶段' : '');
    document.getElementById('tabCap').textContent =
      '第 ' + st.index + ' 步' + (phaseText ? ' · ' + phaseText : '') + ' · ' + statusText +
      (st.entering ? ' · 入基 ' + st.entering : '');
  }

  /* ---------------- 可行域 ---------------- */
  function bfsPoint(st) {
    var x = new Array(S.n).fill(0);
    st.basis.forEach(function (name, i) {
      var m = /^x(\d+)$/.exec(name);
      if (m) {
        var idx = +m[1] - 1;
        if (idx < S.n) x[idx] = st.b[i];
      }
    });
    return x;
  }

  /** n ≥ 3 时用"变量与松弛量"表替代可行域图：逐项给出取值、是否在基中、对目标的贡献 */
  function renderVarTable() {
    var box = document.getElementById('viz');
    var st = S.result.steps[S.step];
    var n = S.n, r = S.result;
    var rows = '';
    for (var j = 0; j < n; j++) {
      var basisIdx = st.basisIdx.indexOf(j);
      var val = basisIdx >= 0 ? st.b[basisIdx] : 0;
      var contrib = S.c[j] * val;
      rows += '<tr><td class="lft">x' + (j + 1) + '</td><td>' + (basisIdx >= 0 ? '<span class="badge teal">基本变量</span>' : '<span class="badge grey">非基变量</span>') + '</td>' +
        '<td>' + U.fmt(val, 4) + '</td><td>' + U.fmt(S.c[j], 3) + '</td><td>' + U.fmt(contrib, 4) + '</td></tr>';
    }
    var slackRows = '';
    st.basis.forEach(function (name, i) {
      var m = /^[sea](\d+)$/.exec(name);
      if (!m) return;
      var kind = name[0] === 's' ? '松弛变量' : name[0] === 'e' ? '剩余变量' : '人工变量';
      var row = S.rows[+m[1] - 1];
      slackRows += '<tr><td class="lft">' + name + '</td><td class="lft">' + kind + '（约束 ' + m[1] + '）</td><td>' + U.fmt(st.b[i], 4) + '</td>' +
        '<td>' + (Math.abs(st.b[i]) < 1e-9 ? '<span class="badge warn">取紧</span>' : '<span class="badge grey">松弛</span>') + '</td><td>0</td></tr>';
    });
    box.innerHTML = '<div class="table-wrap" style="max-height:none"><table class="data-table"><thead><tr>' +
      '<th style="text-align:left">变量</th><th style="text-align:left">状态</th><th>取值</th><th>目标系数</th><th>贡献 cⱼxⱼ</th></tr></thead><tbody>' +
      rows + slackRows + '</tbody></table></div>' +
      '<div class="tiny muted" style="margin-top:8px">n ≥ 3 时可行域是多面体，不画二维图。上表为第 ' + st.index + ' 张单纯形表对应的基本解；"取紧"表示该约束以等式成立。</div>';
    document.getElementById('vizCap').textContent = '变量取值与约束松紧（第 ' + st.index + ' 步）';
  }

  function renderViz() {
    var box = document.getElementById('viz');
    if (S.n !== 2) { renderVarTable(); return; }
    var M = S.solved || { n: S.n, sense: S.sense, c: S.c, rows: S.rows };
    document.getElementById('vizCap').textContent = '阴影为可行域，虚线为迭代路径（按上一次求解的模型绘制）';

    var W = 840, H = 380;
    var m = { l: 56, r: 26, t: 24, b: 48 };
    var svg = root.OptLab.chart.svgIn(box, W, H, '二维可行域与换基路径');
    if (!svg) return;

    var reg = A.feasibleRegion2D(M.rows.map(function (r) { return r.a; }), M.rows.map(function (r) { return r.b; }), M.rows.map(function (r) { return r.rel; }));
    var bound = reg.bound;
    var xs = d3.scaleLinear().domain([-bound * 0.08, bound]).range([m.l, W - m.r]);
    var ys = d3.scaleLinear().domain([-bound * 0.08, bound]).range([H - m.b, m.t]);

    var xt = xs.ticks(8), yt = ys.ticks(6);
    svg.append('g').selectAll('line').data(yt).join('line')
      .attr('x1', m.l).attr('x2', W - m.r).attr('y1', function (d) { return ys(d); }).attr('y2', function (d) { return ys(d); })
      .attr('stroke', C.grid);
    svg.append('g').selectAll('line').data(xt).join('line')
      .attr('y1', m.t).attr('y2', H - m.b).attr('x1', function (d) { return xs(d); }).attr('x2', function (d) { return xs(d); })
      .attr('stroke', C.grid);

    // 可行域
    if (reg.polygon.length > 2) {
      svg.append('polygon')
        .attr('points', reg.polygon.map(function (p) { return xs(p[0]) + ',' + ys(p[1]); }).join(' '))
        .attr('fill', 'rgba(109,40,217,0.10)').attr('stroke', 'rgba(109,40,217,0.45)').attr('stroke-width', 1.4);
    }

    // 约束线
    M.rows.forEach(function (r, i) {
      var a1 = r.a[0], a2 = r.a[1], b = r.b;
      if (Math.abs(a1) < 1e-12 && Math.abs(a2) < 1e-12) return;
      var pts = [];
      if (Math.abs(a2) > 1e-12) {
        pts.push([-bound, (b - a1 * (-bound)) / a2]);
        pts.push([bound, (b - a1 * bound) / a2]);
      } else {
        pts.push([b / a1, -bound]); pts.push([b / a1, bound]);
      }
      svg.append('line')
        .attr('x1', xs(pts[0][0])).attr('y1', ys(pts[0][1]))
        .attr('x2', xs(pts[1][0])).attr('y2', ys(pts[1][1]))
        .attr('stroke', 'rgba(28,27,25,0.35)').attr('stroke-width', 1.2)
        .attr('stroke-dasharray', r.rel === '=' ? '6 4' : null);
    });

    // 约束说明放在图下方，避免与线条重叠
    var legend = document.getElementById('consLegend');
    if (legend) {
      var terms = function (coefs) {
        var parts = [];
        coefs.forEach(function (v, j) {
          if (Math.abs(v) < 1e-12) return;   // 系数为 0 的项不显示
          parts.push((parts.length && v > 0 ? ' + ' : (parts.length ? ' − ' : '')) + U.fmt(Math.abs(v), 2) + 'x' + (j + 1));
        });
        return parts.join('') || '0';
      };
      legend.innerHTML = M.rows.map(function (r, i) {
        return '<span class="constraint-chip"><b>C' + (i + 1) + '</b> ' + terms(r.a) + ' ' + r.rel + ' ' + U.fmt(r.b, 3) + '</span>';
      }).join('') + '<span class="constraint-chip" style="border-style:dashed"><b>目标</b> ' +
      (M.sense === 'max' ? 'max' : 'min') + ' z = ' + terms(M.c) + '</span>';
    }

    // 坐标轴
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('line').attr('x1', m.l).attr('x2', m.l).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('g').selectAll('text').data(xt).join('text')
      .attr('x', function (d) { return xs(d); }).attr('y', H - m.b + 17).attr('text-anchor', 'middle')
      .attr('font-size', 10.5).attr('fill', C.muted).text(function (d) { return d3.format('~g')(d); });
    svg.append('g').selectAll('text').data(yt).join('text')
      .attr('x', m.l - 8).attr('y', function (d) { return ys(d); }).attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle').attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return d3.format('~g')(d); });
    svg.append('text').attr('x', W - m.r).attr('y', H - m.b + 30).attr('text-anchor', 'end')
      .attr('font-size', 11).attr('fill', C.muted).text('x₁');
    svg.append('text').attr('x', m.l - 34).attr('y', m.t + 4).attr('font-size', 11).attr('fill', C.muted).text('x₂');

    // BFS 路径
    var pts = [];
    S.result.steps.slice(0, S.step + 1).forEach(function (s) {
      var p = bfsPoint(s);
      if (isFinite(p[0]) && isFinite(p[1])) pts.push(p);
    });
    if (pts.length > 1) {
      svg.append('polyline').attr('points', pts.map(function (p) { return xs(p[0]) + ',' + ys(p[1]); }).join(' '))
        .attr('fill', 'none').attr('stroke', '#c2410c').attr('stroke-width', 1.6).attr('stroke-dasharray', '5 4');
    }
    pts.forEach(function (p, i) {
      var last = i === pts.length - 1;
      svg.append('circle').attr('cx', xs(p[0])).attr('cy', ys(p[1])).attr('r', last ? 5.5 : 3.4)
        .attr('fill', last ? '#c2410c' : '#fff').attr('stroke', '#c2410c').attr('stroke-width', 1.6);
    });

    // 目标函数等值线（过当前 BFS）
    var cur = pts[pts.length - 1];
    if (cur && (M.c[0] !== 0 || M.c[1] !== 0)) {
      var z = M.c[0] * cur[0] + M.c[1] * cur[1];
      var lp = [];
      if (Math.abs(M.c[1]) > 1e-12) {
        lp.push([-bound, (z - M.c[0] * (-bound)) / M.c[1]]);
        lp.push([bound, (z - M.c[0] * bound) / M.c[1]]);
      } else {
        lp.push([z / M.c[0], -bound]); lp.push([z / M.c[0], bound]);
      }
      svg.append('line')
        .attr('x1', xs(lp[0][0])).attr('y1', ys(lp[0][1]))
        .attr('x2', xs(lp[1][0])).attr('y2', ys(lp[1][1]))
        .attr('stroke', C.teal || '#0f6b63').attr('stroke-width', 1.3).attr('stroke-dasharray', '2 3').attr('opacity', 0.75);
      svg.append('text').attr('x', xs(lp[1][0]) - 4).attr('y', ys(lp[1][1]) - 5)
        .attr('text-anchor', 'end').attr('font-size', 9.5).attr('fill', '#0f6b63')
        .text('z = ' + U.fmt(z, 3));
    }
  }

  /* ---------------- 结果 ---------------- */
  function renderResult() {
    var r = S.result;
    var st = r.steps[S.step];
    var map = {
      optimal: ['ok', '最优解'],
      infeasible: ['bad', '无可行解'],
      unbounded: ['warn', '目标函数无界'],
      max_iter: ['warn', '达到最大迭代'],
      cycle: ['warn', '检测到循环']
    };
    var info = map[r.status] || ['grey', r.status];
    var atEnd = S.step >= r.steps.length - 1;
    var shown = atEnd ? info : ['grey', '迭代中'];

    var solHtml = '';
    if (r.status === 'optimal' && r.solution) {
      solHtml = '<div class="kpi-grid" style="grid-template-columns:repeat(' + (S.n + 1) + ',1fr)">' +
        r.solution.map(function (v, i) {
          return '<div class="kpi"><div class="kpi-label">x' + (i + 1) + '*</div><div class="kpi-value">' + U.fmt(v, 4) + '</div></div>';
        }).join('') +
        '<div class="kpi"><div class="kpi-label">z*</div><div class="kpi-value brand">' + U.fmt(r.objective, 4) + '</div></div>' +
        '</div>';
    } else if (r.status === 'infeasible') {
      solHtml = '<div class="note-inline">' + U.esc(r.message || '第一阶段目标值大于 0，原问题无可行解。') + '</div>';
    } else if (r.status === 'unbounded') {
      solHtml = '<div class="note-inline">入基列的所有系数均 ≤ 0，比值测试无正比值，目标函数可以无限改进。</div>';
    }

    var cur = bfsPoint(st);
    var explain = '';
    if (r.status === 'infeasible') {
      explain = '<b>判定无可行解：</b>第一阶段结束时人工变量之和 w = ' + U.fmt(r.phase1Objective, 6) + ' > 0，' +
        '说明原约束相互矛盾，可行域为空。请检查右端项符号与不等号方向（例如同时要求 x₁ + x₂ ≤ 1 与 x₁ + x₂ ≥ 3）。';
    } else if (r.status === 'unbounded') {
      explain = '<b>判定无界：</b>目标函数可以沿可行域的某个方向无限改进，通常是缺少约束或约束方向写反。';
    } else if (st.status === 'optimal') {
      explain = '<b>判定最优：</b>所有检验数满足' + (S.sense === 'max' ? ' σ<sub>j</sub> ≤ 0' : ' σ<sub>j</sub> ≥ 0') +
        '，当前基本可行解即为最优解。';
    } else if (st.status === 'unbounded') {
      explain = '<b>判定无界：</b>入基变量 ' + st.entering + ' 所在列没有正元素，无法做比值测试。';
    } else if (st.entering) {
      explain = '<b>入基：</b>' + st.entering + '（' + (S.sense === 'max' ? '最大正检验数' : '最小负检验数') + '）；' +
        '<b>出基：</b>' + (st.leaving || '—') + '（θ 最小）；<b>主元：</b>' + U.fmt(st.a[st.leavingRow] ? st.a[st.leavingRow][st.enteringIdx] : NaN, 4) + '。';
    }

    document.getElementById('result').innerHTML =
      '<div class="result-strip ' + shown[0] + '"><span class="badge ' + shown[0] + '">' + shown[1] + '</span>' +
      '<span>当前点 (' + cur.map(function (v) { return U.fmt(v, 3); }).join(', ') + ')</span>' +
      '<span class="muted">·</span><span>当前目标值 z = <b>' + U.fmt(st.objective, 4) + '</b></span>' +
      '<span class="muted">·</span><span class="tiny">共 ' + (r.iterations || 0) + ' 次迭代' + (r.phase1 ? '（含第一阶段）' : '') + '</span>' +
      (atEnd ? '' : '<span class="muted">·</span><span class="tiny">求解状态：' + info[1] + '</span>') +
      '</div>' +
      (solHtml ? '<div class="tiny muted" style="margin:12px 0 6px">最终求解结果</div>' + solHtml : '') +
      '<p class="mt-2" style="font-size:13px;margin-bottom:4px">' + explain + '</p>' +
      '<p class="tiny muted" style="margin:0">说明：本求解器默认 x ≥ 0；若出现退化（θ = 0），可能出现基循环，系统会检测并终止。</p>';
    document.getElementById('resCap').textContent = r.status === 'infeasible' ? '第一阶段结束' : '第 ' + st.index + ' 步';
  }

  /* ---------------- 记录 ---------------- */
  function summaryText() {
    var r = S.result;
    var lines = [
      '问题类型：' + (S.sense === 'max' ? '最大化' : '最小化') + '，变量 ' + S.n + ' 个，约束 ' + S.rows.length + ' 条',
      '目标函数：z = ' + S.c.map(function (v, i) { return v + 'x' + (i + 1); }).join(' + '),
      '约束：' + S.rows.map(function (row, i) {
        return 'C' + (i + 1) + ': ' + row.a.map(function (v, j) { return v + 'x' + (j + 1); }).join(' + ') + ' ' + row.rel + ' ' + row.b;
      }).join('；'),
      '求解状态：' + (r.status === 'optimal' ? '最优' : r.status),
      '迭代次数：' + r.iterations
    ];
    if (r.status === 'optimal') {
      lines.push('最优解：' + r.solution.map(function (v, i) { return 'x' + (i + 1) + '=' + U.fmt(v, 4); }).join('，'));
      lines.push('最优值：z* = ' + U.fmt(r.objective, 4));
    }
    return lines.join('\n');
  }

  function saveRecord() {
    if (!S.result) return null;
    if (!ui.requireLogin('保存记录')) return null;
    var r = S.result;
    // 方法按实际求解过程填写：含人工变量（第一阶段）即两阶段法，与所选标签无关
    var methodName = r.phase1 ? '两阶段法' : '单纯形法';
    var rec = root.OptLab.store.addRecord({
      title: methodName + ' · ' + (S.sense === 'max' ? 'max' : 'min') + ' z',
      lab: 'lp', labName: '线性规划', method: methodName,
      params: { sense: S.sense, c: S.c.slice(), constraints: S.rows.map(function (x) { return { a: x.a.slice(), rel: x.rel, b: x.b }; }) },
      metrics: {
        status: r.status, objective: r.status === 'optimal' ? r.objective : null,
        solution: r.solution || null, iterations: r.iterations
      },
      summary: summaryText(),
      series: { k: r.steps.map(function (s) { return s.index; }), z: r.steps.map(function (s) { return s.objective; }) }
    });
    if (!rec) { ui.toast('保存失败：本机存储不可用', 'err'); return null; }
    ui.toast(rec.existed ? '已有相同参数的记录，未重复保存' : '已保存到实验记录', rec.existed ? '' : 'ok');
    return rec;
  }

  function paramsSummary() {
    var rels = {};
    S.rows.forEach(function (r) { rels[r.rel] = (rels[r.rel] || 0) + 1; });
    return {
      '优化方向': S.sense === 'max' ? '最大化' : '最小化', '变量数': S.n, '约束条数': S.rows.length,
      '约束关系': Object.keys(rels).map(function (k) { return k + '×' + rels[k]; }).join(' ')
    };
  }

  function render(el, params) {
    stopPlay();
    S.tab = 'simplex'; S.solved = null; S.dirty = false;
    loadPreset('simplex');
    el.innerHTML = shell();
    renderObjRow(); renderCons(); bindStatic(); updateTabNote(); solve();
    root.OptLab.assistant.setContext('lp', '线性规划 · 单纯形法与两阶段法', paramsSummary);
    if (params && params.tab === 'two') {
      var btn = document.querySelector('[data-seg="tab"] button[data-value="twophase"]');
      if (btn) btn.click();
    }
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.lp = { render: render, destroy: stopPlay };
})(typeof window !== 'undefined' ? window : globalThis);
