/* ============================================================
 * OptLab 教学版 —— 算法核心库
 * 包含：区间消去 / 导数法 / 线性规划（单纯形·两阶段）/ SMO / 小型神经网络
 * 所有算法均为纯函数式实现，不依赖 DOM，可在 Node 中直接测试
 *
 * ============================================================ */
(function (root) {
  'use strict';

  var EXPR = root.OptLab && root.OptLab.expr ? root.OptLab.expr : (typeof require !== 'undefined' ? require('./expr.js') : null);
  var EPS = 1e-10;

  /* ============================================================
   * 一、一维搜索：区间消去法
   * ============================================================ */

  function fibSequence(n) {
    var f = [0, 1, 1];
    while (f.length <= n + 2) f.push(f[f.length - 1] + f[f.length - 2]);
    return f;
  }

  /**
   * 区间消去法统一求解器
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
   * 二、一维搜索：导数法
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
   * 二之三、多维无约束优化（n = 2）：最速下降 / 共轭梯度 / BFGS / 牛顿
   * 目标函数由调用方以 f(x, y) 形式传入，梯度与海森矩阵用中心差分近似，
   * 不要求使用者提供解析导数。一次算完全部迭代并保存快照，界面按索引回放。
   * ============================================================ */

  /** 二维梯度：中心差分，步长按坐标量级缩放，避免 x 很大时精度骤降 */
  function grad2(f, x, y) {
    var hx = 1e-6 * Math.max(1, Math.abs(x));
    var hy = 1e-6 * Math.max(1, Math.abs(y));
    return [
      (f(x + hx, y) - f(x - hx, y)) / (2 * hx),
      (f(x, y + hy) - f(x, y - hy)) / (2 * hy)
    ];
  }

  /** 二维海森矩阵：对角线用二阶差分，交叉项用四点差分（结果强制对称） */
  function hess2(f, x, y) {
    var hx = 1e-4 * Math.max(1, Math.abs(x));
    var hy = 1e-4 * Math.max(1, Math.abs(y));
    var f00 = f(x, y);
    var fxp = f(x + hx, y), fxm = f(x - hx, y);
    var fyp = f(x, y + hy), fym = f(x, y - hy);
    var fpp = f(x + hx, y + hy), fpm = f(x + hx, y - hy);
    var fmp = f(x - hx, y + hy), fmm = f(x - hx, y - hy);
    var fxx = (fxp - 2 * f00 + fxm) / (hx * hx);
    var fyy = (fyp - 2 * f00 + fym) / (hy * hy);
    var fxy = (fpp - fpm - fmp + fmm) / (4 * hx * hy);
    return [[fxx, fxy], [fxy, fyy]];
  }

  /**
   * 精确线搜索：沿方向 d 先做倍增试探确定包含极小点的区间，
   * 再用黄金分割把一维问题 min φ(α) = f(x + αd) 收缩到高精度。
   * @returns {{alpha:number, ok:boolean, tries:number}}
   */
  function exactLine2(f, x, y, d, g) {
    var slope = g[0] * d[0] + g[1] * d[1];
    if (!(slope < 0)) return { alpha: 0, ok: false, tries: 0 };
    function phi(a) { return f(x + a * d[0], y + a * d[1]); }
    // 倍增试探：只要新点的函数值不高于半程点，就把区间右端翻倍。
    // 这样得到的 [0, hi] 一定包住一维极小点，避免把极小点排除在区间外。
    var hi = 1, fhi = phi(1), tries = 2, guard = 0;
    while (guard < 40 && hi < 1e6 && isFinite(fhi) && fhi <= phi(hi / 2)) {
      hi *= 2;
      fhi = phi(hi);
      tries++; guard++;
    }
    if (!isFinite(fhi)) hi /= 2;
    var lo = 0;
    var rho = (3 - Math.sqrt(5)) / 2;
    for (var i = 0; i < 80; i++) {
      var a1 = lo + rho * (hi - lo), b1 = hi - rho * (hi - lo);
      var f1 = phi(a1), f2 = phi(b1);
      tries += 2;
      if (f1 < f2) hi = b1; else lo = a1;
      if (hi - lo < 1e-13 * (1 + Math.abs(hi))) break;
    }
    var alpha = (lo + hi) / 2;
    // 非凸函数的一维切片上，黄金分割可能停在比 φ(0) 更高的局部极小；
    // 此时按回溯方式减半步长，保证每步严格下降。
    var f0 = phi(0);
    var fBest = phi(alpha);
    tries++;
    for (var t = 0; t < 40 && (!isFinite(fBest) || fBest >= f0) && alpha > 1e-14; t++) {
      alpha *= 0.5;
      fBest = phi(alpha);
      tries++;
    }
    if (!isFinite(fBest) || fBest >= f0) return { alpha: 0, ok: false, tries: tries };
    return { alpha: alpha, ok: true, tries: tries };
  }

  /**
   * Armijo 回溯线搜索：从 α₀ 开始反复减半，直到
   * f(x + αd) ≤ f(x) + c₁·α·gᵀd 成立。
   * @returns {{alpha:number, ok:boolean, tries:number}}
   */
  function armijo2(f, x, y, d, g, alpha0) {
    var c1 = 1e-4;
    var slope = g[0] * d[0] + g[1] * d[1];
    if (!(slope < 0)) return { alpha: 0, ok: false, tries: 0 };
    var f0 = f(x, y);
    var a = (isFinite(alpha0) && alpha0 > 0) ? alpha0 : 1;
    for (var i = 0; i < 40; i++) {
      var fv = f(x + a * d[0], y + a * d[1]);
      if (isFinite(fv) && fv <= f0 + c1 * a * slope) return { alpha: a, ok: true, tries: i + 1 };
      a *= 0.5;
    }
    return { alpha: a, ok: false, tries: 40 };
  }

  /** 课堂用的四个二维测试函数（含初始点、绘图范围与已知最优值） */
  var UNC2D_PRESETS = [
    {
      id: 'bowl', name: '正定二次（碗形）', expr: 'x² + 4y²', text: 'x^2 + 4*y^2',
      f: function (x, y) { return x * x + 4 * y * y; },
      x0: [-2, 1.5], domain: { x: [-3, 3], y: [-3, 3] }, optimum: [0, 0],
      note: '严格凸且条件数适中：四种方法都能收敛，可直接比较迭代次数与路径形状。'
    },
    {
      id: 'ill', name: '病态二次（狭长谷）', expr: '½(u² + 40v²)，u=(x+y)/√2，v=(x−y)/√2',
      text: '0.5*(((x+y)/sqrt(2))^2 + 40*((x-y)/sqrt(2))^2)',
      f: function (x, y) {
        var u = (x + y) * Math.SQRT1_2, v = (x - y) * Math.SQRT1_2;
        return 0.5 * (u * u + 40 * v * v);
      },
      x0: [1.5, 0.8], domain: { x: [-2.6, 2.6], y: [-2.6, 2.6] }, optimum: [0, 0],
      note: '条件数约 40 的倾斜椭球：最速下降只能沿负梯度走，在狭谷两侧反复横跳；共轭梯度与拟牛顿法利用方向信息，几步就到。'
    },
    {
      id: 'rosen', name: 'Rosenbrock 香蕉函数', expr: '(1−x)² + 100(y−x²)²',
      text: '(1-x)^2 + 100*(y-x^2)^2',
      f: function (x, y) { var t = y - x * x; return (1 - x) * (1 - x) + 100 * t * t; },
      x0: [-1.2, 1], domain: { x: [-2, 2], y: [-1, 3] }, optimum: [1, 1],
      note: '经典非凸测试函数：等高线是弯曲的窄谷，负梯度方向几乎不指向最优点。'
    },
    {
      id: 'himmel', name: 'Himmelblau（多峰）', expr: '(x²+y−11)² + (x+y²−7)²',
      text: '(x^2+y-11)^2 + (x+y^2-7)^2',
      f: function (x, y) { var a = x * x + y - 11, b = x + y * y - 7; return a * a + b * b; },
      x0: [0, 0], domain: { x: [-5.4, 5.4], y: [-5.4, 5.4] }, optimum: [3, 2],
      note: '有 4 个局部极小点（函数值都是 0）：起点决定落到哪一个，用来讨论初值敏感性。'
    }
  ];

  var UNC2D_METHODS = ['gd', 'cg', 'bfgs', 'newton'];

  /**
   * 二维无约束极小化统一求解器
   * @param {Object} cfg {method:'gd'|'cg'|'bfgs'|'newton', f:function(x,y), x0:[x,y],
   *                      search:'armijo'|'fixed', alpha, tol, maxIter}
   * @returns {{method,search,steps,iterations,x,f,gnorm,status}}
   */
  function unc2dSolve(cfg) {
    var method = cfg.method || 'bfgs';
    if (UNC2D_METHODS.indexOf(method) < 0) throw new Error('未知方法：' + method);
    var f = cfg.f;
    if (typeof f !== 'function') throw new Error('缺少目标函数 f(x, y)');
    var x0 = cfg.x0 || [0, 0];
    var x = [Number(x0[0]), Number(x0[1])];
    if (!isFinite(x[0]) || !isFinite(x[1])) throw new Error('初始点必须是有限数');
    var search = cfg.search === 'fixed' ? 'fixed' : cfg.search === 'armijo' ? 'armijo' : 'exact';
    var alpha0 = cfg.alpha === undefined ? 0.1 : Number(cfg.alpha);
    var tol = cfg.tol === undefined ? 1e-6 : Number(cfg.tol);
    var maxIter = cfg.maxIter === undefined ? 200 : cfg.maxIter;
    if (!(tol > 0) || !isFinite(tol)) throw new Error('梯度容差必须为正数');
    if (!(alpha0 > 0) || !isFinite(alpha0)) throw new Error('步长必须为正数');
    if (!Number.isSafeInteger(maxIter) || maxIter < 1 || maxIter > 5000) throw new Error('最大迭代次数请填写 1～5000 的整数');

    var fv = f(x[0], x[1]);
    if (!isFinite(fv)) throw new Error('初始点处函数值不是有限数，请检查定义域');

    var H = [[1, 0], [0, 1]];
    var prevG = null, prevD = null;
    var steps = [];
    var k = 0, status = 'running';
    var g = grad2(f, x[0], x[1]);
    var gnorm = Math.sqrt(g[0] * g[0] + g[1] * g[1]);

    steps.push({
      k: 0, x: x[0], y: x[1], f: fv, g: [g[0], g[1]], gnorm: gnorm,
      alpha: null, direction: [0, 0], tries: 0, note: '初始点'
    });

    while (k < maxIter) {
      if (!isFinite(fv) || !isFinite(g[0]) || !isFinite(g[1])) { status = 'diverged'; break; }
      if (gnorm < tol) { status = 'converged'; break; }

      var d;
      if (method === 'gd') {
        d = [-g[0], -g[1]];
      } else if (method === 'cg') {
        if (!prevG || !prevD) {
          d = [-g[0], -g[1]];
        } else {
          // Fletcher–Reeves：β = ‖gₖ‖² / ‖gₖ₋₁‖²
          var denom = prevG[0] * prevG[0] + prevG[1] * prevG[1];
          var beta = denom > 1e-300 ? (gnorm * gnorm) / denom : 0;
          d = [-g[0] + beta * prevD[0], -g[1] + beta * prevD[1]];
          // 失去下降性（数值误差或非凸函数）时重启为最速下降方向
          if (g[0] * d[0] + g[1] * d[1] >= 0) d = [-g[0], -g[1]];
        }
      } else if (method === 'bfgs') {
        d = [-(H[0][0] * g[0] + H[0][1] * g[1]), -(H[1][0] * g[0] + H[1][1] * g[1])];
        if (g[0] * d[0] + g[1] * d[1] >= 0) {
          H = [[1, 0], [0, 1]];
          d = [-g[0], -g[1]];
        }
      } else {
        // 牛顿法：解 H·d = −g；海森非正定时退化为最速下降方向
        var Hs = hess2(f, x[0], x[1]);
        var det = Hs[0][0] * Hs[1][1] - Hs[0][1] * Hs[1][0];
        if (!isFinite(det) || Hs[0][0] <= 0 || det <= 0) {
          d = [-g[0], -g[1]];
        } else {
          d = [
            -(Hs[1][1] * g[0] - Hs[0][1] * g[1]) / det,
            -(-Hs[1][0] * g[0] + Hs[0][0] * g[1]) / det
          ];
        }
      }

      if (!isFinite(d[0]) || !isFinite(d[1])) { status = 'diverged'; break; }

      var alpha, tries = 0, lsOk = true;
      if (search === 'fixed') {
        alpha = alpha0;
      } else if (search === 'armijo') {
        var lsA = armijo2(f, x[0], x[1], d, g, 1);
        alpha = lsA.alpha; tries = lsA.tries; lsOk = lsA.ok;
      } else {
        var lsE = exactLine2(f, x[0], x[1], d, g);
        alpha = lsE.alpha; tries = lsE.tries; lsOk = lsE.ok;
      }

      var nx = x[0] + alpha * d[0], ny = x[1] + alpha * d[1];
      var nf = f(nx, ny);
      var ng = isFinite(nf) ? grad2(f, nx, ny) : [NaN, NaN];
      var ngnorm = Math.sqrt(ng[0] * ng[0] + ng[1] * ng[1]);

      if (!isFinite(nx) || !isFinite(ny) || Math.abs(nx) > 1e10 || Math.abs(ny) > 1e10 || !isFinite(nf)) {
        k++;
        steps.push({
          k: k, x: nx, y: ny, f: nf, g: ng, gnorm: ngnorm,
          alpha: alpha, direction: d.slice(), tries: tries,
          note: '迭代发散', lsOk: false
        });
        status = 'diverged';
        break;
      }

      // 拟牛顿矩阵更新：H ← (I − ρ s yᵀ)H(I − ρ y sᵀ) + ρ s sᵀ，ρ = 1/(yᵀs)
      var sVec = [nx - x[0], ny - x[1]];
      var yVec = [ng[0] - g[0], ng[1] - g[1]];
      var sy = sVec[0] * yVec[0] + sVec[1] * yVec[1];
      if (method === 'bfgs' && isFinite(sy) && sy > 1e-10) {
        var rho = 1 / sy;
        var Hy = [H[0][0] * yVec[0] + H[0][1] * yVec[1], H[1][0] * yVec[0] + H[1][1] * yVec[1]];
        var coef = rho * (1 + rho * (yVec[0] * Hy[0] + yVec[1] * Hy[1]));
        var h00 = H[0][0] - rho * (sVec[0] * Hy[0] + Hy[0] * sVec[0]) + coef * sVec[0] * sVec[0];
        var h01 = H[0][1] - rho * (sVec[0] * Hy[1] + Hy[0] * sVec[1]) + coef * sVec[0] * sVec[1];
        var h11 = H[1][1] - rho * (sVec[1] * Hy[1] + Hy[1] * sVec[1]) + coef * sVec[1] * sVec[1];
        H = [[h00, h01], [h01, h11]];
      }

      prevG = [g[0], g[1]];
      prevD = [d[0], d[1]];
      x = [nx, ny]; fv = nf; g = ng; gnorm = ngnorm; k++;

      steps.push({
        k: k, x: nx, y: ny, f: nf, g: [ng[0], ng[1]], gnorm: ngnorm,
        alpha: alpha, direction: d.slice(), tries: tries,
        note: method === 'newton' ? '牛顿方向' : method === 'cg' ? '共轭方向' :
          method === 'bfgs' ? '拟牛顿方向' : '负梯度方向',
        lsOk: lsOk
      });

      if (!lsOk) { status = 'stagnant'; break; }
      if (gnorm < tol) { status = 'converged'; break; }
      if (Math.abs(alpha * Math.sqrt(d[0] * d[0] + d[1] * d[1])) < 1e-14) { status = 'stagnant'; break; }
    }

    if (status === 'running') status = 'max_iter';

    var last = steps[steps.length - 1];
    return {
      method: method, search: search, steps: steps, iterations: k,
      x: [last.x, last.y], f: last.f, gnorm: last.gnorm,
      status: status, tol: tol, alpha: alpha0, maxIter: maxIter
    };
  }

  /* ============================================================
   * 二之四、约束优化：外点罚函数（含乘子估计与 KKT 残差）
   * 目标函数与约束均由调用方以 f(x, y)、g(x, y) 形式传入，约束统一写成
   * g(x, y) ≤ 0。外层把罚因子 μ 逐次放大，内层用 BFGS 极小化罚函数
   *   P(x, μ) = f(x) + μ·Σ [max(0, gᵢ(x))]²，
   * μ → ∞ 时 P 的极小点收敛到原约束问题的最优点。每次外层迭代记录一个快照，
   * 界面按索引回放；乘子用 λᵢ ≈ 2μ·max(0, gᵢ) 估计，KKT 残差取
   * ‖∇f + Σ λᵢ∇gᵢ‖，它和约束违反量一起趋于 0 就是收敛的直接证据。
   * ============================================================ */

  var CONSTR_PRESETS = [
    {
      id: 'circle', name: '圆约束二次', fText: '(x-1)^2 + (y-1)^2',
      f: function (x, y) { return (x - 1) * (x - 1) + (y - 1) * (y - 1); },
      gs: [{
        text: 'x^2 + y^2 - 1', label: 'g₁ = x² + y² − 1 ≤ 0',
        g: function (x, y) { return x * x + y * y - 1; }
      }],
      x0: [1.6, 1.2], domain: { x: [-0.5, 2.1], y: [-0.5, 2.1] },
      optimum: [Math.SQRT1_2, Math.SQRT1_2], optimumF: 3 - 2 * Math.SQRT2,
      lambdas: [Math.SQRT2 - 1],
      note: '无约束极小点 (1, 1) 落在单位圆外：约束把最优点拉到圆周上，最优点处 ∇f 与 ∇g 反向共线，乘子 λ = √2 − 1 ≈ 0.4142。'
    },
    {
      id: 'linear', name: '线性约束（半平面）', fText: 'x^2 + y^2',
      f: function (x, y) { return x * x + y * y; },
      gs: [{
        text: '2 - x - y', label: 'g₁ = 2 − x − y ≤ 0，即 x + y ≥ 2',
        g: function (x, y) { return 2 - x - y; }
      }],
      x0: [0.2, 0.1], domain: { x: [-2.4, 3.2], y: [-2.4, 3.2] },
      optimum: [1, 1], optimumF: 2, lambdas: [2],
      note: '最优点是原点在直线 x + y = 2 上的投影 (1, 1)：此处 ∇f = (2, 2)，恰为 −∇g 的 2 倍，乘子 λ 就等于 2。'
    },
    {
      id: 'corner', name: '双不等式（角点）', fText: '(x-1)^2 + (y-1)^2',
      f: function (x, y) { return (x - 1) * (x - 1) + (y - 1) * (y - 1); },
      gs: [
        { text: 'x + 2*y - 2', label: 'g₁ = x + 2y − 2 ≤ 0', g: function (x, y) { return x + 2 * y - 2; } },
        { text: '2*x + y - 2', label: 'g₂ = 2x + y − 2 ≤ 0', g: function (x, y) { return 2 * x + y - 2; } }
      ],
      x0: [1.3, 1.3], domain: { x: [-1.6, 2.4], y: [-1.6, 2.4] },
      optimum: [2 / 3, 2 / 3], optimumF: 2 / 9, lambdas: [2 / 9, 2 / 9],
      note: '两条约束在最优点同时取等号（角点），两个乘子都为正：这是约束优化与无约束问题最直观的差别，也是 KKT 条件的典型形态。'
    }
  ];

  /** 外点罚函数 P(x, μ) = f(x) + μ·Σ max(0, gᵢ)² */
  function penaltyAt(f, gs, mu, x, y) {
    var p = f(x, y), i;
    for (i = 0; i < gs.length; i++) {
      var v = gs[i](x, y);
      if (v > 0) p += mu * v * v;
    }
    return p;
  }

  /**
   * 由 KKT 方程 ∇f + Σ λᵢ∇gᵢ = 0 反算乘子（未起作用的约束取 λᵢ = 0）。
   * 内层精确收敛时它与罚函数法的估计 2μg 相等，但数值上稳定得多，
   * 因此界面显示与 KKT 残差都用它。
   */
  function kktMultipliers(gf, ggs, gvals) {
    var m = ggs.length, lam = [], active = [], i;
    for (i = 0; i < m; i++) {
      lam.push(0);
      // 罚函数法的最优点常常略微落在可行域内（g 是很小的负数），
      // 这些约束在 KKT 意义下仍算"起作用"，否则乘子会被误判为 0。
      if (gvals[i] > -1e-5) active.push(i);
    }
    if (!active.length) return lam;

    function proj(a) {
      var gg = ggs[a][0] * ggs[a][0] + ggs[a][1] * ggs[a][1];
      if (gg < 1e-20) return 0;
      return Math.max(0, -(gf[0] * ggs[a][0] + gf[1] * ggs[a][1]) / gg);
    }

    if (active.length === 1) { lam[active[0]] = proj(active[0]); return lam; }

    // 两条约束同时起作用：解 2×2 正规方程，出现负乘子时退回逐个投影
    var a1 = active[0], a2 = active[1];
    var d11 = ggs[a1][0] * ggs[a1][0] + ggs[a1][1] * ggs[a1][1];
    var d12 = ggs[a1][0] * ggs[a2][0] + ggs[a1][1] * ggs[a2][1];
    var d22 = ggs[a2][0] * ggs[a2][0] + ggs[a2][1] * ggs[a2][1];
    var b1 = -(gf[0] * ggs[a1][0] + gf[1] * ggs[a1][1]);
    var b2 = -(gf[0] * ggs[a2][0] + gf[1] * ggs[a2][1]);
    var det = d11 * d22 - d12 * d12;
    if (Math.abs(det) > 1e-14) {
      var l1 = (b1 * d22 - b2 * d12) / det;
      var l2 = (d11 * b2 - d12 * b1) / det;
      if (l1 >= 0 && l2 >= 0) { lam[a1] = l1; lam[a2] = l2; return lam; }
    }
    // 非负最小二乘的边界解至多保留一个乘子，平行法向量不能重复抵消。
    var p1 = proj(a1), p2 = proj(a2);
    if (p1 * b1 >= p2 * b2) lam[a1] = p1;
    else lam[a2] = p2;
    return lam;
  }

  /**
   * 检验任意一点的 KKT 条件。KKT 是最优性判据，与求解算法无关：
   * 只用到该点的梯度、约束取值与由 KKT 方程反算的乘子，因此罚函数的结果、
   * 其它算法给出的点、甚至用户随手输入的点都能用同一套判据检查。
   * @param {Object} cfg {f, gs, x:[x,y], feasTol, statTol, complTol}
   * @returns {{x,y,f,gvals,gradF,gradGs,lambda,rv,residual,compl,vmax,complMax,
   *            active,feasible,statOk,dualOk,complOk,pass,fail}}
   */
  function kktCheck(cfg) {
    var f = cfg.f;
    if (typeof f !== 'function') throw new Error('缺少目标函数 f(x, y)');
    var gs = cfg.gs || [];
    if (!gs.length) throw new Error('至少需要一条约束 g(x, y) ≤ 0');
    var pt = cfg.x || [0, 0];
    var x = Number(pt[0]), y = Number(pt[1]);
    if (!isFinite(x) || !isFinite(y)) throw new Error('检验点必须是有限数');
    if (!isFinite(f(x, y))) throw new Error('该点处目标函数值不是有限数，请检查定义域');

    var feasTol = cfg.feasTol === undefined ? 1e-6 : Number(cfg.feasTol);
    var statTol = cfg.statTol === undefined ? 1e-2 : Number(cfg.statTol);
    var complTol = cfg.complTol === undefined ? 1e-4 : Number(cfg.complTol);

    var gvals = gs.map(function (g) { return g(x, y); });
    var gradF = grad2(f, x, y);
    var gradGs = gs.map(function (g) { return grad2(g, x, y); });
    if (gs.length > 2) throw new Error('最多支持两条约束');
    if (![feasTol, statTol, complTol].every(function (t) { return Number.isFinite(t) && t >= 0; }))
      throw new Error('判定容差必须是有限的非负数');
    if (!gvals.concat(gradF, ...gradGs).every(Number.isFinite))
      throw new Error('检验点处的约束或梯度无定义，请检查函数定义域');
    var lam = kktMultipliers(gradF, gradGs, gvals);

    var rv = [gradF[0], gradF[1]], i;
    for (i = 0; i < gs.length; i++) {
      rv[0] += lam[i] * gradGs[i][0];
      rv[1] += lam[i] * gradGs[i][1];
    }
    var residual = Math.sqrt(rv[0] * rv[0] + rv[1] * rv[1]);
    var compl = lam.map(function (l, j) { return l * gvals[j]; });
    var viol = gvals.map(function (v) { return Math.max(0, v); });
    var vmax = 0, complMax = 0;
    viol.forEach(function (v) { if (v > vmax) vmax = v; });
    compl.forEach(function (v) { if (Math.abs(v) > complMax) complMax = Math.abs(v); });

    var statOk = residual <= statTol;
    var feasible = vmax <= feasTol;
    var dualOk = lam.every(function (v) { return v >= 0; });
    var complOk = complMax <= complTol;
    var fail = [];
    if (!statOk) fail.push('平稳性');
    if (!feasible) fail.push('原始可行');
    if (!dualOk) fail.push('对偶可行');
    if (!complOk) fail.push('互补松弛');

    return {
      x: x, y: y, f: f(x, y), gvals: gvals, gradF: gradF, gradGs: gradGs,
      lambda: lam, rv: rv, residual: residual, compl: compl, viol: viol,
      vmax: vmax, complMax: complMax,
      // 起作用约束：gᵢ ≥ 0（含罚函数法特有的“略微落在可行域内”）
      active: gvals.map(function (v) { return v > -1e-5; }),
      feasible: feasible, statOk: statOk, dualOk: dualOk, complOk: complOk,
      pass: !fail.length, fail: fail
    };
  }

  /**
   * 外点罚函数求解器
   * @param {Object} cfg {f, gs:[g|…], x0:[x,y], mu0, factor, maxOuter, vtol, ktol,
   *                      innerIter, innerTol, innerSearch}
   * @returns {{steps,iterations,x,f,mu,vmax,kkt,lambdas,status,innerTotal}}
   */
  function constrSolve(cfg) {
    var f = cfg.f;
    if (typeof f !== 'function') throw new Error('缺少目标函数 f(x, y)');
    var gs = cfg.gs || [];
    if (!gs.length) throw new Error('至少需要一条约束 g(x, y) ≤ 0');
    if (gs.length > 2) throw new Error('本工作台最多支持两条约束');
    gs.forEach(function (g) {
      if (typeof g !== 'function') throw new Error('约束必须是函数 g(x, y)');
    });

    var mu0 = cfg.mu0 === undefined ? 1 : Number(cfg.mu0);
    var factor = cfg.factor === undefined ? 10 : Number(cfg.factor);
    var maxOuter = cfg.maxOuter === undefined ? 8 : cfg.maxOuter;
    var vtol = cfg.vtol === undefined ? 1e-6 : Number(cfg.vtol);
    var ktol = cfg.ktol === undefined ? 1e-3 : Number(cfg.ktol);
    var innerIter = cfg.innerIter === undefined ? 150 : cfg.innerIter;
    var innerTol = cfg.innerTol === undefined ? 1e-8 : Number(cfg.innerTol);
    var innerSearch = cfg.innerSearch === 'exact' ? 'exact' : 'armijo';

    if (!(mu0 > 0) || !isFinite(mu0)) throw new Error('初始罚因子 μ₀ 必须为正数');
    if (!(factor > 1) || !isFinite(factor)) throw new Error('罚因子放大系数必须大于 1');
    if (!Number.isSafeInteger(maxOuter) || maxOuter < 1 || maxOuter > 30) throw new Error('外层迭代上限请填写 1～30 的整数');
    if (!(vtol > 0) || !isFinite(vtol)) throw new Error('约束容差必须为正数');
    if (!(ktol > 0) || !isFinite(ktol)) throw new Error('KKT 容差必须为正数');
    if (!(innerTol > 0) || !isFinite(innerTol)) throw new Error('内层梯度容差必须为正数');

    var x0 = cfg.x0 || [0, 0];
    var x = [Number(x0[0]), Number(x0[1])];
    if (!isFinite(x[0]) || !isFinite(x[1])) throw new Error('初始点必须是有限数');
    if (!isFinite(f(x[0], x[1]))) throw new Error('初始点处函数值不是有限数，请检查定义域');

    /** 当前点的一份完整快照：罚函数值、违反量、乘子估计与平稳性残差 */
    function snapshot(k, mu, pt, iters, innerStatus) {
      var kc = kktCheck({ f: f, gs: gs, x: pt, feasTol: vtol });
      return {
        k: k, mu: mu, x: kc.x, y: kc.y, f: kc.f,
        penalty: penaltyAt(f, gs, mu, kc.x, kc.y),
        viol: kc.viol, vmax: kc.vmax,
        lambda: kc.lambda,
        lambdaPen: kc.viol.map(function (t) { return 2 * mu * t; }),
        kkt: kc.residual,
        innerIter: iters, innerStatus: innerStatus
      };
    }

    var steps = [snapshot(0, mu0, x, 0, null)];
    var k = 0, mu = mu0, status = 'running', innerTotal = 0;

    while (k < maxOuter) {
      var pen = (function (m) {
        return function (px, py) { return penaltyAt(f, gs, m, px, py); };
      })(mu);

      var inner;
      try {
        inner = unc2dSolve({
          method: 'bfgs', f: pen, x0: x, search: innerSearch,
          tol: innerTol, maxIter: innerIter
        });
      } catch (e) { status = 'diverged'; break; }
      innerTotal += inner.iterations;
      x = [inner.x[0], inner.x[1]];
      k++;
      var snap = snapshot(k, mu, x, inner.iterations, inner.status);
      steps.push(snap);

      if (!isFinite(snap.f) || Math.abs(snap.x) > 1e10 || Math.abs(snap.y) > 1e10) { status = 'diverged'; break; }
      if (snap.vmax <= vtol && snap.kkt <= Math.max(ktol, vtol)) { status = 'converged'; break; }
      if (mu * factor > 1e12) break;   // 罚因子已到浮点精度的极限，继续放大只会丢精度
      mu *= factor;
    }

    if (status === 'running') status = 'max_iter';
    var last = steps[steps.length - 1];
    return {
      steps: steps, iterations: k, x: [last.x, last.y], f: last.f,
      mu: last.mu, vmax: last.vmax, kkt: last.kkt, lambdas: last.lambda,
      status: status, innerTotal: innerTotal, maxOuter: maxOuter
    };
  }

  /* ============================================================
   * 二之五、启发式算法：模拟退火与遗传算法（二维盒约束）
   * 两者都不需要梯度，只在盒约束 x ∈ [a, b]、y ∈ [c, d] 内采样，
   * 因此天然适合多峰、不可导的目标函数；代价是函数求值次数远多于梯度法。
   * 随机数统一由 mulberry32 生成，固定种子即可完全复现。
   * ============================================================ */

  var HEUR_PRESETS = [
    {
      id: 'rastrigin', name: 'Rastrigin（多峰）',
      text: '20 + x^2 + y^2 - 10*(cos(2*pi*x) + cos(2*pi*y))',
      f: function (x, y) {
        return 20 + x * x + y * y - 10 * (Math.cos(2 * Math.PI * x) + Math.cos(2 * Math.PI * y));
      },
      bounds: { x: [-4, 4], y: [-4, 4] }, optimum: [0, 0], optimumF: 0,
      note: '大量等高的局部极小点像“陷阱”一样环绕全局最优点：梯度法会停在离起点最近的那个坑里，只有允许接受劣解的搜索才可能跳出去。'
    },
    {
      id: 'himmel', name: 'Himmelblau（四峰）',
      text: '(x^2+y-11)^2 + (x+y^2-7)^2',
      f: function (x, y) { var a = x * x + y - 11, b = x + y * y - 7; return a * a + b * b; },
      bounds: { x: [-5, 5], y: [-5, 5] }, optimum: [3, 2], optimumF: 0,
      note: '四个局部极小点的函数值都是 0：换一个随机种子，结果可能收敛到不同的最优点，这正是启发式算法随机性的直接体现。'
    },
    {
      id: 'bowl', name: '单峰二次（对照）',
      text: 'x^2 + 4*y^2',
      f: function (x, y) { return x * x + 4 * y * y; },
      bounds: { x: [-3, 3], y: [-3, 3] }, optimum: [0, 0], optimumF: 0,
      note: '单峰问题其实不需要启发式算法：这里作为对照，说明 SA / GA 在简单问题上要花掉几十倍的函数求值才能达到梯度法的精度。'
    }
  ];

  /** Metropolis 准则：Δ ≤ 0 时必接受，否则以 exp(−Δ/T) 的概率接受 */
  function metropolisAccept(delta, T) {
    if (!isFinite(delta)) return 0;
    if (delta <= 0) return 1;
    if (!(T > 0)) return 0;
    return Math.exp(-delta / T);
  }

  function checkBox(cfg, name) {
    var b = cfg.bounds;
    if (!b || !Array.isArray(b.x) || !Array.isArray(b.y) ||
        !(b.x[1] > b.x[0]) || !(b.y[1] > b.y[0]) ||
        !b.x.every(isFinite) || !b.y.every(isFinite)) {
      throw new Error(name + '的搜索范围必须满足 xₘᵢₙ < xₘₐₓ、yₘᵢₙ < yₘₐₓ 且为有限数');
    }
    return b;
  }

  /**
   * 模拟退火（连续型，高斯邻域）
   * @param {Object} cfg {f, bounds:{x:[lo,hi],y:[lo,hi]}, T0, cooling, markov, Tmin, seed, x0}
   * @returns {{steps,best,bestF,evaluations,levels,status,sigmas}}
   */
  function saSolve(cfg) {
    var f = cfg.f;
    if (typeof f !== 'function') throw new Error('缺少目标函数 f(x, y)');
    var bounds = checkBox(cfg, '模拟退火');
    var T0 = cfg.T0 === undefined ? 5 : Number(cfg.T0);
    var cooling = cfg.cooling === undefined ? 0.9 : Number(cfg.cooling);
    var markov = cfg.markov === undefined ? 40 : cfg.markov;
    var Tmin = cfg.Tmin === undefined ? 1e-2 : Number(cfg.Tmin);
    var seed = cfg.seed === undefined ? 1 : cfg.seed;
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Error('种子请填写 0～4294967295 的整数');
    var maxLevels = cfg.maxLevels === undefined ? 400 : cfg.maxLevels;

    if (!Number.isSafeInteger(maxLevels) || maxLevels < 1) throw new Error('温度层数须为正整数');
    if (!(T0 > 0) || !isFinite(T0)) throw new Error('初始温度 T₀ 必须为正数');
    if (!(cooling > 0 && cooling < 1)) throw new Error('降温系数必须在 (0, 1) 之间');
    if (!Number.isSafeInteger(markov) || markov < 1 || markov > 500) throw new Error('每个温度的步数请填写 1～500 的整数');
    if (!(Tmin > 0) || !(Tmin < T0)) throw new Error('终止温度必须为正数且小于初始温度');

    var rnd = mulberry32(seed);
    var span = [bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0]];
    var sigma = cfg.sigma > 0 ? Number(cfg.sigma) : Math.min(span[0], span[1]) * 0.12;

    function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    function gauss() {
      var u = 1 - rnd(), v = rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }

    var x = cfg.x0
      ? [Number(cfg.x0[0]), Number(cfg.x0[1])]
      : [bounds.x[0] + rnd() * span[0], bounds.y[0] + rnd() * span[1]];
    x = [clamp(x[0], bounds.x[0], bounds.x[1]), clamp(x[1], bounds.y[0], bounds.y[1])];
    var fx = f(x[0], x[1]);
    if (!isFinite(fx)) throw new Error('初始点处函数值不是有限数');

    var best = [x[0], x[1]], bestF = fx, evals = 1, level = 0;
    var steps = [{
      level: 0, T: T0, x: x[0], y: x[1], f: fx, bestF: bestF,
      best: best.slice(), acceptRate: null, points: [[x[0], x[1]]]
    }];

    while (level < maxLevels) {
      var T = T0 * Math.pow(cooling, level);
      if (T < Tmin) break;
      level++;
      var accepted = 0, points = [];
      for (var s = 0; s < markov; s++) {
        var cand = [
          clamp(x[0] + sigma * gauss(), bounds.x[0], bounds.x[1]),
          clamp(x[1] + sigma * gauss(), bounds.y[0], bounds.y[1])
        ];
        var fc = f(cand[0], cand[1]);
        evals++;
        if (!isFinite(fc)) continue;
        var d = fc - fx;
        if (metropolisAccept(d, T) > rnd()) {
          x = cand; fx = fc; accepted++;
          points.push([cand[0], cand[1]]);
          if (fc < bestF) { bestF = fc; best = [cand[0], cand[1]]; }
        }
      }
      steps.push({
        level: level, T: T, x: x[0], y: x[1], f: fx, bestF: bestF,
        best: best.slice(), acceptRate: accepted / markov, points: points
      });
    }

    return {
      steps: steps, best: best, bestF: bestF, evaluations: evals,
      levels: level, sigma: sigma, seed: seed,
      status: level < maxLevels ? 'converged' : 'max_iter'
    };
  }

  /**
   * 遗传算法（实数编码：锦标赛选择 + 算术交叉 + 高斯变异 + 精英保留）
   * @param {Object} cfg {f, bounds, popSize, generations, pc, pm, tournament, seed, mutateScale}
   * @returns {{steps,best,bestF,evaluations,generations,popSize,status}}
   */
  function gaSolve(cfg) {
    var f = cfg.f;
    if (typeof f !== 'function') throw new Error('缺少目标函数 f(x, y)');
    var bounds = checkBox(cfg, '遗传算法');
    var popSize = cfg.popSize === undefined ? 40 : cfg.popSize;
    var generations = cfg.generations === undefined ? 60 : cfg.generations;
    var pc = cfg.pc === undefined ? 0.9 : Number(cfg.pc);
    var pm = cfg.pm === undefined ? 0.2 : Number(cfg.pm);
    var tour = cfg.tournament === undefined ? 3 : cfg.tournament;
    var seed = cfg.seed === undefined ? 1 : cfg.seed;
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new Error('种子请填写 0～4294967295 的整数');
    var mutScale = cfg.mutateScale > 0 ? Number(cfg.mutateScale) : 0.08;

    if (!Number.isSafeInteger(popSize) || popSize < 4 || popSize > 200) throw new Error('种群规模请填写 4～200 的整数');
    if (!Number.isSafeInteger(generations) || generations < 1 || generations > 300) throw new Error('进化代数请填写 1～300 的整数');
    if (!(pc >= 0 && pc <= 1)) throw new Error('交叉概率必须在 [0, 1] 内');
    if (!(pm >= 0 && pm <= 1)) throw new Error('变异概率必须在 [0, 1] 内');
    if (!Number.isSafeInteger(tour) || tour < 2 || tour > popSize) throw new Error('锦标赛规模请填写 2～种群规模 的整数');

    var rnd = mulberry32(seed);
    var span = [bounds.x[1] - bounds.x[0], bounds.y[1] - bounds.y[0]];
    function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    function gauss() {
      var u = 1 - rnd(), v = rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    function makeInd(p) {
      var value = f(p[0], p[1]);
      if (!Number.isFinite(value)) throw new Error('采样点处函数值无效，请检查搜索范围与定义域');
      return { p: [p[0], p[1]], f: value };
    }
    function tournament(pop) {
      var bidx = Math.floor(rnd() * pop.length);
      for (var i = 1; i < tour; i++) {
        var j = Math.floor(rnd() * pop.length);
        if (pop[j].f < pop[bidx].f) bidx = j;
      }
      return pop[bidx];
    }

    var pop = [], i, evals = 0;
    for (i = 0; i < popSize; i++) {
      pop.push(makeInd([bounds.x[0] + rnd() * span[0], bounds.y[0] + rnd() * span[1]]));
      evals++;
    }
    if (!pop.every(function (ind) { return isFinite(ind.f); })) throw new Error('初始种群中存在非有限的函数值，请检查搜索范围');

    var best = pop[0].p.slice(), bestF = pop[0].f;
    var steps = [], gen;

    for (gen = 0; gen <= generations; gen++) {
      // 记录本代状态：最优、平均、多样性（个体坐标的离散程度）与全部个体位置
      var mean = 0, bestIdx = 0;
      for (i = 0; i < popSize; i++) {
        mean += pop[i].f;
        if (pop[i].f < pop[bestIdx].f) bestIdx = i;
      }
      mean /= popSize;
      if (pop[bestIdx].f < bestF || gen === 0) { bestF = pop[bestIdx].f; best = pop[bestIdx].p.slice(); }
      var cx = 0, cy = 0;
      for (i = 0; i < popSize; i++) { cx += pop[i].p[0]; cy += pop[i].p[1]; }
      cx /= popSize; cy /= popSize;
      var div = 0;
      for (i = 0; i < popSize; i++) {
        div += (pop[i].p[0] - cx) * (pop[i].p[0] - cx) + (pop[i].p[1] - cy) * (pop[i].p[1] - cy);
      }
      div = Math.sqrt(div / popSize);

      steps.push({
        gen: gen, best: best.slice(), bestF: bestF, meanF: mean, diversity: div,
        points: pop.map(function (ind) { return [ind.p[0], ind.p[1]]; })
      });
      if (gen === generations) break;

      var next = [makeInd(best.slice())];   // 精英保留：最优个体直接进入下一代，保证最优值单调不增
      evals++;
      while (next.length < popSize) {
        var p1 = tournament(pop), p2 = tournament(pop);
        var child = [p1.p[0], p1.p[1]];
        if (rnd() < pc) {
          var a = rnd();
          child[0] = a * p1.p[0] + (1 - a) * p2.p[0];
          child[1] = a * p1.p[1] + (1 - a) * p2.p[1];
        }
        for (var d = 0; d < 2; d++) {
          if (rnd() < pm) {
            child[d] += gauss() * mutScale * span[d];
          }
        }
        next.push(makeInd([
          clamp(child[0], bounds.x[0], bounds.x[1]),
          clamp(child[1], bounds.y[0], bounds.y[1])
        ]));
        evals++;
      }
      pop = next;
    }

    return {
      steps: steps, best: best, bestF: bestF, evaluations: evals,
      generations: generations, popSize: popSize, seed: seed,
      status: 'max_iter'
    };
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
    unc2dSolve: unc2dSolve,
    UNC2D_PRESETS: UNC2D_PRESETS,
    UNC2D_METHODS: UNC2D_METHODS,
    constrSolve: constrSolve,
    kktCheck: kktCheck,
    CONSTR_PRESETS: CONSTR_PRESETS,
    saSolve: saSolve,
    gaSolve: gaSolve,
    HEUR_PRESETS: HEUR_PRESETS,
    metropolisAccept: metropolisAccept,
    grad2: grad2,
    hess2: hess2,
    armijo2: armijo2,
    exactLine2: exactLine2,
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
