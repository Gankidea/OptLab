/* ============================================================
 * OptLab 教学版 —— 算法核心库
 * 包含：区间收缩 / 点搜索 / 线性规划（单纯形·两阶段）/ SMO / 小型神经网络
 * 所有算法均为纯函数式实现，不依赖 DOM，可在 Node 中直接测试
 *
 * ============================================================ */
(function (root) {
  'use strict';

  var EXPR = root.OptLab && root.OptLab.expr ? root.OptLab.expr : (typeof require !== 'undefined' ? require('./expr.js') : null);
  var EPS = 1e-10;

  /* ============================================================
   * 一、一维搜索：区间收缩法
   * ============================================================ */

  function fibSequence(n) {
    var f = [0, 1, 1];
    while (f.length <= n + 2) f.push(f[f.length - 1] + f[f.length - 2]);
    return f;
  }

  /**
   * 区间收缩法统一求解器
   * @param {Object} cfg {method:'golden'|'fibonacci'|'bisection', f, df, a, b, eps, maxIter}
   */
  function rangeSearch(cfg) {
    var method = cfg.method || 'golden';
    var f = cfg.f, df = cfg.df;
    var a = Number(cfg.a), b = Number(cfg.b);
    var eps = cfg.eps === undefined ? 1e-4 : Number(cfg.eps);
    var maxIter = cfg.maxIter || 200;
    var rho = (3 - Math.sqrt(5)) / 2;

    if (!(b > a) || !isFinite(b - a)) throw new Error('区间必须满足 a < b 且长度有限');
    if (!(eps > 0) || !isFinite(eps)) throw new Error('精度 ε 必须为有限正数');

    function valueAt(x) {
      var y = f(x);
      if (!Number.isFinite(y)) throw new Error('函数在 x = ' + x + ' 处无有限值，请检查定义域和搜索区间');
      return y;
    }
    valueAt(a);
    valueAt(b);

    var steps = [];
    var k = 0;
    var status = 'running';
    var fib = null, fibK = 0;

    if (method === 'fibonacci') {
      // 取最小的 n 使 F_n ≥ 2·L0/ε，则执行 n−3 次收缩后区间长度 ≤ ε，
      // 且最后一次仍可用 k=4 的比例 1/3 得到两个互异试探点。
      var L0 = b - a;
      var target = 2 * L0 / eps;
      var seq = fibSequence(90);
      var idx = 4;
      while (idx < seq.length - 2 && seq[idx] < target) idx++;
      fib = seq;
      fibK = idx;
    }

    function trialPoints(aa, bb, kk) {
      var l = bb - aa;
      if (method === 'golden') {
        return { a1: aa + rho * l, b1: bb - rho * l };
      }
      if (method === 'fibonacci') {
        var r = fib[kk - 2] / fib[kk];
        return { a1: aa + r * l, b1: bb - r * l };
      }
      var mid = (aa + bb) / 2;
      return { a1: mid, b1: mid };
    }

    // 每一步记录"当前区间 + 试探点 + 将要执行的决策"，
    // 这样表中每一行的 a₁、b₁ 都必然落在该行的 [a, b] 内。
    while (k < maxIter && (b - a) > eps) {
      if (method === 'bisection') {
        var mid = a + (b - a) / 2;
        if (mid === a || mid === b) { status = 'stagnant'; break; }
        var fm = valueAt(mid), d = df(mid);
        if (!Number.isFinite(d)) throw new Error('中点导数无有限值，请检查函数定义域或换用其他方法');
        var bDecision = Math.abs(d) < 1e-12 ? 'f′(中点) ≈ 0，已到达驻点'
          : d > 0 ? 'f′(中点) > 0，舍弃右半区间' : 'f′(中点) < 0，舍弃左半区间';
        steps.push({
          k: k, a: a, b: b, len: b - a,
          a1: mid, b1: mid, f1: fm, f2: fm, d1: d,
          decision: bDecision,
          note: '中点 x = ' + mid.toFixed(6)
        });
        if (Math.abs(d) < 1e-12) { a = mid; b = mid; status = 'converged'; k++; break; }
        if (d > 0) b = mid; else a = mid;
        k++;
        continue;
      }

      var kk = method === 'fibonacci' ? fibK - k : 0;
      if (method === 'fibonacci' && kk < 4) { status = 'stagnant'; break; }

      var tp = trialPoints(a, b, kk);
      if (!(a < tp.a1 && tp.a1 < tp.b1 && tp.b1 < b)) { status = 'stagnant'; break; }
      var f1 = valueAt(tp.a1), f2 = valueAt(tp.b1);
      var decision, newA = a, newB = b;

      if (f1 > f2) {
        newA = tp.a1;
        decision = 'f(a₁) > f(b₁)，舍弃左段 [a, a₁]';
      } else if (f1 < f2) {
        newB = tp.b1;
        decision = 'f(a₁) < f(b₁)，舍弃右段 [b₁, b]';
      } else {
        newA = tp.a1; newB = tp.b1;
        decision = 'f(a₁) = f(b₁)，两端同时舍弃';
      }

      steps.push({
        k: k, a: a, b: b, len: b - a,
        a1: tp.a1, b1: tp.b1, f1: f1, f2: f2, d1: null,
        decision: decision,
        note: method === 'fibonacci' ? '剩余 Fibonacci 序号 k=' + (kk - 1) : ''
      });

      a = newA; b = newB; k++;

      if (b - a <= eps) { status = 'converged'; break; }
    }

    // 终止状态：只保留区间，不再有试探点
    steps.push({
      k: k, a: a, b: b, len: b - a,
      a1: null, b1: null, f1: null, f2: null, d1: null,
      decision: (b - a) <= eps ? '区间长度不超过 ε，迭代结束'
        : status === 'stagnant' ? '数值精度不足，请放宽 ε' : '达到最大迭代次数',
      final: true
    });

    if (status === 'running') status = (b - a) <= eps ? 'converged' : 'max_iter';

    var xStar = a + (b - a) / 2;
    return {
      method: method,
      steps: steps,
      iterations: k,
      interval: [a, b],
      length: b - a,
      x: xStar,
      fx: valueAt(xStar),
      status: status,
      ratio: steps.length > 1 ? (b - a) / (steps[0].b - steps[0].a) : 1
    };
  }

  /* ============================================================
   * 二、一维搜索：点搜索法
   * ============================================================ */

  function pointSearch(cfg) {
    var method = cfg.method || 'gd';
    var f = cfg.f;
    var x = Number(cfg.x0);
    var xPrev = cfg.xPrev !== undefined && cfg.xPrev !== null ? Number(cfg.xPrev) : x + 0.5;
    var alpha = cfg.alpha !== undefined ? Number(cfg.alpha) : 0.1;
    var tol = cfg.tol || 1e-6;
    var maxIter = cfg.maxIter || 50;
    var deriv = cfg.deriv || EXPR.deriv;
    var deriv2 = cfg.deriv2 || EXPR.deriv2;

    var steps = [];
    var k = 0;
    var status = 'running';
    var g = deriv(f, x);
    var gPrev = deriv(f, xPrev);

    steps.push({
      k: 0, x: x, fx: f(x), g: g, g2: method === 'newton' ? deriv2(f, x) : null,
      step: null, note: '初始点'
    });

    while (k < maxIter) {
      if (!isFinite(x) || Math.abs(x) > 1e10) { status = 'diverged'; break; }
      g = deriv(f, x);
      if (!isFinite(g)) { status = 'diverged'; break; }
      if (Math.abs(g) < tol) { status = 'converged'; break; }

      var d, note = '';
      if (method === 'gd') {
        d = -alpha * g;
        note = 'x ← x − α·f′(x)';
      } else if (method === 'newton') {
        var h = deriv2(f, x);
        if (!isFinite(h) || Math.abs(h) < 1e-12) { status = 'breakdown'; note = '二阶导数接近 0'; break; }
        d = -g / h;
        note = 'x ← x − f′(x)/f″(x)';
      } else {
        var den = g - gPrev;
        if (!isFinite(den) || Math.abs(den) < 1e-12) { status = 'breakdown'; note = '割线斜率接近 0'; break; }
        d = -(x - xPrev) * g / den;
        note = 'x ← x − (x−x₋₁)·f′(x)/(f′(x)−f′(x₋₁))';
      }

      var nx = x + d;
      if (!isFinite(nx) || Math.abs(nx) > 1e10) {
        steps.push({ k: k + 1, x: nx, fx: NaN, g: NaN, step: d, note: '迭代发散' });
        status = 'diverged'; break;
      }

      xPrev = x;
      gPrev = g;
      x = nx;
      k++;
      var ng = deriv(f, x);
      steps.push({
        k: k, x: x, fx: f(x), g: ng,
        g2: method === 'newton' ? deriv2(f, x) : null,
        step: d, note: note
      });

      if (Math.abs(ng) < tol) { status = 'converged'; break; }
      if (Math.abs(d) < 1e-14) { status = 'stagnant'; break; }
    }

    if (status === 'running') status = 'max_iter';

    return {
      method: method, steps: steps, iterations: k,
      x: x, fx: f(x), g: deriv(f, x), status: status,
      alpha: alpha
    };
  }

  /* ============================================================
   * 二之二、应用实践：一元线性最小二乘拟合 q(p) = a + b·p
   * ============================================================ */
  function linearFit(xs, ys) {
    var n = Math.min(xs.length, ys.length);
    if (n < 2) throw new Error('至少需要两个样本点');
    var sx = 0, sy = 0, sxx = 0, sxy = 0, i;
    for (i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; }
    var denom = n * sxx - sx * sx;
    var b = Math.abs(denom) < 1e-12 ? 0 : (n * sxy - sx * sy) / denom;
    var a = (sy - b * sx) / n;
    var meanY = sy / n, ssRes = 0, ssTot = 0;
    for (i = 0; i < n; i++) {
      var e = ys[i] - (a + b * xs[i]);
      ssRes += e * e;
      ssTot += (ys[i] - meanY) * (ys[i] - meanY);
    }
    var r2 = ssTot < 1e-12 ? 1 : 1 - ssRes / ssTot;
    return { a: a, b: b, r2: r2, n: n, rmse: Math.sqrt(ssRes / n) };
  }

  /**
   * 用数值导数的变号次数粗略统计 f 在 [a, b] 内的极值点个数。
   * 只用于界面提示（判断区间是否可能非单峰），不参与求解。
   */
  function countExtrema(f, a, b, samples) {
    var n = samples || 81, h = (b - a) / (n - 1);
    var prev = null, count = 0;
    for (var i = 1; i < n - 1; i++) {
      var x = a + i * h;
      var d = (f(x + h) - f(x - h)) / (2 * h);
      if (!isFinite(d)) continue;
      if (prev !== null && ((prev < 0 && d > 0) || (prev > 0 && d < 0))) count++;
      if (Math.abs(d) > 1e-12) prev = d;
    }
    return count;
  }

  /* ============================================================
   * 三、线性规划：单纯形法与两阶段法
   * ============================================================ */

  function lpSolve(cfg) {
    var c = cfg.c, A = cfg.A, b = cfg.b, rel = cfg.rel;
    var sense = cfg.sense || 'max';
    var maxIter = cfg.maxIter || 60;
    var m = A.length, n = c.length;
    var EPSL = 1e-9;

    var An = [], bn = [], reln = [];
    for (var i = 0; i < m; i++) {
      var row = A[i].slice(), bi = b[i], r = rel[i] || '<=';
      if (bi < -EPSL) {
        row = row.map(function (v) { return -v; });
        bi = -bi;
        r = r === '<=' ? '>=' : r === '>=' ? '<=' : '=';
      }
      An.push(row); bn.push(bi); reln.push(r);
    }

    var auxCol = new Array(m).fill(-1);
    var artCol = new Array(m).fill(-1);
    var col = n, j, i2;
    for (i = 0; i < m; i++) if (reln[i] !== '=') auxCol[i] = col++;
    var preArt = col;
    for (i = 0; i < m; i++) if (reln[i] === '>=' || reln[i] === '=') artCol[i] = col++;
    var total = col;

    var headers = new Array(total);
    for (j = 0; j < n; j++) headers[j] = 'x' + (j + 1);
    for (i = 0; i < m; i++) if (auxCol[i] >= 0) headers[auxCol[i]] = (reln[i] === '<=' ? 's' : 'e') + (i + 1);
    for (i = 0; i < m; i++) if (artCol[i] >= 0) headers[artCol[i]] = 'a' + (i + 1);
    for (j = 0; j < total; j++) if (!headers[j]) headers[j] = 'v' + (j + 1);

    var M = [], bnCur = bn.slice();
    for (i = 0; i < m; i++) {
      var rr = new Array(total).fill(0);
      for (j = 0; j < n; j++) rr[j] = An[i][j];
      if (auxCol[i] >= 0) rr[auxCol[i]] = reln[i] === '<=' ? 1 : -1;
      if (artCol[i] >= 0) rr[artCol[i]] = 1;
      M.push(rr);
    }

    var basis = [], cB = [];
    for (i = 0; i < m; i++) {
      if (artCol[i] >= 0) { basis.push(artCol[i]); cB.push(1); }
      else { basis.push(auxCol[i]); cB.push(0); }
    }

    var hasArt = artCol.some(function (x) { return x >= 0; });
    var steps = [];

    function snapshot(status, entering, leaving, theta, sigma) {
      var rowSum = 0;
      for (var t = 0; t < m; t++) rowSum += cB[t] * bnCur[t];
      return {
        index: steps.length + 1,
        phase: snapshot.phase || 1,
        headers: headers.slice(),
        basis: basis.map(function (v) { return headers[v]; }),
        basisIdx: basis.slice(),
        cB: cB.slice(),
        b: bnCur.slice(),
        a: M.map(function (r) { return r.slice(0, total); }),
        sigma: sigma ? sigma.slice() : null,
        theta: theta ? theta.slice() : null,
        entering: entering !== undefined && entering >= 0 ? headers[entering] : null,
        enteringIdx: entering !== undefined ? entering : -1,
        leaving: leaving !== undefined && leaving >= 0 ? (leaving < 0 ? null : headers[basis[leaving]]) : null,
        leavingRow: leaving !== undefined ? leaving : -1,
        status: status,
        objective: rowSum
      };
    }

    function pivot(rowIdx, colIdx) {
      var p = M[rowIdx][colIdx];
      for (var jj = 0; jj < total; jj++) M[rowIdx][jj] /= p;
      bnCur[rowIdx] /= p;
      for (var ii = 0; ii < m; ii++) {
        if (ii === rowIdx) continue;
        var factor = M[ii][colIdx];
        if (Math.abs(factor) < 1e-15) continue;
        for (var jj2 = 0; jj2 < total; jj2++) M[ii][jj2] -= factor * M[rowIdx][jj2];
        bnCur[ii] -= factor * bnCur[rowIdx];
      }
      basis[rowIdx] = colIdx;
      return true;
    }

    function phaseRun(cost, solveSense, phaseTag, limit) {
      snapshot.phase = phaseTag;
      var it = 0;
      while (it < limit) {
        var sigma = new Array(total).fill(0);
        for (var jj = 0; jj < total; jj++) {
          var z = 0;
          for (var ii = 0; ii < m; ii++) z += cB[ii] * M[ii][jj];
          sigma[jj] = cost[jj] - z;
        }
        var enter = -1;
        if (solveSense === 'min') {
          var bestMin = -1e-9;
          for (var t1 = 0; t1 < total; t1++) if (sigma[t1] < bestMin) { bestMin = sigma[t1]; enter = t1; }
        } else {
          var bestMax = 1e-9;
          for (var t2 = 0; t2 < total; t2++) if (sigma[t2] > bestMax) { bestMax = sigma[t2]; enter = t2; }
        }

        if (enter === -1) {
          steps.push(snapshot('optimal', -1, -1, null, sigma));
          return 'optimal';
        }

        var leave = -1, minT = Infinity, theta = new Array(m).fill(null);
        for (var i3 = 0; i3 < m; i3++) {
          if (M[i3][enter] > 1e-9) {
            var tt = bnCur[i3] / M[i3][enter];
            theta[i3] = tt;
            if (tt < minT - 1e-12) { minT = tt; leave = i3; }
          }
        }
        if (leave === -1) {
          steps.push(snapshot('unbounded', enter, -1, theta, sigma));
          return 'unbounded';
        }

        steps.push(snapshot('iterating', enter, leave, theta, sigma));
        pivot(leave, enter);
        cB[leave] = cost[enter];
        it++;
      }
      return 'max_iter';
    }

    // ---------- 第一阶段 ----------
    var phase1 = null;
    if (hasArt) {
      var cost1 = new Array(total).fill(0);
      for (j = preArt; j < total; j++) cost1[j] = 1;
      var st1 = phaseRun(cost1, 'min', 1, maxIter);
      var w = 0;
      for (i = 0; i < m; i++) w += cB[i] * bnCur[i];

      if (w > 1e-7) {
        return {
          status: 'infeasible', steps: steps, headers: headers,
          message: '第一阶段目标值 w = ' + w.toFixed(6) + ' > 0，原问题无可行解。',
          phase1Objective: w, phase1: true,
          iterations: steps.filter(function (s) { return s.status === 'iterating'; }).length
        };
      }
      phase1 = { w: w, status: st1 };

      // 移除人工变量列，并把仍留在基中的人工变量换出
      for (i = 0; i < m; i++) {
        if (basis[i] >= preArt) {
          var replaced = false;
          for (j = 0; j < preArt; j++) {
            if (Math.abs(M[i][j]) > 1e-9 && basis.indexOf(j) === -1) {
              pivot(i, j);
              replaced = true;
              break;
            }
          }
          if (!replaced) {
            // 该行冗余，删除
            M.splice(i, 1); bnCur.splice(i, 1); basis.splice(i, 1); cB.splice(i, 1);
            m--; i--;
          }
        }
      }
      total = preArt;
      for (i = 0; i < m; i++) M[i] = M[i].slice(0, total);
      headers = headers.slice(0, total);
    }

    // ---------- 第二阶段 ----------
    var cost2 = new Array(total).fill(0);
    for (j = 0; j < Math.min(n, total); j++) cost2[j] = c[j];
    for (i = 0; i < m; i++) cB[i] = cost2[basis[i]] || 0;

    var st2 = phaseRun(cost2, sense, 2, maxIter);

    var objective = 0;
    for (i = 0; i < m; i++) objective += cB[i] * bnCur[i];

    var solution = new Array(n).fill(0);
    for (i = 0; i < m; i++) {
      if (basis[i] < n) solution[basis[i]] = bnCur[i];
    }

    var status = st2;
    if (status === 'optimal' && sense === 'max' && !isFinite(objective)) status = 'unbounded';

    return {
      status: status, steps: steps, headers: headers,
      solution: solution, objective: objective,
      iterations: steps.filter(function (s) { return s.status === 'iterating'; }).length,
      phase1: phase1, basis: basis.map(function (v) { return headers[v]; }),
      finalTableau: steps.length ? steps[steps.length - 1] : null
    };
  }

  /* ---- 二维可行域（Sutherland–Hodgman 半平面裁剪） ---- */
  function clipHalfPlane(poly, a1, a2, bb, rel) {
    var sign = rel === '>=' ? -1 : 1;
    var g = function (p) { return sign * (a1 * p[0] + a2 * p[1] - bb); };
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var cur = poly[i], nxt = poly[(i + 1) % poly.length];
      var gc = g(cur), gn = g(nxt);
      var inCur = gc <= 1e-9, inNxt = gn <= 1e-9;
      if (inCur) out.push(cur);
      if (inCur !== inNxt) {
        var t = gc / (gc - gn);
        out.push([cur[0] + t * (nxt[0] - cur[0]), cur[1] + t * (nxt[1] - cur[1])]);
      }
    }
    return out;
  }

  function feasibleRegion2D(A, b, rel) {
    var bound = 1;
    for (var i = 0; i < A.length; i++) {
      for (var j = 0; j < 2; j++) {
        if (Math.abs(A[i][j]) > 1e-9) bound = Math.max(bound, Math.abs(b[i] / A[i][j]));
      }
    }
    bound = bound * 1.35 + 1;
    // 单纯形法默认所有变量非负，绘制可行域时同样加入 x₁ ≥ 0、x₂ ≥ 0
    var poly = [[0, 0], [bound, 0], [bound, bound], [0, bound]];
    var skipped = [];
    for (var k = 0; k < A.length; k++) {
      if (rel[k] === '=') { skipped.push(k); continue; }
      poly = clipHalfPlane(poly, A[k][0], A[k][1], b[k], rel[k]);
      if (poly.length === 0) break;
    }
    // 去重
    var clean = [];
    for (var p = 0; p < poly.length; p++) {
      if (p === 0 || Math.hypot(poly[p][0] - poly[p - 1][0], poly[p][1] - poly[p - 1][1]) > 1e-6) clean.push(poly[p]);
    }
    return { polygon: clean, bound: bound, skipped: skipped };
  }

  /* ============================================================
   * 四、SVM 与 SMO
   * ============================================================ */

  function dot(a, b) {
    var s = 0;
    for (var i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }

  function kernelMatrix(X, k) {
    var N = X.length, K = [], i, j, t;
    for (i = 0; i < N; i++) K.push(new Array(N).fill(0));
    for (i = 0; i < N; i++) {
      for (j = i; j < N; j++) {
        var v;
        if (k.type === 'poly') {
          v = Math.pow(k.gamma * dot(X[i], X[j]) + (k.coef0 || 0), k.degree || 2);
        } else if (k.type === 'rbf') {
          var d2 = 0;
          for (t = 0; t < X[i].length; t++) { var dd = X[i][t] - X[j][t]; d2 += dd * dd; }
          v = Math.exp(-(k.gamma || 1) * d2);
        } else {
          v = dot(X[i], X[j]);
        }
        K[i][j] = v; K[j][i] = v;
      }
    }
    return K;
  }

  function kernelValue(ki, x, k) {
    if (k.type === 'poly') return Math.pow(k.gamma * dot(ki, x) + (k.coef0 || 0), k.degree || 2);
    if (k.type === 'rbf') {
      var d2 = 0;
      for (var t = 0; t < ki.length; t++) { var dd = ki[t] - x[t]; d2 += dd * dd; }
      return Math.exp(-(k.gamma || 1) * d2);
    }
    return dot(ki, x);
  }

  function smo(cfg) {
    var X = cfg.X, y = cfg.y;
    var C = cfg.C !== undefined ? cfg.C : 1;
    var tol = cfg.tol !== undefined ? cfg.tol : 0.01;
    var maxUpdates = cfg.maxUpdates || 200;
    var kernel = cfg.kernel || { type: 'linear' };
    if (!(C > 0)) throw new Error('惩罚参数 C 必须为正数');
    if (!(tol > 0)) throw new Error('KKT 容差必须为正数');
    if (X.length < 2 || X.some(function (p) { return !p || p.length !== X[0].length; })) throw new Error('数据格式不正确');
    var N = X.length;
    var K = kernelMatrix(X, kernel);

    var alpha = new Array(N).fill(0);
    var b = 0;
    var steps = [];
    var updates = 0;

    function fval(idx) {
      var s = b;
      for (var t = 0; t < N; t++) if (alpha[t] !== 0) s += alpha[t] * y[t] * K[t][idx];
      return s;
    }
    function err(idx) { return fval(idx) - y[idx]; }

    var outer = 0, maxOuter = Math.max(60, N * 30);
    var converged = false;

    /**
     * 尝试对 (i, j) 一对乘子做解析解更新
     * @returns {boolean} 是否产生了有效更新
     */
    function tryPair(i, j) {
      var Ei = err(i), Ej = err(j);
      var yi = y[i], yj = y[j];
      var ai = alpha[i], aj = alpha[j];
      var L, H;
      if (yi !== yj) {
        L = Math.max(0, aj - ai);
        H = Math.min(C, C + aj - ai);
      } else {
        L = Math.max(0, ai + aj - C);
        H = Math.min(C, ai + aj);
      }
      if (H - L < 1e-12) return false;

      var eta = K[i][i] + K[j][j] - 2 * K[i][j];
      var newAj;
      if (eta > 1e-12) {
        newAj = aj + yj * (Ei - Ej) / eta;
        if (newAj > H) newAj = H;
        if (newAj < L) newAj = L;
      } else {
        // eta <= 0：目标函数为凹，最优在边界取得
        var objAt = function (a2) {
          var a1 = ai + yi * yj * (aj - a2);
          var s = a1 + a2;
          for (var p = 0; p < N; p++) {
            for (var q = 0; q < N; q++) {
              var ap = p === i ? a1 : (p === j ? a2 : alpha[p]);
              var aq = q === i ? a1 : (q === j ? a2 : alpha[q]);
              s -= 0.5 * ap * aq * y[p] * y[q] * K[p][q];
            }
          }
          return s;
        };
        var vL = objAt(L), vH = objAt(H);
        newAj = vL > vH ? L : H;
        if (Math.abs(vL - vH) < 1e-12) return false;
      }

      if (Math.abs(newAj - aj) < 1e-10) return false;

      var newAi = ai + yi * yj * (aj - newAj);
      if (newAi < -1e-9 || newAi > C + 1e-9) return false;

      var b1 = b - Ei - yi * (newAi - ai) * K[i][i] - yj * (newAj - aj) * K[i][j];
      var b2 = b - Ej - yi * (newAi - ai) * K[i][j] - yj * (newAj - aj) * K[j][j];
      var newB;
      if (newAi > 1e-9 && newAi < C - 1e-9) newB = b1;
      else if (newAj > 1e-9 && newAj < C - 1e-9) newB = b2;
      else newB = (b1 + b2) / 2;

      alpha[i] = newAi; alpha[j] = newAj; b = newB;
      updates++;

      var correct = 0;
      for (var t = 0; t < N; t++) {
        if ((fval(t) >= 0 ? 1 : -1) === y[t]) correct++;
      }
      steps.push({
        iteration: updates,
        i: i, j: j,
        alpha: alpha.slice(),
        alphaI: newAi, alphaJ: newAj, b: b,
        accuracy: correct / N,
        svCount: alpha.filter(function (a) { return a > 1e-8; }).length,
        objective: computeDual()
      });
      return true;
    }

    while (outer < maxOuter && updates < maxUpdates) {
      var changed = 0;
      for (var i = 0; i < N; i++) {
        var Ei = err(i);
        var ri = y[i] * Ei;
        var violation = (ri < -tol && alpha[i] < C - 1e-9) || (ri > tol && alpha[i] > 1e-9);
        if (!violation) continue;

        // 候选 j：按 |Ei − Ej| 从大到小排序，逐个尝试直到出现有效更新
        var cands = [];
        for (var jj = 0; jj < N; jj++) {
          if (jj === i) continue;
          cands.push({ j: jj, d: Math.abs(Ei - err(jj)) });
        }
        cands.sort(function (p, q) { return q.d - p.d; });

        var moved = false;
        for (var c = 0; c < cands.length; c++) {
          if (tryPair(i, cands[c].j)) { moved = true; break; }
          if (updates >= maxUpdates) break;
        }
        if (moved) changed++;
        if (updates >= maxUpdates) break;
      }
      if (changed === 0) { converged = true; break; }
      outer++;
    }

    function computeDual() {
      var s = 0, p, q;
      for (p = 0; p < N; p++) s += alpha[p];
      for (p = 0; p < N; p++) {
        for (q = 0; q < N; q++) {
          s -= 0.5 * alpha[p] * alpha[q] * y[p] * y[q] * K[p][q];
        }
      }
      return s;
    }

    var sv = [];
    for (var t = 0; t < N; t++) if (alpha[t] > 1e-6) sv.push(t);

    var w = null;
    if (!kernel.type || kernel.type === 'linear') {
      var dim = X[0].length;
      w = new Array(dim).fill(0);
      for (var p2 = 0; p2 < N; p2++) {
        for (var d = 0; d < dim; d++) w[d] += alpha[p2] * y[p2] * X[p2][d];
      }
    }

    var correctFinal = 0;
    for (var q2 = 0; q2 < N; q2++) if ((fval(q2) >= 0 ? 1 : -1) === y[q2]) correctFinal++;

    return {
      alpha: alpha, b: b, K: K, w: w, steps: steps,
      iterations: updates, converged: converged,
      supportVectors: sv,
      accuracy: correctFinal / N,
      decision: function (x) {
        var s = b;
        for (var i4 = 0; i4 < N; i4++) {
          if (alpha[i4] === 0) continue;
          s += alpha[i4] * y[i4] * kernelValue(X[i4], x, kernel);
        }
        return s;
      },
      dualObjective: computeDual(),
      kernel: kernel
    };
  }

  /* ============================================================
   * 五、小型全连接神经网络与优化器
   * ============================================================ */

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function actFn(z, type) {
    switch (type) {
      case 'relu': return Math.max(0, z);
      case 'tanh': return Math.tanh(z);
      case 'sigmoid': return 1 / (1 + Math.exp(-z));
      case 'linear': return z;
      default: return z;
    }
  }
  function actD(a, type) {
    switch (type) {
      case 'relu': return a > 0 ? 1 : 0;
      case 'tanh': return 1 - a * a;
      case 'sigmoid': return a * (1 - a);
      default: return 1;
    }
  }

  function initNet(layers, rnd) {
    var W = [], B = [];
    for (var l = 1; l < layers.length; l++) {
      var prev = layers[l - 1], cur = layers[l];
      var scale = Math.sqrt(2 / (prev + cur));
      var w = [], b = [];
      for (var i = 0; i < prev; i++) {
        var row = [];
        for (var j = 0; j < cur; j++) row.push((rnd() - 0.5) * 2 * scale);
        w.push(row);
      }
      for (var j2 = 0; j2 < cur; j2++) b.push((rnd() - 0.5) * 0.1);
      W.push(w); B.push(b);
    }
    return { W: W, B: B };
  }

  function forwardNet(net, layers, acts, input) {
    var a = input.slice(), as = [a], zs = [];
    for (var l = 0; l < net.W.length; l++) {
      var w = net.W[l], bb = net.B[l];
      var isOut = l === net.W.length - 1;
      var type = isOut ? 'linear' : (acts[l] || 'tanh');
      var cur = bb.length, prev = a.length;
      var z = new Array(cur);
      for (var j = 0; j < cur; j++) {
        var s = bb[j];
        for (var i = 0; i < prev; i++) s += w[i][j] * a[i];
        z[j] = s;
      }
      zs.push(z);
      var an = new Array(cur);
      for (var j2 = 0; j2 < cur; j2++) an[j2] = actFn(z[j2], type);
      a = an; as.push(a);
    }
    return { as: as, zs: zs, out: a };
  }

  // 同步调用与页面分片共用同一条更新顺序，每次 next 完成一轮。
  function trainMLP(cfg) {
    var job = trainMLPSteps(cfg), next;
    do { next = job.next(); } while (!next.done);
    return next.value;
  }

  function* trainMLPSteps(cfg) {
    var layers = cfg.layers || [1, 8, 4, 1];
    var acts = cfg.acts || ['tanh', 'tanh'];
    var X = cfg.X, Y = cfg.Y;
    var optimizer = cfg.optimizer || 'adam';
    var lr0 = cfg.lr || 0.01;
    var epochs = cfg.epochs === undefined ? 400 : cfg.epochs;
    if (!Number.isInteger(epochs) || epochs < 0) throw new Error('训练轮数必须是非负整数');
    var sched = cfg.sched || 'constant';
    var seed = cfg.seed === undefined ? 42 : cfg.seed;
    var rnd = mulberry32(seed);
    var net = initNet(layers, rnd);
    var N = X.length;

    var optState = [];
    for (var l = 0; l < net.W.length; l++) {
      var st = {};
      var shp = net.W[l].map(function (r) { return r.length; });
      if (optimizer === 'momentum') {
        st.vW = net.W[l].map(function (r) { return r.map(function () { return 0; }); });
        st.vB = net.B[l].map(function () { return 0; });
      } else if (optimizer === 'rmsprop') {
        st.sW = net.W[l].map(function (r) { return r.map(function () { return 0; }); });
        st.sB = net.B[l].map(function () { return 0; });
      } else if (optimizer === 'adam') {
        st.mW = net.W[l].map(function (r) { return r.map(function () { return 0; }); });
        st.vW = net.W[l].map(function (r) { return r.map(function () { return 0; }); });
        st.mB = net.B[l].map(function () { return 0; });
        st.vB = net.B[l].map(function () { return 0; });
        st.t = 0;
      }
      optState.push(st);
    }

    function lrAt(ep) {
      if (sched === 'step') return lr0 * Math.pow(0.5, Math.floor(ep / Math.max(1, Math.floor(epochs / 4))));
      if (sched === 'exp') return lr0 * Math.exp(-3 * ep / Math.max(1, epochs));
      if (sched === 'cosine') return lr0 * 0.5 * (1 + Math.cos(Math.PI * ep / Math.max(1, epochs))) + 1e-5;
      return lr0;
    }

    var lossHist = [], lrHist = [], snaps = [];
    var snapEvery = Math.max(1, Math.floor(epochs / 50));

    function lossOf(pred, trueY) {
      var s = 0;
      for (var i = 0; i < pred.length; i++) s += (pred[i] - trueY[i]) * (pred[i] - trueY[i]);
      return s / pred.length;
    }

    for (var ep = 0; ep <= epochs; ep++) {
      var lr = lrAt(ep);
      // 前向 + 累积梯度
      var gW = net.W.map(function (w) { return w.map(function (r) { return r.map(function () { return 0; }); }); });
      var gB = net.B.map(function (b) { return b.map(function () { return 0; }); });
      var totalLoss = 0;

      for (var n = 0; n < N; n++) {
        var res = forwardNet(net, layers, acts, X[n]);
        var pred = res.out;
        var t = Y[n];
        var dOut = new Array(pred.length);
        for (var o = 0; o < pred.length; o++) dOut[o] = 2 * (pred[o] - t[o]) / pred.length;
        totalLoss += lossOf(pred, t);

        var delta = dOut;
        for (var l2 = net.W.length - 1; l2 >= 0; l2--) {
          var type = (l2 === net.W.length - 1) ? 'linear' : (acts[l2] || 'tanh');
          var aPrev = res.as[l2];
          for (var j = 0; j < delta.length; j++) delta[j] *= actD(res.as[l2 + 1][j], type);
          for (var i3 = 0; i3 < aPrev.length; i3++) {
            for (var j3 = 0; j3 < delta.length; j3++) gW[l2][i3][j3] += delta[j3] * aPrev[i3];
          }
          for (var j4 = 0; j4 < delta.length; j4++) gB[l2][j4] += delta[j4];
          if (l2 > 0) {
            var nd = new Array(aPrev.length);
            for (var i4 = 0; i4 < aPrev.length; i4++) {
              var s2 = 0;
              for (var j5 = 0; j5 < delta.length; j5++) s2 += net.W[l2][i4][j5] * delta[j5];
              nd[i4] = s2;
            }
            delta = nd;
          }
        }
      }

      // 第 ep 帧对应已完成 ep 次更新的权重，与本次前向计算的损失一致。
      var avgLoss = totalLoss / N;
      if (!isFinite(avgLoss)) throw new Error('损失不再有限，请调低学习率');
      lossHist.push(avgLoss);
      lrHist.push(lr);

      if (ep % snapEvery === 0 || ep === epochs) {
        snaps.push({
          epoch: ep, loss: avgLoss,
          W: net.W.map(function (w) { return w.map(function (r) { return r.slice(); }); }),
          B: net.B.map(function (b) { return b.slice(); })
        });
      }
      if (ep === epochs) break;

      // 批梯度取平均（损失为批内均值，梯度同样要除以样本数）
      for (var lz = 0; lz < gW.length; lz++) {
        for (var iz = 0; iz < gW[lz].length; iz++) {
          for (var jz = 0; jz < gW[lz][iz].length; jz++) gW[lz][iz][jz] /= N;
        }
        for (var bz = 0; bz < gB[lz].length; bz++) gB[lz][bz] /= N;
      }

      // 梯度裁剪
      var norm = 0;
      gW.forEach(function (w) { w.forEach(function (r) { r.forEach(function (v) { norm += v * v; }); }); });
      gB.forEach(function (b) { b.forEach(function (v) { norm += v * v; }); });
      norm = Math.sqrt(norm);
      var scale = norm > 5 ? 5 / norm : 1;

      // 参数更新
      for (var l3 = 0; l3 < net.W.length; l3++) {
        var stt = optState[l3];
        if (optimizer === 'momentum') {
          for (var i5 = 0; i5 < net.W[l3].length; i5++) {
            for (var j6 = 0; j6 < net.W[l3][i5].length; j6++) {
              var g = gW[l3][i5][j6] * scale;
              stt.vW[i5][j6] = 0.9 * stt.vW[i5][j6] - lr * g;
              net.W[l3][i5][j6] += stt.vW[i5][j6];
            }
          }
          for (var j7 = 0; j7 < net.B[l3].length; j7++) {
            var gb = gB[l3][j7] * scale;
            stt.vB[j7] = 0.9 * stt.vB[j7] - lr * gb;
            net.B[l3][j7] += stt.vB[j7];
          }
        } else if (optimizer === 'rmsprop') {
          for (var i6 = 0; i6 < net.W[l3].length; i6++) {
            for (var j8 = 0; j8 < net.W[l3][i6].length; j8++) {
              var g2 = gW[l3][i6][j8] * scale;
              stt.sW[i6][j8] = 0.9 * stt.sW[i6][j8] + 0.1 * g2 * g2;
              net.W[l3][i6][j8] -= lr * g2 / (Math.sqrt(stt.sW[i6][j8]) + 1e-8);
            }
          }
          for (var j9 = 0; j9 < net.B[l3].length; j9++) {
            var gb2 = gB[l3][j9] * scale;
            stt.sB[j9] = 0.9 * stt.sB[j9] + 0.1 * gb2 * gb2;
            net.B[l3][j9] -= lr * gb2 / (Math.sqrt(stt.sB[j9]) + 1e-8);
          }
        } else if (optimizer === 'adam') {
          stt.t++;
          var b1 = 0.9, b2 = 0.999, epsA = 1e-8;
          for (var i7 = 0; i7 < net.W[l3].length; i7++) {
            for (var j10 = 0; j10 < net.W[l3][i7].length; j10++) {
              var g3 = gW[l3][i7][j10] * scale;
              stt.mW[i7][j10] = b1 * stt.mW[i7][j10] + (1 - b1) * g3;
              stt.vW[i7][j10] = b2 * stt.vW[i7][j10] + (1 - b2) * g3 * g3;
              var mh = stt.mW[i7][j10] / (1 - Math.pow(b1, stt.t));
              var vh = stt.vW[i7][j10] / (1 - Math.pow(b2, stt.t));
              net.W[l3][i7][j10] -= lr * mh / (Math.sqrt(vh) + epsA);
            }
          }
          for (var j11 = 0; j11 < net.B[l3].length; j11++) {
            var gb3 = gB[l3][j11] * scale;
            stt.mB[j11] = b1 * stt.mB[j11] + (1 - b1) * gb3;
            stt.vB[j11] = b2 * stt.vB[j11] + (1 - b2) * gb3 * gb3;
            var mhb = stt.mB[j11] / (1 - Math.pow(b1, stt.t));
            var vhb = stt.vB[j11] / (1 - Math.pow(b2, stt.t));
            net.B[l3][j11] -= lr * mhb / (Math.sqrt(vhb) + epsA);
          }
        } else {
          for (var i8 = 0; i8 < net.W[l3].length; i8++) {
            for (var j12 = 0; j12 < net.W[l3][i8].length; j12++) {
              net.W[l3][i8][j12] -= lr * gW[l3][i8][j12] * scale;
            }
          }
          for (var j13 = 0; j13 < net.B[l3].length; j13++) {
            net.B[l3][j13] -= lr * gB[l3][j13] * scale;
          }
        }
      }

      yield ep + 1;
    }

    return {
      lossHistory: lossHist,
      lrHistory: lrHist,
      snapshots: snaps,
      weights: net.W,
      biases: net.B,
      layers: layers,
      acts: acts,
      optimizer: optimizer,
      finalLoss: lossHist[lossHist.length - 1],
      predict: function (x) {
        return forwardNet({ W: net.W, B: net.B }, layers, acts, [x]).out[0];
      }
    };
  }

  function predictWith(snapshot, layers, acts, x) {
    var res = forwardNet({ W: snapshot.W, B: snapshot.B }, layers, acts, [x]);
    return res.out[0];
  }

  /* ---------------- 导出 ---------------- */
  var API = {
    rangeSearch: rangeSearch,
    pointSearch: pointSearch,
    lpSolve: lpSolve,
    feasibleRegion2D: feasibleRegion2D,
    smo: smo,
    kernelMatrix: kernelMatrix,
    kernelValue: kernelValue,
    trainMLP: trainMLP,
    trainMLPSteps: trainMLPSteps,
    predictWith: predictWith,
    linearFit: linearFit,
    countExtrema: countExtrema,
    mulberry32: mulberry32,
    fibSequence: fibSequence
  };

  root.OptLab = root.OptLab || {};
  root.OptLab.algo = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
