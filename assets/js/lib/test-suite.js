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

    /* ---------- 区间收缩 ---------- */
    var fq = E.compileUnary('(x-2)^2 + 1');
    var dfq = function (x) { return E.deriv(fq, x); };

    test('黄金分割法定位极小点', '区间收缩', function () {
      var r = A.rangeSearch({ method: 'golden', f: fq, df: dfq, a: 0, b: 5, eps: 1e-4 });
      assert(r.status === 'converged', '应正常收敛');
      assert(Math.abs(r.x - 2) < 1e-4, 'x* 应接近 2，实际 ' + r.x);
      assert(r.length <= 1e-4, '末区间长度应 ≤ ε');
      return 'x* = ' + r.x.toFixed(6) + '，迭代 ' + r.iterations + ' 次';
    });

    test('斐波那契法末区间不超过精度', '区间收缩', function () {
      var r = A.rangeSearch({ method: 'fibonacci', f: fq, df: dfq, a: 0, b: 5, eps: 1e-3 });
      assert(r.status === 'converged', '应正常收敛');
      assert(r.length <= 1e-3, '末区间长度 ' + r.length + ' 应 ≤ 1e-3');
      assert(Math.abs(r.x - 2) < 1e-2, 'x* 应接近 2');
      return 'x* = ' + r.x.toFixed(6) + '，L = ' + r.length.toExponential(2);
    });

    test('二分法迭代次数符合 log2(L/ε)', '区间收缩', function () {
      var r = A.rangeSearch({ method: 'bisection', f: fq, df: dfq, a: 0, b: 5, eps: 1e-4 });
      var theory = Math.ceil(Math.log2(5 / 1e-4));
      assert(Math.abs(r.iterations - theory) <= 2, '迭代次数 ' + r.iterations + ' 应接近 ' + theory);
      return '实际 ' + r.iterations + ' 次，理论 ≈ ' + theory + ' 次';
    });

    test('黄金分割迭代次数符合 0.618 规律', '区间收缩', function () {
      var r = A.rangeSearch({ method: 'golden', f: fq, df: dfq, a: 0, b: 5, eps: 1e-6 });
      var theory = Math.ceil(Math.log(1e-6 / 5) / Math.log(0.618));
      assert(Math.abs(r.iterations - theory) <= 2, '迭代次数 ' + r.iterations + ' 应接近 ' + theory);
      return '实际 ' + r.iterations + ' 次，理论 ≈ ' + theory + ' 次';
    });

    test('区间长度单调不增', '区间收缩', function () {
      var r = A.rangeSearch({ method: 'golden', f: fq, df: dfq, a: 0, b: 5, eps: 1e-5 });
      for (var i = 1; i < r.steps.length; i++) {
        assert(r.steps[i].len <= r.steps[i - 1].len + 1e-12, '第 ' + i + ' 步区间变大了');
      }
      return '共 ' + r.steps.length + ' 个状态，长度单调';
    });

    test('非法区间应报错', '区间收缩', function () {
      var threw = false;
      try { A.rangeSearch({ method: 'golden', f: fq, df: dfq, a: 5, b: 0, eps: 1e-4 }); } catch (e) { threw = true; }
      assert(threw, 'a > b 时应抛出异常');
      return '正确拒绝 a > b';
    });

    /* ---------- 点搜索 ---------- */
    var g = E.compileUnary('x^2 - 4*x + 4');

    test('梯度下降收敛到极小点', '点搜索', function () {
      var r = A.pointSearch({ method: 'gd', f: g, x0: 0, alpha: 0.2, tol: 1e-6, maxIter: 80 });
      assert(r.status === 'converged', '应收敛，实际 ' + r.status);
      assert(Math.abs(r.x - 2) < 1e-5, 'x* 应接近 2');
      return 'x* = ' + r.x.toFixed(8) + '，迭代 ' + r.iterations + ' 次';
    });

    test('牛顿法二次函数一步到位', '点搜索', function () {
      var r = A.pointSearch({ method: 'newton', f: g, x0: 0, tol: 1e-8, maxIter: 20 });
      assert(r.iterations <= 2, '二次函数上牛顿法应在 1~2 步收敛，实际 ' + r.iterations);
      assert(Math.abs(r.x - 2) < 1e-6, 'x* 应接近 2');
      return '迭代 ' + r.iterations + ' 次到 x* = ' + r.x.toFixed(8);
    });

    test('割线法超线性收敛', '点搜索', function () {
      var r = A.pointSearch({ method: 'secant', f: g, x0: 0, xPrev: 1, tol: 1e-6, maxIter: 40 });
      assert(r.status === 'converged', '应收敛');
      assert(r.iterations <= 6, '割线法应在数步内收敛，实际 ' + r.iterations);
      return '迭代 ' + r.iterations + ' 次';
    });

    test('学习率过大时发散可被检测', '点搜索', function () {
      var r = A.pointSearch({ method: 'gd', f: g, x0: 0, alpha: 3, tol: 1e-6, maxIter: 30 });
      assert(r.status === 'diverged' || r.status === 'max_iter', '应报告发散或未收敛，实际 ' + r.status);
      return '状态：' + r.status;
    });

    test('牛顿法在二阶导为零处终止', '点搜索', function () {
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

    /* ---------- 汇总 ---------- */
    return results;
  }

  var API = { run: run };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.OptLab = root.OptLab || {};
  root.OptLab.testSuite = API;
})(typeof window !== 'undefined' ? window : globalThis);
