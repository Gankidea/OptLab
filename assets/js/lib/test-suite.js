/* ============================================================
 * OptLab 教学版 —— 自动化测试用例集
 * 同一份用例既可在浏览器「自检测试」页运行，也可用 Node 执行：
 *   node tests/run-tests.js
 * ============================================================ */
(function (root) {
  'use strict';

  function approx(a, b, tol) {
    return Math.abs(a - b) <= (tol === undefined ? 1e-6 : tol);
  }

  function run(lib) {
    var E = lib.expr, A = lib.algo;
    var U = (lib.util && lib.util.parseCSV) ? lib.util : (root.OptLab && root.OptLab.util);
    var results = [];

    function test(name, group, fn) {
      var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      try {
        var detail = fn();
        results.push({
          group: group, name: name, pass: true,
          detail: detail || '通过',
          ms: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0
        });
      } catch (e) {
        results.push({
          group: group, name: name, pass: false,
          detail: e.message || String(e),
          ms: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0
        });
      }
    }

    function assert(cond, msg) { if (!cond) throw new Error(msg || '断言失败'); }

    /* ---------- 表达式解析 ---------- */
    test('基本多项式求值', '表达式解析', function () {
      var f = E.compileUnary('2*x^2 + 1');
      assert(approx(f(3), 19), '2·3²+1 应为 19，实际 ' + f(3));
      return 'f(3) = 19';
    });

    test('隐式乘法 2x / 3(x+1)', '表达式解析', function () {
      assert(approx(E.compileUnary('2x')(4), 8), '2x 在 x=4 应为 8');
      assert(approx(E.compileUnary('3(x+1)')(2), 9), '3(x+1) 在 x=2 应为 9');
      return '2x=8，3(x+1)=9';
    });

    test('一元负号与幂的优先级', '表达式解析', function () {
      assert(approx(E.compileUnary('-x^2')(2), -4), '-x^2 应解析为 -(x^2)');
      assert(approx(E.compileUnary('(-x)^2')(2), 4), '(-x)^2 应为 4');
      return '-2² = −4；( −2)² = 4';
    });

    test('常量 pi 与函数调用', '表达式解析', function () {
      assert(approx(E.compileUnary('sin(pi/2)')(0), 1, 1e-9), 'sin(pi/2) 应为 1');
      assert(approx(E.compileUnary('exp(0) + ln(e)')(0), 2, 1e-9), 'exp(0)+ln(e) 应为 2');
      return 'sin(π/2)=1，exp(0)+ln(e)=2';
    });

    test('非法表达式应抛出异常', '表达式解析', function () {
      var threw = false;
      try { E.compileUnary('x^^2'); } catch (e) { threw = true; }
      assert(threw, 'x^^2 应抛出语法错误');
      return '正确捕获语法错误';
    });

    test('中心差分导数精度', '表达式解析', function () {
      var f = E.compileUnary('x^3 - 2*x');
      assert(approx(E.deriv(f, 2), 10, 1e-4), 'f′(2) 应为 10，实际 ' + E.deriv(f, 2));
      assert(approx(E.deriv2(f, 2), 12, 1e-2), 'f″(2) 应为 12，实际 ' + E.deriv2(f, 2));
      return 'f′(2)=10，f″(2)=12';
    });

    /* ---------- 区间消去 ---------- */
    var fq = E.compileUnary('(x-2)^2 + 1');
    var dfq = function (x) { return E.deriv(fq, x); };

    test('黄金分割法定位极小点', '区间消去', function () {
      var r = A.rangeSearch({ method: 'golden', f: fq, df: dfq, a: 0, b: 5, eps: 1e-4 });
      assert(r.status === 'converged', '应正常收敛');
      assert(Math.abs(r.x - 2) < 1e-4, 'x* 应接近 2，实际 ' + r.x);
      assert(r.length <= 1e-4, '末区间长度应 ≤ ε');
      return 'x* = ' + r.x.toFixed(6) + '，迭代 ' + r.iterations + ' 次';
    });

    test('斐波那契法末区间不超过精度', '区间消去', function () {
      var r = A.rangeSearch({ method: 'fibonacci', f: fq, df: dfq, a: 0, b: 5, eps: 1e-3 });
      assert(r.status === 'converged', '应正常收敛');
      assert(r.length <= 1e-3, '末区间长度 ' + r.length + ' 应 ≤ 1e-3');
      assert(Math.abs(r.x - 2) < 1e-2, 'x* 应接近 2');
      return 'x* = ' + r.x.toFixed(6) + '，L = ' + r.length.toExponential(2);
    });

    test('二分法迭代次数符合 log2(L/ε)', '区间消去', function () {
      var r = A.rangeSearch({ method: 'bisection', f: fq, df: dfq, a: 0, b: 5, eps: 1e-4 });
      var theory = Math.ceil(Math.log2(5 / 1e-4));
      assert(Math.abs(r.iterations - theory) <= 2, '迭代次数 ' + r.iterations + ' 应接近 ' + theory);
      return '实际 ' + r.iterations + ' 次，理论 ≈ ' + theory + ' 次';
    });

    test('黄金分割迭代次数符合 0.618 规律', '区间消去', function () {
      var r = A.rangeSearch({ method: 'golden', f: fq, df: dfq, a: 0, b: 5, eps: 1e-6 });
      var theory = Math.ceil(Math.log(1e-6 / 5) / Math.log(0.618));
      assert(Math.abs(r.iterations - theory) <= 2, '迭代次数 ' + r.iterations + ' 应接近 ' + theory);
      return '实际 ' + r.iterations + ' 次，理论 ≈ ' + theory + ' 次';
    });

    test('区间长度单调不增', '区间消去', function () {
      var r = A.rangeSearch({ method: 'golden', f: fq, df: dfq, a: 0, b: 5, eps: 1e-5 });
      for (var i = 1; i < r.steps.length; i++) {
        assert(r.steps[i].len <= r.steps[i - 1].len + 1e-12, '第 ' + i + ' 步区间变大了');
      }
      return '共 ' + r.steps.length + ' 个状态，长度单调';
    });

    test('非法区间应报错', '区间消去', function () {
      var threw = false;
      try { A.rangeSearch({ method: 'golden', f: fq, df: dfq, a: 5, b: 0, eps: 1e-4 }); } catch (e) { threw = true; }
      assert(threw, 'a > b 时应抛出异常');
      return '正确拒绝 a > b';
    });

    /* ---------- 导数法 ---------- */
    var g = E.compileUnary('x^2 - 4*x + 4');

    test('梯度下降收敛到极小点', '导数法', function () {
      var r = A.pointSearch({ method: 'gd', f: g, x0: 0, alpha: 0.2, tol: 1e-6, maxIter: 80 });
      assert(r.status === 'converged', '应收敛，实际 ' + r.status);
      assert(Math.abs(r.x - 2) < 1e-5, 'x* 应接近 2');
      return 'x* = ' + r.x.toFixed(8) + '，迭代 ' + r.iterations + ' 次';
    });

    test('牛顿法二次函数一步到位', '导数法', function () {
      var r = A.pointSearch({ method: 'newton', f: g, x0: 0, tol: 1e-8, maxIter: 20 });
      assert(r.iterations <= 2, '二次函数上牛顿法应在 1~2 步收敛，实际 ' + r.iterations);
      assert(Math.abs(r.x - 2) < 1e-6, 'x* 应接近 2');
      return '迭代 ' + r.iterations + ' 次到 x* = ' + r.x.toFixed(8);
    });

    test('割线法超线性收敛', '导数法', function () {
      var r = A.pointSearch({ method: 'secant', f: g, x0: 0, xPrev: 1, tol: 1e-6, maxIter: 40 });
      assert(r.status === 'converged', '应收敛');
      assert(r.iterations <= 6, '割线法应在数步内收敛，实际 ' + r.iterations);
      return '迭代 ' + r.iterations + ' 次';
    });

    test('学习率过大时发散可被检测', '导数法', function () {
      var r = A.pointSearch({ method: 'gd', f: g, x0: 0, alpha: 3, tol: 1e-6, maxIter: 30 });
      assert(r.status === 'diverged' || r.status === 'max_iter', '应报告发散或未收敛，实际 ' + r.status);
      return '状态：' + r.status;
    });

    test('牛顿法在二阶导为零处终止', '导数法', function () {
      var fl = E.compileUnary('x');
      var r = A.pointSearch({ method: 'newton', f: fl, x0: 0, tol: 1e-6, maxIter: 10 });
      assert(r.status === 'breakdown', '线性函数二阶导为 0，应报告失效，实际 ' + r.status);
      return '正确识别 f″ ≈ 0';
    });

    /* ---------- 线性规划 ---------- */
    test('标准形单纯形法求最优解', '线性规划', function () {
      var r = A.lpSolve({
        c: [2, 3],
        A: [[1, 2], [4, 0], [0, 4]],
        b: [8, 16, 12],
        rel: ['<=', '<=', '<='],
        sense: 'max'
      });
      assert(r.status === 'optimal', '应得到最优解，实际 ' + r.status);
      assert(approx(r.objective, 14, 1e-6), 'z* 应为 14，实际 ' + r.objective);
      assert(approx(r.solution[0], 4, 1e-6) && approx(r.solution[1], 2, 1e-6), '最优解应为 (4,2)');
      return 'x* = (4, 2)，z* = 14';
    });

    test('两阶段法处理 ≥ 约束', '线性规划', function () {
      var r = A.lpSolve({
        c: [1, 1],
        A: [[2, 1], [1, 3]],
        b: [4, 6],
        rel: ['>=', '>='],
        sense: 'min'
      });
      assert(r.status === 'optimal', '应得到最优解');
      assert(Math.abs(r.objective - 2.8) < 1e-6, 'z* 应为 2.8，实际 ' + r.objective);
      return 'z* = 2.8，解为 (' + r.solution.map(function (v) { return v.toFixed(2); }).join(', ') + ')';
    });

    test('识别无可行解', '线性规划', function () {
      var r = A.lpSolve({
        c: [1, 1], A: [[1, 1], [1, 1]], b: [1, 3], rel: ['<=', '>='], sense: 'max'
      });
      assert(r.status === 'infeasible', '应判定无可行解，实际 ' + r.status);
      return '第一阶段 w > 0，正确判定不可行';
    });

    test('识别无界问题', '线性规划', function () {
      var r = A.lpSolve({ c: [1, 1], A: [[1, -1]], b: [1], rel: ['<='], sense: 'max' });
      assert(r.status === 'unbounded', '应判定无界，实际 ' + r.status);
      return '入基列无正元素，正确判定无界';
    });

    test('等式约束的可行性', '线性规划', function () {
      var r = A.lpSolve({ c: [1, 1], A: [[1, 1]], b: [4], rel: ['='], sense: 'min' });
      assert(r.status === 'optimal', '应得到最优解');
      assert(Math.abs(r.objective - 4) < 1e-6, 'z* 应为 4，实际 ' + r.objective);
      return 'x₁ + x₂ = 4 上的最优值为 4';
    });

    test('目标值序列单调不劣', '线性规划', function () {
      var r = A.lpSolve({
        c: [2, 3], A: [[1, 2], [4, 0], [0, 4]], b: [8, 16, 12],
        rel: ['<=', '<=', '<='], sense: 'max'
      });
      var prev = -Infinity;
      r.steps.forEach(function (s) {
        assert(s.objective >= prev - 1e-9, '最大化问题目标值不应下降');
        prev = s.objective;
      });
      return '共 ' + r.steps.length + ' 张单纯形表，目标值单调不减';
    });

    test('二维可行域裁剪', '线性规划', function () {
      var reg = A.feasibleRegion2D([[1, 2], [4, 0], [0, 4]], [8, 16, 12], ['<=', '<=', '<=']);
      assert(reg.polygon.length >= 3, '可行域应为多边形');
      var inside = function (x, y) { return x + 2 * y <= 8 + 1e-9 && 4 * x <= 16 + 1e-9 && 4 * y <= 12 + 1e-9; };
      reg.polygon.forEach(function (p) { assert(inside(p[0], p[1]), '顶点 (' + p + ') 应满足全部约束'); });
      return '顶点数 ' + reg.polygon.length + '，均满足约束';
    });

    /* ---------- SVM ---------- */
    test('线性可分数据完全正确分类', '支持向量机', function () {
      var r = A.mulberry32(11);
      var X = [], y = [];
      for (var i = 0; i < 16; i++) { X.push([1.4 + r() * 0.7, 1.4 + r() * 0.7]); y.push(1); }
      for (var j = 0; j < 16; j++) { X.push([-1.4 - r() * 0.7, -1.4 - r() * 0.7]); y.push(-1); }
      var m = A.smo({ X: X, y: y, C: 1, tol: 0.01, maxUpdates: 200 });
      assert(m.accuracy === 1, '训练准确率应为 100%，实际 ' + m.accuracy);
      assert(m.supportVectors.length >= 2, '至少应有两个支持向量');
      return '准确率 100%，支持向量 ' + m.supportVectors.length + ' 个，更新 ' + m.iterations + ' 次';
    });

    test('RBF 核处理非线性数据', '支持向量机', function () {
      var X = [], y = [];
      for (var i = 0; i < 20; i++) {
        var a = i / 20 * Math.PI * 2;
        X.push([Math.cos(a) * 0.6, Math.sin(a) * 0.6]); y.push(1);
      }
      for (var j = 0; j < 20; j++) {
        var b = j / 20 * Math.PI * 2;
        X.push([Math.cos(b) * 2.1, Math.sin(b) * 2.1]); y.push(-1);
      }
      var m = A.smo({ X: X, y: y, C: 10, tol: 0.01, maxUpdates: 400, kernel: { type: 'rbf', gamma: 1 } });
      assert(m.accuracy >= 0.95, 'RBF 核准确率应 ≥ 95%，实际 ' + m.accuracy);
      return '准确率 ' + (m.accuracy * 100).toFixed(1) + '%，支持向量 ' + m.supportVectors.length + ' 个';
    });

    test('SMO 满足 KKT 条件', '支持向量机', function () {
      var r = A.mulberry32(5);
      var X = [], y = [];
      for (var i = 0; i < 14; i++) { X.push([1.2 + r(), 1.2 + r()]); y.push(1); }
      for (var j = 0; j < 14; j++) { X.push([-1.2 - r(), -1.2 - r()]); y.push(-1); }
      var m = A.smo({ X: X, y: y, C: 1, tol: 0.02, maxUpdates: 300 });
      var viol = 0;
      for (var k = 0; k < X.length; k++) {
        var f = m.decision(X[k]);
        var rr = y[k] * (f - y[k]);
        if ((rr < -0.02 && m.alpha[k] < 1 - 1e-9) || (rr > 0.02 && m.alpha[k] > 1e-9)) viol++;
      }
      assert(viol === 0, '仍存在 ' + viol + ' 个违反 KKT 的样本');
      return '全部 ' + X.length + ' 个样本满足 KKT';
    });

    test('乘子满足 0 ≤ α ≤ C', '支持向量机', function () {
      var X = [[1, 1], [2, 1.5], [-1, -1], [-2, -1.5], [0.5, -1]];
      var y = [1, 1, -1, -1, -1];
      var m = A.smo({ X: X, y: y, C: 0.6, tol: 0.01, maxUpdates: 100 });
      m.alpha.forEach(function (a) {
        assert(a >= -1e-9 && a <= 0.6 + 1e-9, 'α = ' + a + ' 越界');
      });
      return '全部乘子位于 [0, 0.6]';
    });

    /* ---------- 神经网络 ---------- */
    test('Adam 训练损失显著下降', '神经网络', function () {
      var X = [], Y = [];
      for (var i = 0; i < 32; i++) {
        var x = -3 + 6 * i / 31;
        X.push([x]); Y.push([Math.sin(x)]);
      }
      var m = A.trainMLP({ X: X, Y: Y, layers: [1, 10, 8, 1], acts: ['tanh', 'tanh'], optimizer: 'adam', lr: 0.02, epochs: 200, seed: 3 });
      assert(m.finalLoss < m.lossHistory[0] * 0.2, '损失应下降 80% 以上，初始 ' + m.lossHistory[0] + '，最终 ' + m.finalLoss);
      assert(isFinite(m.predict(0)), '预测值应为有限数');
      return '损失 ' + m.lossHistory[0].toFixed(4) + ' → ' + m.finalLoss.toFixed(6);
    });

    test('四种优化器均可运行且损失下降', '神经网络', function () {
      var X = [], Y = [];
      for (var i = 0; i < 24; i++) { var x = -2 + 4 * i / 23; X.push([x]); Y.push([Math.cos(x)]); }
      var res = [];
      ['sgd', 'momentum', 'rmsprop', 'adam'].forEach(function (o) {
        var m = A.trainMLP({ X: X, Y: Y, layers: [1, 8, 4, 1], acts: ['tanh', 'tanh'], optimizer: o, lr: 0.02, epochs: 120, seed: 9 });
        assert(m.finalLoss < m.lossHistory[0], o + ' 的损失未下降');
        res.push(o + ' ' + m.finalLoss.toFixed(4));
      });
      return res.join('，');
    });

    test('相同随机种子结果可复现', '神经网络', function () {
      var X = [], Y = [];
      for (var i = 0; i < 20; i++) { X.push([i / 10]); Y.push([Math.sin(i / 10)]); }
      var cfg = { X: X, Y: Y, layers: [1, 6, 1], acts: ['tanh'], optimizer: 'momentum', lr: 0.01, epochs: 40, seed: 123 };
      var a = A.trainMLP(cfg);
      var b = A.trainMLP(cfg);
      assert(Math.abs(a.finalLoss - b.finalLoss) < 1e-12, '两次训练损失应完全一致');
      return '两次训练最终损失均为 ' + a.finalLoss.toFixed(8);
    });

    /* ---------- 应用实践：最小二乘 + 一维搜索定价 ---------- */
    test('线性最小二乘精确恢复直线', '应用实践', function () {
      var xs = [10, 12, 14, 16, 18, 20], ys = xs.map(function (x) { return 100 - 2 * x; });
      var f = A.linearFit(xs, ys);
      assert(approx(f.a, 100, 1e-9) && approx(f.b, -2, 1e-9), 'a、b 应为 100 与 −2，实际 ' + f.a + ', ' + f.b);
      assert(approx(f.r2, 1, 1e-12) && approx(f.rmse, 0, 1e-12), '精确直线 R² 应为 1');
      return 'a = ' + f.a + '，b = ' + f.b + '，R² = ' + f.r2;
    });

    test('带噪声拟合的 R² 与残差', '应用实践', function () {
      var f = A.linearFit([10, 12, 14, 16, 18, 20], [120, 104, 90, 76, 60, 45]);
      assert(f.b < 0, '需求斜率应为负');
      assert(f.r2 > 0.99 && f.r2 < 1, 'R² 应在 (0.99, 1) 内，实际 ' + f.r2);
      assert(f.rmse > 0 && f.rmse < 2, '均方根误差应在 0～2 之间，实际 ' + f.rmse);
      return 'q = ' + f.a.toFixed(3) + ' − ' + Math.abs(f.b).toFixed(3) + 'p，R² = ' + f.r2.toFixed(4);
    });

    test('黄金分割搜索的最优价与解析解一致', '应用实践', function () {
      var f = A.linearFit([10, 12, 14, 16, 18, 20], [120, 104, 90, 76, 60, 45]);
      var c = 6, eps = 0.01;
      var pi = function (p) { return (p - c) * (f.a + f.b * p); };
      var analytic = -(f.a - f.b * c) / (2 * f.b);
      var r = A.rangeSearch({ method: 'golden', f: function (p) { return -pi(p); }, df: function () { return 0; }, a: 5, b: 30, eps: eps });
      assert(r.status === 'converged', '搜索应收敛');
      assert(Math.abs(r.x - analytic) <= eps / 2 + 1e-9, '搜索价 ' + r.x + ' 与解析解 ' + analytic + ' 相差应 ≤ ε/2');
      return 'p* = ' + r.x.toFixed(5) + '，解析解 ' + analytic.toFixed(5) + '，误差 ' + Math.abs(r.x - analytic).toExponential(2);
    });

    test('最小二乘拒绝少于两个样本', '应用实践', function () {
      var threw = false;
      try { A.linearFit([1], [2]); } catch (e) { threw = true; }
      assert(threw, '单点拟合应抛出异常');
      return '正确拒绝 n < 2';
    });

    /* ---------- 回归测试 ---------- */
    test('CSV 解析：引号、逗号与空行', '数据与工具', function () {
      var rows = U.parseCSV('x,y,label\n1,2,+1\n"a,b",-3,-1\n\n2,4,+1');
      assert(rows.length === 4, '应为 4 行，实际 ' + rows.length);
      assert(rows[2][0] === 'a,b' && rows[2][1] === '-3', '引号内逗号不应拆列');
      return JSON.stringify(rows[2]);
    });

    test('CSV 解析：BOM 与 CRLF', '数据与工具', function () {
      var rows = U.parseCSV('\ufeffa,b\r\n1,2\r\n');
      assert(rows.length === 2 && rows[0][0] === 'a' && rows[1][1] === '2', 'BOM/CRLF 应被正确处理');
      return JSON.stringify(rows);
    });

    /* ---------- 数据与存储：账户、记录、导入、笔记、设置 ---------- */
    var store, memory;
    var note = root.OptLab && root.OptLab.note;
    var ai = root.OptLab && root.OptLab.assistant;

    // 每条用例单独持有内存存储，不读写浏览器账户，也不替换全局 localStorage。
    function withStore(fn) {
      var data = new Map();
      memory = {
        getItem: function (k) { return data.has(k) ? data.get(k) : null; },
        setItem: function (k, v) { data.set(k, String(v)); },
        removeItem: function (k) { data.delete(k); }
      };
      store = root.OptLab.createStore(memory);
      return fn();
    }

    function seedUser() {
      var r = store.register('甲乙', 'a@b.cn', '123456');
      assert(r.ok, '注册失败：' + (r.error || ''));
      return r.user;
    }
    function recOf(lab, params) {
      return { title: 'T-' + lab, lab: lab || 'range', method: 'golden', params: params || {}, metrics: { iterations: 1 } };
    }

    test('存储：注册校验拒绝弱口令与非法邮箱', '数据与工具', function () {
      return withStore(function () {
        assert(!store.register('甲', 'a@b.cn', '123456').ok, '单字用户名应被拒绝');
        assert(!store.register('甲乙', 'a@b', '123456').ok, '非法邮箱应被拒绝');
        assert(!store.register('甲乙', 'a@b.cn', '12345').ok, '5 位密码应被拒绝');
        var r = store.register('甲乙', 'a@b.cn', '123456');
        assert(r.ok && store.current() && store.current().email === 'a@b.cn', '正常注册应自动登录');
        return '三类非法输入被拒，正常注册成功并自动登录';
      });
    });

    test('存储：邮箱判重忽略大小写', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        var r = store.register('丙丁', 'A@B.CN', '123456');
        assert(!r.ok && r.error === '该邮箱已注册', '大小写不同的同一邮箱应判重');
        return 'A@B.CN 与 a@b.cn 判为同一账号';
      });
    });

    test('存储：登录失败分支与用户名登录', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        store.logout();
        assert(!store.login('nobody@x.cn', '123456').ok, '不存在的账号应失败');
        assert(!store.login('a@b.cn', '000000').ok, '错误密码应失败');
        var r = store.login('甲乙', '123456');
        assert(r.ok && store.current().name === '甲乙', '应支持按用户名登录');
        return '不存在账号/错误密码被拒，用户名登录成功';
      });
    });

    test('存储：访客升级时迁移记录与笔记', '数据与工具', function () {
      return withStore(function () {
        assert(store.loginGuest().ok, '访客登录失败');
        store.addRecord(recOf('range', { a: 0, b: 1 }));
        store.saveNote({ title: '访客笔记', content: '内容' });
        var r = store.register('新同学', 'n@x.cn', '123456');
        assert(r.ok, '注册失败：' + (r.error || ''));
        assert(store.records().length === 1 && store.notes().length === 1, '访客数据应全部迁移');
        assert(store.allRecords()[0].migratedFrom === 'guest', '应留下迁移标记');
        return '2 类数据各 1 条全部迁移，标记 migratedFrom=guest';
      });
    });

    test('存储：同一实验重复保存只留一条', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        var cfg = { title: 'T', lab: 'point', method: 'gd', params: { x0: 0, alpha: 0.2 }, metrics: { iterations: 3 } };
        store.addRecord(cfg);
        var dup = store.addRecord(cfg);
        assert(dup && dup.existed === true, '重复保存应返回已有记录并标记 existed');
        assert(store.records().length === 1, '记录数应为 1，实际 ' + store.records().length);
        return '第二次保存被识别为已存在';
      });
    });

    test('存储：参数键序不同仍判为同一实验', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        store.addRecord(recOf('point', { x0: 0, alpha: 0.2 }));
        var dup = store.addRecord(recOf('point', { alpha: 0.2, x0: 0 }));
        assert(dup && dup.existed === true, '键序不同的同组参数应去重');
        assert(store.records().length === 1, '记录数应为 1，实际 ' + store.records().length);
        return '键序 {x0,alpha} 与 {alpha,x0} 判定为同一实验';
      });
    });

    test('存储：每人 200 条上限只截断本人', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        for (var i = 0; i < 205; i++) store.addRecord({ title: 'c' + i, lab: 'range', method: 'golden', params: { i: i }, metrics: {} });
        var list = store.records();
        assert(list.length === 200, '应只保留 200 条，实际 ' + list.length);
        assert(list[0].title === 'c204' && list[199].title === 'c5', '应保留最新的 200 条');
        store.logout();
        assert(store.register('丙丁', 'c@d.cn', '123456').ok, '新账号注册失败');
        assert(store.records().length === 0, '新账号不应看到他人记录');
        assert(store.allRecords().length === 200, '他人记录不应被截断');
        return '205 条截断为最新 200 条，跨用户不误删';
      });
    });

    test('存储：导入跳过非法记录与重复 id', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        var bad = store.importRecords([{ lab: 'zzz', title: 'x' }, { lab: 'nn' }]);
        assert(bad.ok && bad.added === 0 && bad.skipped === 2, '非法记录应全部跳过');
        assert(store.importRecords({ id: 'i1', title: 'A', lab: 'nn' }).added === 1, '单条对象应导入成功');
        var again = store.importRecords({ id: 'i1', title: 'A', lab: 'nn' });
        assert(again.added === 0 && again.skipped === 1, '重复 id 应跳过');
        return '非法 2 条跳过，合法 1 条导入，重复 1 条跳过';
      });
    });

    test('存储：导入超出上限时统计 limited', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        for (var i = 0; i < 199; i++) store.addRecord({ title: 'p' + i, lab: 'range', method: 'golden', params: { i: i }, metrics: {} });
        var r = store.importRecords([
          { id: 'x1', title: 'X1', lab: 'nn' },
          { id: 'x2', title: 'X2', lab: 'nn' },
          { id: 'x3', title: 'X3', lab: 'nn' }
        ]);
        assert(r.ok && r.added === 1 && r.limited === 2, '应导入 1 条、超限 2 条，实际 ' + JSON.stringify(r));
        return 'added=1，limited=2';
      });
    });

    test('存储：跨用户隔离，删除与清空互不影响', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        var rec = store.addRecord(recOf('range', { a: 0, b: 2 }));
        store.logout();
        store.register('丙丁', 'c@d.cn', '123456');
        assert(store.records().length === 0, '新账号看不到他人记录');
        assert(store.removeRecord(rec.id) === true && store.clearRecords() === true, '删除与清空接口应可用');
        store.logout();
        assert(store.login('a@b.cn', '123456').ok, '原账号应能登录');
        assert(store.records().length === 1, '原账号记录应完好');
        return 'B 账号删除/清空后 A 的记录仍为 1 条';
      });
    });

    test('存储：写入失败时显式报错而非静默成功', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        memory.setItem = function () { throw new Error('QuotaExceeded'); };
        var res = {
            add: store.addRecord(recOf('range', {})),
            note: store.saveNote({ title: 'n', content: 'c' }),
            settings: store.setSettings({ llmEnabled: true }),
            imp: store.importRecords([{ id: 'z1', title: 'Z', lab: 'nn' }])
        };
        assert(res.add === null, 'addRecord 应返回 null');
        assert(res.note === null, 'saveNote 应返回 null');
        assert(res.settings === null, 'setSettings 应返回 null');
        assert(res.imp.ok === false, 'importRecords 应返回失败');
        return '四类写入均显式失败，无静默成功';
      });
    });

    test('存储：CSV 导出做注入前缀与引号转义', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        store.addRecord({ title: '=cmd|x', lab: 'range', method: 'a"b', params: {}, metrics: { k: 1 } });
        var cell = store.toCSV(store.records()).split('\r\n')[1];
        assert(cell.indexOf("\"'=cmd|x\"") >= 0, '= 开头的字段应加单引号前缀');
        assert(cell.indexOf('a""b') >= 0, '双引号应转义为两个双引号');
        return cell.slice(0, 28) + '…';
      });
    });

    test('存储：同一记录重复生成笔记时新建而非覆盖', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        var n1 = store.saveNote({ title: 'N', content: 'A', recordId: 'r1' });
        var n2 = store.saveNote({ title: 'N', content: 'B', recordId: 'r1' });
        assert(store.notes().length === 2, '同一记录重复生成应各存一篇，实际 ' + store.notes().length);
        assert(n1.id !== n2.id, '两篇笔记应有不同 id');
        var first = store.notes().filter(function (n) { return n.id === n1.id; })[0];
        assert(first.content === 'A', '旧笔记不应被新生成的内容覆盖');
        // 按 id 保存是“编辑”，仍应更新原笔记而不新增
        var edited = store.saveNote({ id: n1.id, title: 'N', content: 'A2', recordId: 'r1' });
        assert(store.notes().length === 2 && edited.content === 'A2', '编辑保存应更新原笔记');
        return '生成 2 篇互不覆盖，编辑仍按 id 更新';
      });
    });

    test('存储：保存不存在的笔记 id 返回 null', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        assert(store.saveNote({ id: 'nope', title: 'x', content: 'y' }) === null, '未知 id 不应新建笔记');
        assert(store.notes().length === 0, '不应产生孤儿笔记');
        return '未知 id 被拒绝，未产生孤儿数据';
      });
    });

    test('存储：设置读取合并默认值', '数据与工具', function () {
      return withStore(function () {
        var d = store.getSettings();
        assert(d.llmEnabled === false && d.llmModel === 'deepseek-chat', '默认值应完整');
        var s = store.setSettings({ llmEnabled: true });
        assert(s && s.llmEnabled === true && s.llmBase === d.llmBase, '局部修改不应丢掉其他默认项');
        return '默认 4 项，局部修改后其余保持';
      });
    });

    test('存储：统计按当前账号与模块归类', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        store.addRecord(recOf('nn', { lr: 0.1 }));
        store.addRecord(recOf('nn', { lr: 0.2 }));
        store.saveNote({ title: 'n', content: 'c' });
        var s = store.stats();
        assert(s.records === 2 && s.notes === 1 && s.byLab.nn === 2, '统计结果不符：' + JSON.stringify(s));
        return '记录 2、笔记 1、nn 模块 2';
      });
    });

    test('非单峰区间检出多个极值点', '回归修复', function () {
      var n1 = A.countExtrema(Math.sin, 0, 20, 81);
      var n2 = A.countExtrema(function (x) { return (x - 2) * (x - 2); }, 0, 5, 81);
      assert(n1 >= 6, 'sin 在 [0,20] 应有 ≥6 个极值点，实际 ' + n1);
      assert(n2 === 1, '抛物线应只有 1 个极值点，实际 ' + n2);
      return 'sin[0,20]：' + n1 + ' 个；抛物线：' + n2 + ' 个';
    });

    test('非单峰区间上黄金分割仍终止于区间内', '回归修复', function () {
      var r = A.rangeSearch({ method: 'golden', f: Math.sin, df: Math.cos, a: 0, b: 20, eps: 1e-4 });
      assert(r.status === 'converged' && r.x >= 0 && r.x <= 20, '应收敛到区间内一点');
      assert(approx(Math.cos(r.x), 0, 1e-2), '该点应是某个驻点');
      return '收敛到 x = ' + r.x.toFixed(4) + '（局部极小）';
    });

    test('区间搜索末步不再含试探点', '回归修复', function () {
      var r = A.rangeSearch({ method: 'golden', f: function (x) { return (x - 2) * (x - 2) + 1; }, df: function (x) { return 2 * (x - 2); }, a: 0, b: 5, eps: 1e-4 });
      var last = r.steps[r.steps.length - 1];
      assert(last.final === true && last.a1 === null && last.b1 === null, '末步 a₁/b₁ 应为空');
      assert(r.steps[r.steps.length - 2].a1 !== null && r.steps[r.steps.length - 2].a1 >= r.steps[r.steps.length - 2].a - 1e-12, '末次试探点应落在该行区间内');
      return 'k = ' + r.iterations + '，末区间 ' + r.length.toExponential(2);
    });

    test('割线法两点相同时判定失效', '回归修复', function () {
      var r = A.pointSearch({ method: 'secant', f: function (x) { return (x - 2) * (x - 2); }, x0: 1, xPrev: 1, tol: 1e-6, maxIter: 20 });
      assert(r.status === 'breakdown', 'x₋₁ = x₀ 应判定 breakdown，实际 ' + r.status);
      return '状态 breakdown，未产生 NaN';
    });

    test('SMO 拒绝非正的 C 与容差', '回归修复', function () {
      var X = [[0, 0], [1, 1]], y = [1, -1], threw = 0;
      try { A.smo({ X: X, y: y, C: -1, kernel: { type: 'linear' } }); } catch (e) { threw++; }
      try { A.smo({ X: X, y: y, C: 1, tol: 0, kernel: { type: 'linear' } }); } catch (e) { threw++; }
      assert(threw === 2, 'C ≤ 0 与 tol ≤ 0 都应抛出异常，实际 ' + threw);
      return '负 C 与零容差均被拒绝';
    });

    test('SMO 更新上限过少时标记未收敛', '回归修复', function () {
      var rng = A.mulberry32(1), X = [], y = [];
      for (var i = 0; i < 10; i++) { X.push([1.55 + rng() * 0.5, 1.5 + rng() * 0.5]); y.push(1); X.push([-1.55 - rng() * 0.5, -1.5 - rng() * 0.5]); y.push(-1); }
      var s1 = A.smo({ X: X, y: y, C: 1, tol: 0.01, maxUpdates: 3, kernel: { type: 'linear' } });
      var s2 = A.smo({ X: X, y: y, C: 1, tol: 0.01, maxUpdates: 200, kernel: { type: 'linear' } });
      assert(s1.converged === false && s1.iterations === 3, '上限 3 次应标记未收敛');
      assert(s2.converged === true && s2.accuracy === 1, '上限 200 次应收敛且全对');
      return '上限 3：未收敛；上限 200：' + s2.iterations + ' 次后收敛';
    });

    test('无可行解结果含合法迭代次数字段', '回归修复', function () {
      var r = A.lpSolve({ c: [1, 1], A: [[1, 1], [1, 1]], b: [1, 3], rel: ['<=', '>='], sense: 'max' });
      assert(r.status === 'infeasible' && r.phase1 === true, '应为无可行解且标记第一阶段');
      assert(typeof r.iterations === 'number' && isFinite(r.iterations), 'iterations 应为数字，实际 ' + r.iterations);
      return 'infeasible，第一阶段 ' + r.iterations + ' 次迭代';
    });

    test('三变量线性规划最优解', '回归修复', function () {
      var r = A.lpSolve({ c: [2, 3, 0], A: [[1, 2, 0], [4, 0, 0], [0, 4, 0]], b: [8, 16, 2], rel: ['<=', '<=', '<='], sense: 'max' });
      assert(r.status === 'optimal', '应求得最优解');
      assert(approx(r.solution[0], 4, 1e-6) && approx(r.solution[1], 0.5, 1e-6) && approx(r.objective, 9.5, 1e-6), '应为 (4, 0.5, 0)，z = 9.5，实际 ' + r.solution + ' ' + r.objective);
      return 'x* = (4, 0.5, 0)，z* = 9.5';
    });

    test('等式与 ≥ 混合约束经两阶段求解', '回归修复', function () {
      var r = A.lpSolve({ c: [1, 2], A: [[1, 1], [1, 2]], b: [4, 6], rel: ['>=', '='], sense: 'min' });
      assert(r.status === 'optimal' && r.phase1 && r.phase1.w < 1e-7, '应经第一阶段找到可行解');
      assert(approx(r.objective, 6, 1e-6), '目标值应为 6，实际 ' + r.objective);
      var x = r.solution;
      assert(x[0] + x[1] >= 4 - 1e-6 && approx(x[0] + 2 * x[1], 6, 1e-6), '解应满足约束');
      return 'x* = (' + x[0].toFixed(2) + ', ' + x[1].toFixed(2) + ')，z* = 6';
    });

    test('纯 ≤ 约束问题不经过第一阶段', '回归修复', function () {
      var r = A.lpSolve({ c: [2, 3], A: [[1, 2], [4, 0], [0, 4]], b: [8, 16, 12], rel: ['<=', '<=', '<='], sense: 'max' });
      assert(r.phase1 === null || r.phase1 === undefined, '无人工变量时 phase1 应为空');
      assert(r.steps.every(function (s) { return s.phase !== 1; }), '所有单纯形表都不应标记第一阶段');
      return '3 张表全部属于第二阶段';
    });

    test('训练轮数与快照数量一致', '回归修复', function () {
      var m = A.trainMLP({ X: [[0], [1]], Y: [[0], [1]], layers: [1, 4, 1], acts: ['tanh'], optimizer: 'adam', lr: 0.03, epochs: 50, seed: 1 });
      assert(m.lossHistory.length === 51, '损失记录应为 51 条（含第 0 轮），实际 ' + m.lossHistory.length);
      assert(m.snapshots[0].epoch === 0 && m.snapshots[m.snapshots.length - 1].epoch === 50, '首末快照应为第 0 与第 50 轮');
      for (var i = 1; i < m.snapshots.length; i++) assert(m.snapshots[i].epoch > m.snapshots[i - 1].epoch, '快照 epoch 应单调递增');
      return m.snapshots.length + ' 个快照，epoch 0→50';
    });

    test('ReLU 大学习率训练损失保持有限', '回归修复', function () {
      var X = [], Y = [];
      for (var i = 0; i < 24; i++) { var x = -3 + 6 * i / 23; X.push([x]); Y.push([Math.sin(x)]); }
      var m = A.trainMLP({ X: X, Y: Y, layers: [1, 16, 16, 1], acts: ['relu', 'relu'], optimizer: 'adam', lr: 5, epochs: 500, seed: 42 });
      assert(isFinite(m.finalLoss) && m.lossHistory.every(isFinite), 'ReLU + 大学习率不应产生 NaN/Infinity');
      return '最终损失 ' + m.finalLoss.toFixed(4);
    });

    test('区间搜索拒绝定义域之外的函数值', '回归修复', function () {
      ['golden', 'fibonacci', 'bisection'].forEach(function (method) {
        var failed = false;
        try { A.rangeSearch({ method: method, f: Math.sqrt, df: function (x) { return 0.5 / Math.sqrt(x); }, a: -1, b: 2 }); }
        catch (e) { failed = /定义域/.test(e.message); }
        assert(failed, method + ' 不应接受负数开方');
      });
      return '三种方法均拒绝在 [−1, 2] 上求 √x 的极小值';
    });

    test('区间搜索拒绝失效的精度、导数和试探值', '回归修复', function () {
      var invalid = [
        { f: fq, eps: 0 },
        { method: 'bisection', f: fq, df: function () { return NaN; } },
        { f: function (x) { return x > 0 && x < 1 ? Infinity : x; } }
      ];
      invalid.forEach(function (cfg) {
        var failed = false;
        try { A.rangeSearch(Object.assign({ a: 0, b: 1 }, cfg)); } catch (e) { failed = true; }
        assert(failed, '错误参数不应返回近似解');
      });
      return '精度为零、非有限导数和非有限试探值均被拒绝';
    });

    test('浮点精度不足时不能标为收敛', '回归修复', function () {
      var r = A.rangeSearch({ method: 'fibonacci', f: function (x) { return x; }, a: 1, b: 2, eps: 1e-25 });
      assert(r.status === 'stagnant' && r.length > 1e-25, '应识别舍入导致的停滞');
      var capped = A.rangeSearch({ f: fq, a: 0, b: 5, maxIter: 1 });
      assert(capped.status === 'max_iter' && capped.iterations === 1, '应在迭代上限停止');
      return '区分精度不足与达到迭代上限';
    });

    var sample = { X: [[-1], [0], [1]], Y: [[1], [0], [1]], layers: [1, 4, 1], acts: ['tanh'], lr: 0.03, epochs: 50, seed: 42 };
    test('按快照权重重算均方误差', '回归修复', function () {
      var m = A.trainMLP(sample);
      m.snapshots.forEach(function (snap) {
        var sum = sample.X.reduce(function (acc, row, i) {
          var diff = A.predictWith(snap, m.layers, m.acts, row[0]) - sample.Y[i][0];
          return acc + diff * diff;
        }, 0);
        assert(approx(sum / sample.X.length, snap.loss, 1e-12), '第 ' + snap.epoch + ' 轮权重和损失不对应');
      });
      assert(m.predict(1) === A.predictWith(m.snapshots[m.snapshots.length - 1], m.layers, m.acts, 1), '最终权重与末帧不符');
      return '逐帧验证第 0～50 轮的权重和损失';
    });

    test('四种优化器的第 0 帧为同一初值', '回归修复', function () {
      var initial = ['sgd', 'momentum', 'rmsprop', 'adam'].map(function (opt) {
        return JSON.stringify(A.trainMLP(Object.assign({}, sample, { optimizer: opt })).snapshots[0]);
      });
      assert(initial.every(function (s) { return s === initial[0]; }), '第 0 帧应在首次更新之前记录');
      return '同种子下初始权重、偏置与损失一致';
    });

    test('分片和同步训练的结果逐项相等', '回归修复', function () {
      var m = A.trainMLP(sample), job = A.trainMLPSteps(sample), next = job.next(), updates = 0;
      while (!next.done) { updates++; next = job.next(); }
      assert(updates === sample.epochs, '更新次数与训练轮数不符');
      assert(JSON.stringify(next.value) === JSON.stringify(m), '分片与同步训练结果应一致');
      return updates + ' 次更新，损失、快照及最终参数一致';
    });

    /* ---------- 多维无约束优化 ---------- */
    function presetOf(id) {
      return A.UNC2D_PRESETS.filter(function (p) { return p.id === id; })[0];
    }

    test('二维优化：碗形函数上四种方法都收敛', '回归修复', function () {
      var p = presetOf('bowl'), res = {};
      A.UNC2D_METHODS.forEach(function (m) {
        res[m] = A.unc2dSolve({ method: m, f: p.f, x0: p.x0, search: 'exact', tol: 1e-6, maxIter: 300 });
        assert(res[m].status === 'converged', m + ' 应收敛，实际 ' + res[m].status);
        assert(Math.abs(res[m].f) < 1e-8, m + ' 的 f(x*) 应接近 0，实际 ' + res[m].f);
      });
      assert(res.cg.iterations <= 3, '二维二次函数上共轭梯度应 ≤ 3 步，实际 ' + res.cg.iterations);
      assert(res.newton.iterations <= 2, '牛顿法在严格凸二次函数上应 1~2 步，实际 ' + res.newton.iterations);
      return 'gd ' + res.gd.iterations + ' 步，cg ' + res.cg.iterations + ' 步，bfgs ' +
        res.bfgs.iterations + ' 步，牛顿 ' + res.newton.iterations + ' 步';
    });

    test('二维优化：Rosenbrock 上拟牛顿显著优于最速下降', '回归修复', function () {
      var p = presetOf('rosen');
      var gd = A.unc2dSolve({ method: 'gd', f: p.f, x0: p.x0, search: 'exact', tol: 1e-6, maxIter: 300 });
      var bfgs = A.unc2dSolve({ method: 'bfgs', f: p.f, x0: p.x0, search: 'exact', tol: 1e-6, maxIter: 300 });
      assert(bfgs.status === 'converged', 'BFGS 应收敛，实际 ' + bfgs.status);
      assert(Math.abs(bfgs.x[0] - 1) < 1e-4 && Math.abs(bfgs.x[1] - 1) < 1e-4, 'BFGS 应到达 (1,1)，实际 ' + bfgs.x);
      assert(gd.status === 'max_iter', '最速下降在 300 步内不应收敛，实际 ' + gd.status);
      assert(gd.f > bfgs.f, '最速下降的 f 应更大，实际 ' + gd.f);
      return 'BFGS ' + bfgs.iterations + ' 步到 (1,1)，最速下降 300 步后 f = ' + gd.f.toExponential(2);
    });

    test('二维优化：线搜索保证函数值单调不增', '回归修复', function () {
      var p = presetOf('rosen'), bad = [];
      ['exact', 'armijo'].forEach(function (search) {
        A.UNC2D_METHODS.forEach(function (m) {
          var r = A.unc2dSolve({ method: m, f: p.f, x0: p.x0, search: search, tol: 1e-6, maxIter: 120 });
          for (var i = 1; i < r.steps.length; i++) {
            if (r.steps[i].lsOk === false) continue;
            var a = r.steps[i - 1].f, b = r.steps[i].f;
            if (isFinite(b) && b > a + 1e-9) bad.push(m + '/' + search + ' 第 ' + i + ' 步 ' + a + '→' + b);
          }
        });
      });
      assert(!bad.length, '函数值上升：' + bad.slice(0, 3).join('；'));
      return '2 种线搜索 × 4 种方法共 8 条轨迹单调不增';
    });

    test('二维优化：固定步长超过稳定界时报告发散', '回归修复', function () {
      var p = presetOf('ill');
      var fixed = A.unc2dSolve({ method: 'gd', f: p.f, x0: p.x0, search: 'fixed', alpha: 0.1, tol: 1e-6, maxIter: 300 });
      var exact = A.unc2dSolve({ method: 'gd', f: p.f, x0: p.x0, search: 'exact', tol: 1e-6, maxIter: 300 });
      assert(fixed.status === 'diverged', 'α = 0.1 超过稳定界，应发散，实际 ' + fixed.status);
      assert(exact.status === 'converged', '精确线搜索应收敛，实际 ' + exact.status);
      return '固定步长 α=0.1 发散，精确线搜索收敛';
    });

    test('二维优化：快照步序与梯度范数自洽', '回归修复', function () {
      var p = presetOf('rosen');
      var r = A.unc2dSolve({ method: 'bfgs', f: p.f, x0: p.x0, search: 'exact', tol: 1e-6, maxIter: 60 });
      assert(r.steps.length === r.iterations + 1, '快照数应为迭代数 + 1，实际 ' + r.steps.length);
      r.steps.forEach(function (s, i) {
        assert(s.k === i, '第 ' + i + ' 帧的 k 应为 ' + i + '，实际 ' + s.k);
        var norm = Math.sqrt(s.g[0] * s.g[0] + s.g[1] * s.g[1]);
        assert(Math.abs(norm - s.gnorm) < 1e-9 * (1 + norm), '第 ' + i + ' 帧 gnorm 与梯度不一致');
      });
      var last = r.steps[r.steps.length - 1];
      assert(last.f === r.f && last.gnorm === r.gnorm, '返回的终值应等于末帧');
      return r.steps.length + ' 帧步序连续，gnorm 与梯度一致';
    });

    test('二维优化：非法参数被拒绝', '回归修复', function () {
      var p = presetOf('bowl'), threw = 0;
      [
        { method: 'lbfgs' }, { tol: -1 }, { alpha: 0, search: 'fixed' },
        { x0: [NaN, 1] }, { maxIter: 1.5 }
      ].forEach(function (patch) {
        var cfg = Object.assign({ method: 'gd', f: p.f, x0: p.x0, search: 'exact', tol: 1e-6, maxIter: 50 }, patch);
        try { A.unc2dSolve(cfg); } catch (e) { threw++; }
      });
      assert(threw === 5, '5 组非法参数都应抛出异常，实际 ' + threw);
      return '未知方法、负容差、零步长、非有限初值、非整数迭代上限全部被拒绝';
    });

    test('二维优化：多峰函数上终点依赖方法（局部最优）', '回归修复', function () {
      var p = presetOf('himmel'), ends = {};
      A.UNC2D_METHODS.forEach(function (m) {
        var r = A.unc2dSolve({ method: m, f: p.f, x0: p.x0, search: 'exact', tol: 1e-6, maxIter: 300 });
        ends[m] = r.x.map(function (v) { return v.toFixed(2); }).join(',');
      });
      var vals = A.UNC2D_METHODS.map(function (m) { return ends[m]; });
      assert(vals.indexOf('3.00,2.00') >= 0, '至少一种方法应到达 (3.00, 2.00)，实际 ' + JSON.stringify(ends));
      return A.UNC2D_METHODS.map(function (m) { return m + '→(' + ends[m] + ')'; }).join('，');
    });

    /* ---------- 约束优化：外点罚函数 ---------- */
    function cpresetOf(id) {
      return A.CONSTR_PRESETS.filter(function (p) { return p.id === id; })[0];
    }
    function constrRun(p, patch) {
      var cfg = {
        f: p.f, gs: p.gs.map(function (g) { return g.g; }), x0: p.x0,
        mu0: 1, factor: 10, maxOuter: 8, vtol: 1e-6
      };
      return A.constrSolve(Object.assign(cfg, patch || {}));
    }

    test('罚函数：圆约束收敛到解析最优点', '回归修复', function () {
      var p = cpresetOf('circle'), r = constrRun(p);
      assert(r.status === 'converged', '应收敛，实际 ' + r.status);
      assert(Math.abs(r.x[0] - p.optimum[0]) < 1e-4 && Math.abs(r.x[1] - p.optimum[1]) < 1e-4,
        '最优点应为 (0.7071, 0.7071)，实际 ' + r.x);
      assert(Math.abs(r.f - p.optimumF) < 1e-5, 'f 应接近 ' + p.optimumF + '，实际 ' + r.f);
      assert(r.vmax <= 1e-6, '约束违反量应 ≤ 1e-6，实际 ' + r.vmax);
      return 'x* = (' + r.x[0].toFixed(5) + ', ' + r.x[1].toFixed(5) + ')，f = ' + r.f.toFixed(6) + '，外层 ' + r.iterations + ' 次';
    });

    test('罚函数：乘子估计收敛到解析值', '回归修复', function () {
      var p = cpresetOf('circle'), r = constrRun(p);
      assert(Math.abs(r.lambdas[0] - p.lambdas[0]) < 1e-3, 'λ 应接近 ' + p.lambdas[0] + '，实际 ' + r.lambdas[0]);
      var q = cpresetOf('linear'), r2 = constrRun(q);
      assert(Math.abs(r2.lambdas[0] - 2) < 1e-3, '线性约束的乘子应为 2，实际 ' + r2.lambdas[0]);
      return '圆约束 λ = ' + r.lambdas[0].toFixed(4) + '，线性约束 λ = ' + r2.lambdas[0].toFixed(4);
    });

    test('罚函数：违反量随罚因子放大而下降', '回归修复', function () {
      var p = cpresetOf('corner'), r = constrRun(p);
      for (var i = 1; i < r.steps.length; i++) {
        assert(r.steps[i].vmax <= r.steps[i - 1].vmax + 1e-12, '第 ' + i + ' 次外层迭代违反量增大了');
      }
      assert(Math.abs(r.lambdas[0] - 2 / 9) < 1e-3 && Math.abs(r.lambdas[1] - 2 / 9) < 1e-3,
        '两个乘子都应为 2/9，实际 ' + r.lambdas.join('、'));
      return '违反量 ' + r.steps[0].vmax.toExponential(2) + ' → ' + r.vmax.toExponential(2) +
        '，λ = (' + r.lambdas[0].toFixed(4) + ', ' + r.lambdas[1].toFixed(4) + ')';
    });

    test('KKT 判据：收敛点四条全满足、不可行点被拒绝', '回归修复', function () {
      var p = cpresetOf('corner'), r = constrRun(p), s = r.steps[r.steps.length - 1];
      var gs = p.gs.map(function (g) { return g.g; });
      var kc = A.kktCheck({ f: p.f, gs: gs, x: [s.x, s.y], feasTol: 1e-6 });
      assert(Math.abs(kc.residual - s.kkt) < 1e-9, 'kktCheck 的残差应与快照一致，实际 ' + kc.residual + ' vs ' + s.kkt);
      assert(kc.lambda.length === 2 && kc.compl.length === 2, '乘子与互补松弛量应与约束数相同');
      assert(kc.pass, '收敛点应四条全满足，实际未满足：' + kc.fail.join('、'));
      assert(kc.complMax < 1e-4, '互补松弛应趋近 0，实际 ' + kc.complMax);
      assert(r.steps[0].vmax > 1e-3, '初始点应违背约束，便于观察四条条件逐步满足');
      var far = A.kktCheck({ f: p.f, gs: gs, x: [1.3, 1.3], feasTol: 1e-6 });
      assert(!far.pass && far.fail.length > 0, '不可行点不应通过 KKT 检验');
      return '收敛点全满足（‖·‖ = ' + kc.residual.toExponential(2) + '），点 (1.3, 1.3) 被判为 ' + far.fail.join('、') + ' 未满足';
    });

    test('罚函数：非法参数被拒绝', '回归修复', function () {
      var p = cpresetOf('circle'), threw = 0;
      [{ gs: [] }, { mu0: 0 }, { factor: 1 }, { maxOuter: 0 }, { maxOuter: 2.5 }, { vtol: -1 }, { x0: [NaN, 0] }, { gs: [null] }]
        .forEach(function (patch) {
          var cfg = { f: p.f, gs: [p.gs[0].g], x0: p.x0, mu0: 1, factor: 10, maxOuter: 6, vtol: 1e-6 };
          try { A.constrSolve(Object.assign(cfg, patch)); } catch (e) { threw++; }
        });
      assert(threw === 8, '8 组非法参数都应抛出异常，实际 ' + threw);
      return '空约束、零罚因子、放大系数 ≤ 1、非法迭代上限、负容差、非有限初值全部被拒绝';
    });

    /* ---------- 启发式：模拟退火与遗传算法 ---------- */
    function heurPreset(id) {
      return A.HEUR_PRESETS.filter(function (p) { return p.id === id; })[0];
    }

    test('模拟退火：接受概率符合 Metropolis 准则', '回归修复', function () {
      assert(approx(A.metropolisAccept(2, 1), Math.exp(-2), 1e-12), 'exp(−2/1) 应为 0.1353，实际 ' + A.metropolisAccept(2, 1));
      assert(A.metropolisAccept(-1, 0.1) === 1, 'Δ ≤ 0 时应必接受');
      assert(A.metropolisAccept(5, 0.001) < 1e-100, '低温下大幅上坡概率应趋近 0');
      return 'P(2, 1) = ' + A.metropolisAccept(2, 1).toFixed(6) + '，低温下 P → 0';
    });

    test('模拟退火：Rastrigin 上跳出局部极小', '回归修复', function () {
      var p = heurPreset('rastrigin');
      var r = A.saSolve({ f: p.f, bounds: p.bounds, T0: 5, cooling: 0.9, markov: 40, Tmin: 0.01, seed: 7 });
      assert(r.bestF < 1, 'Rastrigin 上最优值应小于 1，实际 ' + r.bestF);
      assert(r.bestF >= 0, '目标函数值不应为负');
      assert(r.steps.length > 10, '温度层数应大于 10，实际 ' + r.steps.length);
      return 'f_best = ' + r.bestF.toExponential(3) + '，' + r.steps.length + ' 层，求值 ' + r.evaluations + ' 次';
    });

    test('模拟退火：固定种子可复现', '回归修复', function () {
      var p = heurPreset('rastrigin');
      var cfg = { f: p.f, bounds: p.bounds, T0: 5, cooling: 0.9, markov: 30, Tmin: 0.02, seed: 7 };
      var a = A.saSolve(cfg), b = A.saSolve(cfg);
      assert(a.bestF === b.bestF && a.best[0] === b.best[0] && a.best[1] === b.best[1], '同一种子两次结果应完全相同');
      var c = A.saSolve(Object.assign({}, cfg, { seed: 99 }));
      assert(c.bestF !== a.bestF, '不同种子应给出不同轨迹');
      return '种子 7：' + a.bestF.toExponential(3) + '；种子 99：' + c.bestF.toExponential(3);
    });

    test('遗传算法：最优值单调不增并接近全局最优', '回归修复', function () {
      var p = heurPreset('rastrigin');
      var r = A.gaSolve({ f: p.f, bounds: p.bounds, popSize: 40, generations: 60, pc: 0.9, pm: 0.2, seed: 7 });
      for (var i = 1; i < r.steps.length; i++) {
        assert(r.steps[i].bestF <= r.steps[i - 1].bestF + 1e-12, '第 ' + i + ' 代最优值上升了');
      }
      assert(r.bestF < 0.05, 'Rastrigin 上最优值应接近 0，实际 ' + r.bestF);
      return r.steps.length + ' 代单调不增，f_best = ' + r.bestF.toExponential(3);
    });

    test('遗传算法：固定种子可复现', '回归修复', function () {
      var p = heurPreset('himmel');
      var cfg = { f: p.f, bounds: p.bounds, popSize: 24, generations: 30, pc: 0.8, pm: 0.2, seed: 11 };
      var a = A.gaSolve(cfg), b = A.gaSolve(cfg);
      assert(a.bestF === b.bestF && a.best[0] === b.best[0] && a.best[1] === b.best[1], '同一种子两次结果应完全相同');
      return '种子 11：f_best = ' + a.bestF.toExponential(3) + '，(' + a.best[0].toFixed(4) + ', ' + a.best[1].toFixed(4) + ')';
    });

    test('启发式：非法参数被拒绝', '回归修复', function () {
      var p = heurPreset('bowl'), threw = 0;
      var base = { f: p.f, bounds: p.bounds, T0: 5, cooling: 0.9, markov: 20, Tmin: 0.01, seed: 1 };
      [
        { bounds: { x: [1, -1], y: [-1, 1] } }, { cooling: 1.2 }, { markov: 0 }, { Tmin: 10 },
        { popSize: 3 }, { pm: 1.5 }, { tournament: 1 }, { generations: 0 }
      ].forEach(function (patch) {
        var cfg = Object.assign({ popSize: 20, generations: 10, pc: 0.8, pm: 0.2, tournament: 3 }, base, patch);
        try {
          if (patch.popSize !== undefined || patch.pm !== undefined || patch.tournament !== undefined || patch.generations !== undefined) {
            A.gaSolve(cfg);
          } else {
            A.saSolve(cfg);
          }
        } catch (e) { threw++; }
      });
      assert(threw === 8, '8 组非法参数都应抛出异常，实际 ' + threw);
      return '非法搜索范围、降温系数、步数、终止温度、种群规模、变异概率、锦标赛规模、代数全部被拒绝';
    });

    test('KKT：平行约束不重复累加乘子', '回归修复', function () {
      var k = A.kktCheck({ f: function (x, y) { return -x + y * y; },
        gs: [function (x) { return x; }, function (x) { return 2 * x; }], x: [0, 0] });
      assert(k.pass && k.residual < 1e-7, '相同边界的两条约束应共同抵消梯度');
    });

    test('KKT：拒绝无定义的约束与无效容差', '回归修复', function () {
      var n = 0;
      [ { gs: [function (x) { return Math.log(x); }] }, { statTol: Infinity } ].forEach(function (extra) {
        try { A.kktCheck(Object.assign({ f: function (x) { return x; },
          gs: [function (x) { return x; }], x: [0, 0] }, extra)); } catch (e) { n++; }
      });
      assert(n === 2, '非法输入不能给出判据结论');
    });

    test('启发式：拒绝截断或回绕的种子', '回归修复', function () {
      var n = 0;
      [A.saSolve, A.gaSolve].forEach(function (solve) {
        [-1, 1.5, 4294967296].forEach(function (seed) {
          try { solve({ f: function (x, y) { return x + y; }, bounds: { x: [0, 1], y: [0, 1] }, seed: seed }); }
          catch (e) { n++; }
        });
      });
      assert(n === 6, '两种算法都应校验 32 位无符号整数种子');
    });

    test('存储：接受约束优化与启发式的记录', '数据与工具', function () {
      return withStore(function () {
        seedUser();
        var r = store.importRecords([{ id: 'c1', title: 'C', lab: 'constr' }, { id: 'h1', title: 'H', lab: 'heur' }]);
        assert(r.ok && r.added === 2, '两个新实验记录都应导入，实际 ' + JSON.stringify(r));
        var bad = store.importRecords({ id: 'c2', title: 'C2', lab: 'constr', metrics: { lambda: ['x'] } });
        assert(bad.added === 0 && bad.skipped === 1, '乘子必须是数值数组，非法记录应被跳过');
        return 'constr 与 heur 记录各 1 条导入成功，非法乘子数组被跳过';
      });
    });


    /* ---------- 笔记生成 ---------- */
    function mkRec(lab) {
      var base = { createdAt: new Date().toISOString(), lab: lab, labName: lab, method: 'm', params: {}, metrics: {} };
      if (lab === 'range') { base.params = { f: '(x-2)^2+1', a: 0, b: 5, eps: 1e-4 }; base.metrics = { xStar: 2, fStar: 1, iterations: 23, finalLength: 8e-5, ratio: 0.618 }; }
      if (lab === 'point') { base.params = { f: 'x^2-4*x+4', x0: 0, alpha: 0.2, tol: 1e-6, maxIter: 80 }; base.metrics = { xStar: 2, grad: 1e-7, iterations: 30, status: 'converged' }; }
      if (lab === 'unc2d') { base.params = { problem: 'Rosenbrock 香蕉函数', x0: [-1.2, 1], search: '精确线搜索', stepSize: null, tol: 1e-6, maxIter: 200 }; base.metrics = { x: 1, y: 1, fStar: 1e-16, gradNorm: 6e-7, iterations: 13, status: 'converged' }; }
      if (lab === 'constr') { base.params = { problem: '圆约束二次', f: '(x-1)^2 + (y-1)^2', constraints: ['g₁ = x² + y² − 1 ≤ 0'], x0: [1.6, 1.2], mu0: 1, factor: 10, maxOuter: 8, vtol: 1e-6 }; base.metrics = { x: 0.7071, y: 0.7071, fStar: 0.1716, lambda: [0.4142], violation: 3e-8, kkt: 4e-9, mu: 1e6, iterations: 7, status: 'converged' }; }
      if (lab === 'lp') { base.params = { c: [2, 3], constraints: [{ a: [1, 2], rel: '<=', b: 8 }], sense: 'max' }; base.metrics = { objective: 14, solution: [4, 2], iterations: 2, status: 'optimal' }; }
      if (lab === 'svm') { base.params = { C: 1, kernel: 'linear' }; base.metrics = { accuracy: 1, supportVectors: 3, b: -0.5, iterations: 35 }; }
      if (lab === 'heur') { base.params = { problem: 'Rastrigin（多峰）', f: '20 + x^2 + y^2 - 10*(cos(2*pi*x) + cos(2*pi*y))', bounds: 'x ∈ [−4, 4]，y ∈ [−4, 4]', T0: 5, cooling: 0.9, markov: 40, Tmin: 0.01, seed: 7 }; base.metrics = { x: -0.0142, y: 0.0118, bestF: 0.0676, evaluations: 2361, iterations: 59, seed: 7, gap: 0.0676, status: 'converged' }; }
      if (lab === 'nn') { base.params = { layers: [1, 8, 1], act: 'tanh', optimizer: 'adam', lr: 0.02, epochs: 200 }; base.metrics = { finalLoss: 0.0036, params: 33, seed: 3 }; }
      if (lab === 'pricing') { base.params = { unitCost: 6, priceRange: [5, 30] }; base.metrics = { price: 16.04, profit: 120.5, a: 194.14, bFit: -7.44, r2: 0.9995, priceAnalytic: 16.04, iterations: 18 }; }
      return base;
    }

    test('笔记生成：九个模块均无异常占位', '回归修复', function () {
      var bad = [];
      ['range', 'point', 'unc2d', 'constr', 'lp', 'svm', 'heur', 'nn', 'pricing'].forEach(function (lab) {
        var md = note.build(mkRec(lab)).content;
        if (/undefined|NaN|\[object Object\]|Invalid Date/.test(md)) bad.push(lab);
        if (md.indexOf('## 一、实验目的') < 0 || md.indexOf('## 六、结论与思考') < 0) bad.push(lab + '(结构)');
      });
      assert(!bad.length, '以下模块生成异常：' + bad.join('、'));
      return '9 个模块 6 节结构完整，无 undefined/NaN/Invalid Date';
    });

    test('笔记生成：约束条件与向量指标格式化', '回归修复', function () {
      var lp = note.build(mkRec('lp')).content;
      assert(lp.indexOf('1x1 + 2x2 <= 8') >= 0, '约束应渲染为 1x1 + 2x2 <= 8');
      assert(lp.indexOf('最优解**：(4, 2)') >= 0, '最优解应渲染为 (4, 2)');
      return '约束与最优解格式正确';
    });

    test('笔记生成：缺创建时间时不出现 Invalid Date', '回归修复', function () {
      var md = note.build({ lab: 'range', title: '无时间', params: {}, metrics: {} }).content;
      assert(md.indexOf('Invalid Date') < 0, '不应出现 Invalid Date');
      assert(md.indexOf('未记录时间') >= 0, '应显示「未记录时间」占位');
      return '回退为「未记录时间」';
    });

    test('Markdown 渲染：标题/表格/列表/引用/分割线', '回归修复', function () {
      var html = note.mdToHtml('# 标题\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n- x\n- y\n\n1. p\n2. q\n\n> 引用\n\n---\n');
      assert(html.indexOf('<h1>标题</h1>') >= 0, '一级标题未渲染');
      assert(html.indexOf('<table>') >= 0 && html.indexOf('<td>2</td>') >= 0, '表格未渲染');
      assert(html.indexOf('<ul>') >= 0 && html.indexOf('<ol>') >= 0, '有序/无序列表未渲染');
      assert(html.indexOf('<blockquote') >= 0, '引用未渲染');
      assert(html.indexOf('<hr class="hr">') >= 0, '分割线未渲染');
      return '5 类 Markdown 语法全部渲染';
    });

    test('Markdown 渲染：转义脚本并仅放行 sub/sup', '回归修复', function () {
      var html = note.mdToHtml('前 <script>alert(1)</script> 后 <img src=x onerror=alert(2)>\n\n行内 <sub>i</sub> 与 <sub onmouseover=x>');
      assert(html.indexOf('<script>') < 0, '不应保留可执行的 <script>');
      assert(html.indexOf('<img') < 0, '不应保留 <img> 标签');
      assert(html.indexOf('&lt;script&gt;') >= 0, '脚本应被转义为文本');
      assert(html.indexOf('<sub>i</sub>') >= 0, '白名单内的 <sub> 应保留');
      assert(html.indexOf('<sub ') < 0, '带属性的 <sub> 不应放行');
      return '<script>/<img> 被转义，<sub> 白名单生效且不可带属性';
    });

    /* ---------- 本地助教：意图匹配 ---------- */
    if (ai) ai.setContext(null, '', null);

    test('助教：完整标题精确命中', '回归修复', function () {
      assert(ai.respond('牛顿法').title === '牛顿法', '完整标题应精确命中');
      assert(ai.respond(' 牛顿法 ').title === '牛顿法', '首尾空格不应影响命中');
      return '精确标题与带空格标题均命中';
    });

    test('助教：空格无关命中「C 值」', '回归修复', function () {
      var r = ai.respond('C 值有什么用');
      assert(r.title === '惩罚参数 C 的作用', '应命中惩罚参数 C，实际 ' + r.title);
      assert(ai.respond('c值').title === r.title, '无空格写法应得到同样结果');
      return '「C 值有什么用」→ 惩罚参数 C 的作用';
    });

    test('助教：「梯度」落到梯度下降而非神经网络', '回归修复', function () {
      var r = ai.respond('梯度');
      assert(r.title === '梯度下降法', '应命中梯度下降法，实际 ' + r.title);
      assert(ai.respond('什么是梯度下降').title === '梯度下降法', '长问句应命中同一条目');
      return '「梯度」→ 梯度下降法';
    });

    test('助教：「过拟合」不再答定价', '回归修复', function () {
      var r = ai.respond('过拟合');
      assert(r.title === '过拟合：训练损失低不等于模型好', '应命过拟合条目，实际 ' + r.title);
      return '「过拟合」→ 过拟合条目';
    });

    test('助教：新增课程条目均可命中', '回归修复', function () {
      var cases = [
        ['共轭梯度法', '共轭方向法与共轭梯度法'],
        ['拟牛顿法', '拟牛顿法：不存 Hessian 也有二阶效果'],
        ['BFGS', '拟牛顿法：不存 Hessian 也有二阶效果'],
        ['线搜索', '一维线搜索：该走多远'],
        ['Armijo', '一维线搜索：该走多远'],
        ['收敛阶', '线性、超线性与二次收敛'],
        ['对偶', '对偶问题与影子价格'],
        ['罚函数', '把约束变成罚项'],
        ['KKT 条件', '拉格朗日乘子与 KKT 条件'],
        ['梯度消失', '梯度消失与梯度爆炸'],
        ['最小二乘', '最小二乘：正规方程与正则化'],
        ['凸', '凸性：局部最优即全局最优']
      ];
      var bad = cases.filter(function (c) { return ai.respond(c[0]).title !== c[1]; })
        .map(function (c) { return c[0] + '→' + ai.respond(c[0]).title; });
      assert(!bad.length, '未正确命中：' + bad.join('；'));
      return cases.length + ' 条课程问句全部命中预期条目';
    });

    test('助教：未命中时给出的建议可以闭环命中', '回归修复', function () {
      var r = ai.respond('旅行商问题与蚁群算法');
      assert(r.title === '我还不确定', '无关问句应走兜底分支');
      assert(r.actions.length === 4, '应给出 4 条建议，实际 ' + r.actions.length);
      var miss = r.actions.filter(function (a) { return ai.respond(a.ask).title === '我还不确定'; });
      assert(!miss.length, '以下建议无法命中：' + miss.map(function (a) { return a.ask; }).join('、'));
      return '4 条兜底建议均可命中';
    });

    test('助教：空输入返回提示语', '回归修复', function () {
      assert(ai.respond('').title === '请描述你的问题', '空输入应提示描述问题');
      assert(ai.respond('   ').title === '请描述你的问题', '纯空白应视为空输入');
      return '空输入与纯空白均返回提示';
    });

    test('助教：知识库条目结构完整', '回归修复', function () {
      var ids = {}, n = 0;
      ai.kb.forEach(function (e) {
        n++;
        assert(e.id && !ids[e.id], '条目 id 缺失或重复：' + e.id);
        ids[e.id] = 1;
        assert(typeof e.title === 'string' && e.title.length > 0, '条目缺标题：' + e.id);
        assert(Array.isArray(e.tags) && e.tags.length > 0, '条目缺标签：' + e.title);
        assert(typeof e.html === 'string' && e.html.indexOf('<p>') >= 0, '条目正文为空：' + e.title);
        (e.actions || []).forEach(function (a) {
          assert(a.label, '动作缺文案：' + e.title);
          var targets = (a.href ? 1 : 0) + (a.sel ? 1 : 0) + (a.ask ? 1 : 0);
          assert(targets === 1, '动作必须且只能有一个目标：' + e.title);
          if (a.sel) assert(/^\[data-(help|seg)="[^"]+"\]$/.test(a.sel), '选择器格式异常：' + a.sel);
          if (a.href) assert(a.href.indexOf('#/') === 0, '跳转地址异常：' + a.href);
        });
      });
      assert(n >= 42, '条目数应不少于 42，实际 ' + n);
      return n + ' 条：id 唯一、标签与正文齐全、动作目标合法';
    });

    test('助教：非本页的控件定位改为跳转', '回归修复', function () {
      ai.setContext(null, '', null);
      var r1 = ai.respond('过拟合');
      assert(r1.actions.length === 1 && r1.actions[0].href === '#/lab/nn', '记录页应给出跳转，实际 ' + JSON.stringify(r1.actions));
      var r2 = ai.respond('梯度');
      assert(r2.actions.length && r2.actions[0].href === '#/lab/point', '应跳转到导数法，实际 ' + JSON.stringify(r2.actions));
      ai.setContext('nn', '神经网络优化实验', null);
      var r3 = ai.respond('过拟合');
      assert(r3.actions.length === 1 && r3.actions[0].sel === '[data-help="nn-train"]', '在工作台内应直接定位控件');
      ai.setContext(null, '', null);
      return '记录页→跳转 #/lab/nn、#/lab/point；工作台内→保留 sel';
    });

    test('助教：参数摘要按约定的键注入', '回归修复', function () {
      var r1 = ai.respond('精度 ε 与停止条件', { 'ε': 1e-4, '区间长 L₀': 5 });
      assert(r1.html.indexOf('当前实验参数') >= 0 && r1.html.indexOf('约需') >= 0, '区间消去页应给出迭代次数估计');
      var r2 = ai.respond('梯度下降法', { '学习率 α': 0.2 });
      assert(r2.html.indexOf('当前实验参数') >= 0 && r2.html.indexOf('0.2') >= 0, '应带出当前学习率');
      return 'ε / 学习率 α 两组键均被识别';
    });

    test('助教：大模型请求带超时信号与鉴权头', '回归修复', function () {
      var oldFetch = root.fetch, seen = null;
      root.fetch = function (url, opt) {
        seen = { url: url, opt: opt };
        return Promise.resolve({ ok: true, json: function () { return Promise.resolve({ choices: [{ message: { content: 'ok' } }] }); } });
      };
      try {
        ai.askLLM('hi', { llmEnabled: true, llmKey: 'k', llmBase: 'https://example.com/v1', llmModel: 'm' });
      } finally {
        root.fetch = oldFetch;
      }
      assert(seen && seen.opt, '应发起请求');
      assert(seen.opt.signal, '请求应带 AbortSignal 以便超时中断');
      assert(seen.opt.headers.Authorization === 'Bearer k', '应带鉴权头');
      var p = ai.askLLM('hi', { llmEnabled: false });
      assert(p && typeof p.then === 'function', '未启用时应返回可失败的 Promise');
      p.catch(function () {});
      return 'signal/Authorization 均存在，未启用时返回失败 Promise';
    });

    /* ---------- 汇总 ---------- */
    return results;
  }

  var API = { run: run };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.OptLab = root.OptLab || {};
  root.OptLab.testSuite = API;
})(typeof window !== 'undefined' ? window : globalThis);
