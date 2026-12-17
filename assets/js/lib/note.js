/* ============================================================
 * OptLab 教学版 —— 实验笔记生成器
 * 依据实验记录中的参数与指标，套用学科模板生成结构化笔记，
 * 本地离线生成实验笔记与"AI 总结"，不依赖远程大模型。
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;

  var PRINCIPLE = {
    range: [
      '若 f(x) 在区间 [a, b] 上单峰，任取两点 a₁ < b₁，比较 f(a₁) 与 f(b₁) 即可缩小极小点所在的区间：',
      'f(a₁) > f(b₁) ⇒ 极小点在 [a₁, b]；f(a₁) < f(b₁) ⇒ 在 [a, b₁]。',
      '黄金分割法取 a₁ = a + 0.382(b−a)、b₁ = b − 0.382(b−a)，舍弃一侧时区间长度缩短为原来的约 0.618 倍；',
      '斐波那契法用 F<sub>k−2</sub>/F<sub>k</sub> 作为收缩比例；二分法则对 f′(x) 求零点。',
      '另一类一维搜索是抛物线插值法：用三个点的函数值构造二次函数，取其顶点作为新的试探点，收敛阶约 1.3，但需要三个初始点且对函数值噪声敏感。'
    ],
    point: [
      '导数法从初始点出发构造下降序列 {x<sub>k</sub>}：',
      '梯度下降：x<sub>k+1</sub> = x<sub>k</sub> − α f′(x<sub>k</sub>)；',
      '牛顿法：x<sub>k+1</sub> = x<sub>k</sub> − f′(x<sub>k</sub>)/f″(x<sub>k</sub>)；',
      '割线法用两点梯度差商代替 f″，收敛阶约为 1.618。',
      '收敛速度的差别来自所用导数信息的阶数：梯度下降是线性收敛，割线法与拟牛顿法超线性收敛，牛顿法在极小点附近二次收敛。'
    ],
    unc2d: [
      '二维无约束问题 min f(x₁, x₂) 的求解框架是"定方向 + 定步长"：x<sub>k+1</sub> = x<sub>k</sub> + α<sub>k</sub>d<sub>k</sub>。',
      '最速下降取 d<sub>k</sub> = −g<sub>k</sub>；共轭梯度取 d<sub>k</sub> = −g<sub>k</sub> + β<sub>k</sub>d<sub>k−1</sub>，β<sub>k</sub> = ‖g<sub>k</sub>‖²/‖g<sub>k−1</sub>‖²；',
      'BFGS 用逆海森近似 H<sub>k</sub> 给出 d<sub>k</sub> = −H<sub>k</sub>g<sub>k</sub>，并按 s、y 的秩二校正更新 H；牛顿法则解 ∇²f(x<sub>k</sub>)d = −g<sub>k</sub>。',
      '步长由线搜索给出：精确线搜索把 φ(α) = f(x<sub>k</sub> + αd<sub>k</sub>) 一维极小化；Armijo 回溯只要求 f(x<sub>k</sub>+αd<sub>k</sub>) ≤ f(x<sub>k</sub>) + c₁αg<sub>k</sub>ᵀd<sub>k</sub>；固定步长不检查下降性，可能发散。',
      '收敛速度取决于问题的条件数 κ：最速下降的误差按 ((κ−1)/(κ+1)) 的速率衰减，病态问题（κ 很大）时几乎停滞；牛顿法与拟牛顿法不受这一限制，但需要海森信息或近似。'
    ],
    lp: [
      '线性规划的标准形为 min cᵀx, s.t. Ax = b, x ≥ 0。单纯形法在基本可行解之间迭代：',
      '检验数 σ<sub>j</sub> = c<sub>j</sub> − z<sub>j</sub> 判定当前解是否最优；',
      '入基变量取最大改进方向，出基变量由最小比值 θ = b<sub>i</sub>/a<sub>ij</sub> 确定；',
      '含 ≥ 或 = 约束时用两阶段法，先最小化人工变量之和，再转入原目标。',
      '原问题与对偶问题的最优值相等（强对偶），对偶变量的取值可以解释为对应约束右端项的影子价格。'
    ],
    svm: [
      '软间隔支持向量机求解 min ½‖w‖² + CΣξ<sub>i</sub>，约束为 y<sub>i</sub>(wᵀx<sub>i</sub>+b) ≥ 1 − ξ<sub>i</sub>，ξ<sub>i</sub> ≥ 0。',
      '其拉格朗日对偶为 max Σα<sub>i</sub> − ½ΣΣα<sub>i</sub>α<sub>j</sub>y<sub>i</sub>y<sub>j</sub>K(x<sub>i</sub>,x<sub>j</sub>)，要求 0 ≤ α<sub>i</sub> ≤ C 且 Σα<sub>i</sub>y<sub>i</sub> = 0。',
      'SMO 每次固定其余乘子，只优化一对 (α<sub>i</sub>, α<sub>j</sub>)，沿约束方向解析求解并裁剪到可行区间。',
      '满足 KKT 条件时收敛，此时 α<sub>i</sub> > 0 的样本即为支持向量。',
      '互补松弛条件把样本分成三类：α<sub>i</sub> = 0 落在间隔之外，0 < α<sub>i</sub> < C 恰好落在间隔边界上，α<sub>i</sub> = C 位于间隔之内或被错分。'
    ],
    pricing: [
      '定价问题的第一步是用最小二乘法由 n 组价格-销量数据拟合线性需求 q(p) = a + b·p（b < 0）。',
      '利润函数 π(p) = (p − c)·(a + b·p) 是开口向下的抛物线，其中 c 为单位成本。',
      '对 −π(p) 做一维搜索即得最优价；抛物线顶点的解析解为 p* = −(a − b·c)/(2b)，可与搜索结果互相校验。',
      'R² 只说明样本内的拟合优度：样本少或向价格区间外推时，需求斜率并不稳定，最优价也会随之漂移。'
    ],
    nn: [
      '前向传播逐层计算 z<sup>(l)</sup> = W<sup>(l)</sup>a<sup>(l−1)</sup> + b<sup>(l)</sup>，a<sup>(l)</sup> = σ(z<sup>(l)</sup>)。',
      '损失函数取均方误差 L = (1/n)Σ(ŷ<sub>i</sub> − y<sub>i</sub>)²，反向传播按链式法则逐层求梯度。',
      '优化器决定如何利用梯度更新参数：SGD 直接沿负梯度走，Momentum 累积动量，',
      'RMSprop 按梯度平方的滑动平均缩放步长，Adam 同时估计一阶与二阶矩并做偏差修正。',
      '训练损失下降并不等于泛化更好：应同时观察验证损失，必要时用早停、权重衰减（L2 正则）或 Dropout 抑制过拟合。'
    ],
    constr: [
      '约束优化问题写成 min f(x)，s.t. g<sub>i</sub>(x) ≤ 0（本工作台的约束统一为“≤ 0”形式）。',
      '外点罚函数把它转化为一串无约束问题：P(x, μ) = f(x) + μ·Σ<sub>i</sub> [max(0, g<sub>i</sub>(x))]²，μ 逐次放大。',
      'μ 越大，可行域外的点被罚得越重，P 的极小点就越贴近可行边界；μ → ∞ 时收敛到原问题的最优点。',
      '最优性条件（KKT）：∇f(x*) + Σλ<sub>i</sub>∇g<sub>i</sub>(x*) = 0，λ<sub>i</sub> ≥ 0，λ<sub>i</sub>g<sub>i</sub>(x*) = 0（互补松弛）。',
      '罚函数法给出的乘子估计是 λ<sub>i</sub> ≈ 2μ·max(0, g<sub>i</sub>)；内层收敛时它与由 KKT 方程反算的乘子一致。',
      '外点法的迭代点从可行域外逼近边界，因此中间结果都不可行；内点（障碍）法则始终留在可行域内部。'
    ],
    heur: [
      '启发式算法不依赖梯度，只在搜索范围（盒约束）内采样，因此适合多峰、不可导或没有解析表达的目标函数。',
      '模拟退火借用金属退火的比喻：以概率 P = exp(−Δ/T) 接受变差的解（Δ &gt; 0 为增量，T 为温度），T 从高温缓慢降到接近 0。',
      '温度高时几乎接受任何解，算法在大范围内“游走”；温度降低后越来越挑剔，最终退化为只接受改进的局部搜索。',
      '遗传算法维护一个种群，按适应度做锦标赛选择，再用算术交叉组合两个父代的基因，按变异概率加高斯扰动，并保留精英。',
      '精英保留保证最优值单调不增；多样性下降说明种群聚拢，此时主要靠变异跳出局部极小。',
      '启发式算法只保证概率意义下接近全局最优，函数求值次数通常比梯度法多一到两个数量级，固定随机种子才能复现结果。'
    ]
  };

  var PURPOSE = {
    range: '通过调节搜索区间与精度，观察区间消去法的迭代过程，理解"试探点取法"如何决定收敛速度，并比较黄金分割法、斐波那契法与二分法的差异。',
    point: '比较梯度下降、牛顿法与割线法在同一目标函数上的收敛行为，理解导数信息的阶数对收敛速度的影响，以及学习率对稳定性的约束。',
    unc2d: '在二维测试函数上比较最速下降、共轭梯度、BFGS 与牛顿法的迭代路径，理解方向信息与线搜索如何共同决定收敛速度，并观察病态问题、非凸函数与固定步长发散等现象。',
    constr: '用外点罚函数求解二维约束优化问题，观察罚因子放大时迭代点如何从可行域外逼近约束边界，并验证乘子估计与 KKT 条件。',
    lp: '将实际问题写成线性规划模型，观察单纯形表的入基、出基与主元消去过程，理解检验数与比值测试的作用，并验证最优解。',
    svm: '训练最大间隔分类器，观察 SMO 的乘子更新过程与支持向量的形成，理解惩罚参数 C 与核函数对决策边界的影响。',
    heur: '在多峰函数上分别运行模拟退火与遗传算法，理解温度曲线、接受概率、种群规模与交叉变异概率对搜索行为的影响，并比较两者的收敛代价。',
    nn: '在同一网络结构与初始权重下比较不同一阶优化器的训练过程，理解动量、自适应步长与偏差修正对收敛的作用。',
    pricing: '用最小二乘拟合需求函数，再用黄金分割法搜索最优价格，把一维搜索用于定价与利润最大化问题，并用解析解校验算法结果。'
  };

  var METRIC_LABEL = {
    xStar: '近似最优点 x*', fStar: '最优函数值 f(x*)', iterations: '迭代次数', finalLength: '末区间长度',
    ratio: '区间收缩率', grad: '末端梯度 f′', status: '终止状态', objective: '最优目标值 z*',
    solution: '最优解', accuracy: '训练准确率', supportVectors: '支持向量个数', b: '偏置 b',
    finalLoss: '最终损失', params: '参数总量', seed: '随机种子', noise: '加噪', sampleCount: '样本数',
    price: '最优价格 p*', profit: '最大利润 π*', a: '截距 a', bFit: '斜率 b', r2: '拟合优度 R²',
    priceAnalytic: '顶点价格', converged: '是否收敛', rmse: '均方根误差',
    x: '最优点 x₁', y: '最优点 x₂', fStar: '最优函数值 f(x*)', gradNorm: '末端梯度范数 ‖g‖',
    lambda: '乘子估计 λ', violation: '约束违反量 max gᵢ', kkt: '平稳性残差', mu: '末罚因子 μ',
    bestF: '最优函数值 f_best', evaluations: '函数求值次数', gap: '与已知最优值之差'
  };
  var PARAM_LABEL = {
    f: '目标函数 f(x)', a: '区间左端 a', b: '区间右端 b', eps: '精度 ε',
    x0: '初始点 x₀', xPrev: '前一点 x₋₁', alpha: '学习率 α', tol: '容差 ε',
    maxIter: '最大迭代次数', sense: '优化方向', c: '目标系数 c', constraints: '约束条件',
    preset: '数据集', C: '惩罚参数 C', kernel: '核函数', maxUpdates: '最大更新次数',
    layers: '网络结构', act: '激活函数', optimizer: '优化器', lr: '学习率 η',
    epochs: '训练轮数', sched: '学习率调度', seed: '随机种子', noise: '加噪', source: '数据来源',
    sampleCount: '样本数', prices: '样本价格', demand: '样本销量', unitCost: '单位成本 c', priceRange: '价格区间',
    fit: '需求拟合', problem: '测试函数', search: '线搜索', stepSize: '步长 α',
    mu0: '初始罚因子 μ₀', factor: '罚因子放大系数 c', vtol: '约束容差 ε_g',
    maxOuter: '外层迭代上限', bounds: '搜索范围', T0: '初始温度 T₀', cooling: '降温系数 α',
    markov: '每温度步数 L', Tmin: '终止温度', popSize: '种群规模 N', generations: '进化代数 G',
    pc: '交叉概率 p_c', pm: '变异概率 p_m', tournament: '锦标赛规模 k'
  };

  function fmtConstraint(row) {
    if (!row || !Array.isArray(row.a) || !row.a.every(Number.isFinite) ||
        !['<=', '>=', '='].includes(row.rel) || !Number.isFinite(row.b)) return JSON.stringify(row);
    var parts = [];
    (row.a || []).forEach(function (v, i) {
      if (Math.abs(v) < 1e-12) return;
      parts.push((parts.length && v > 0 ? ' + ' : '') + v + 'x' + (i + 1));
    });
    return (parts.join('') || '0') + ' ' + row.rel + ' ' + row.b;
  }

  function fmtValue(v) {
    if (Array.isArray(v)) {
      if (v.length && typeof v[0] === 'object' && v[0] && v[0].rel) {
        return v.map(fmtConstraint).join('；');
      }
      return v.map(function (x) { return typeof x === 'object' ? JSON.stringify(x) : x; }).join('、');
    }
    if (v && typeof v === 'object') return JSON.stringify(v);
    return String(v);
  }

  function paramTable(params) {
    var rows = Object.keys(params).map(function (k) {
      return '| ' + (PARAM_LABEL[k] || k) + ' | ' + fmtValue(params[k]) + ' |';
    });
    return ['| 参数 | 取值 |', '| --- | --- |'].concat(rows).join('\n');
  }

  /** 指标数值：极小量改用科学计数，避免 1e-7 被固定小数位舍入成 0 */
  function metricNum(v, d) {
    if (typeof v !== 'number' || !isFinite(v)) return U.fmt(v, d);
    return Math.abs(v) !== 0 && Math.abs(v) < 1e-3 ? U.fmtSci(v) : U.fmt(v, d);
  }

  function metricList(m) {
    return Object.keys(m).map(function (k) {
      var v = m[k];
      if (Array.isArray(v)) {
        // 最优解这类数值向量渲染成 (4, 2)，比 "4, 2" 更像一个点
        v = v.length && v.every(Number.isFinite)
          ? '(' + v.map(function (x) { return metricNum(x, 4); }).join(', ') + ')'
          : v.map(function (x) { return metricNum(x, 4); }).join(', ');
      }
      else if (typeof v === 'boolean') v = v ? '是' : '否';
      else v = metricNum(v, 6);
      return '- **' + (METRIC_LABEL[k] || k) + '**：' + v;
    }).join('\n');
  }

  function analysis(rec) {
    var m = rec.metrics || {};
    if (!Object.keys(m).length) return '本条记录未提供实验指标，可重新运行实验后补充。';
    if (rec.lab === 'range') {
      var method = rec.method || '黄金分割法';
      var rate = method.indexOf('二分') >= 0 ? 0.5 : method.indexOf('斐波那契') >= 0 ? null : 0.618;
      var intro = '本次用' + method + '迭代 ' + U.fmt(m.iterations, 0) + ' 次，区间由初始长度收缩到 ' + U.fmt(m.finalLength, 6) +
        '，收缩率约 ' + U.fmtSci(m.ratio) + '。';
      if (rate === 0.618) {
        return intro + '黄金分割法每次舍弃一侧时，区间长度缩短到原来的约 0.618 倍，理论迭代次数约为 ln(ε/L₀)/ln0.618，' +
          '当两个试探点函数值相等时可同时舍弃两端，实际步数可能更少；ε 每缩小 10 倍，迭代次数约增加 4～5 次。';
      }
      if (rate === 0.5) {
        return intro + '二分法每步把区间减半，若未提前找到驻点，迭代次数为 ⌈log₂(L₀/ε)⌉，' +
          '但每步需要计算一次导数，在不可导函数上会失效。';
      }
      return intro + '斐波那契法的收缩比例随剩余步数变化，在给定步数下末区间最短，但需要预先知道总步数；' +
        '步数较多时其比例趋近黄金分割的 0.382/0.618。';
    }
    if (rec.lab === 'point') {
      var st = m.status === 'converged' ? '正常收敛' : '未在给定步数内收敛（状态：' + (m.status || '') + '）';
      var head = '本次使用' + (rec.method || '导数法') + '，' + st + '，共迭代 ' + U.fmt(m.iterations, 0) + ' 次，末端梯度为 ' + U.fmt(m.grad, 8) + '。';
      if ((rec.method || '').indexOf('梯度') >= 0) {
        return head + '梯度下降法的收敛速度受学习率 α 控制：α 过大时会在极小点两侧振荡，α 过小时步长衰减缓慢。' +
          '可在"三法对比"表中查看同一函数、同一起点下牛顿法与割线法的迭代次数。';
      }
      if ((rec.method || '').indexOf('牛顿') >= 0) {
        return head + '牛顿法利用二阶导数直接跳到二次近似的最小点，对于严格凸二次函数，精确计算时一步就能到达最优点；' +
          '当 f″ 接近 0 时牛顿方向无定义，页面会提示"算法失效"。';
      }
      return head + '割线法用相邻两点的梯度差商代替二阶导，收敛阶约 1.618，介于线性与二次之间，每步只需一阶导数。';
    }
    if (rec.lab === 'unc2d') {
      var st2 = m.status === 'converged' ? '正常收敛' : '未在给定步数内收敛（状态：' + (m.status || '') + '）';
      var head2 = '本次使用' + (rec.method || '多维无约束优化的迭代法') + '，' + st2 + '，共迭代 ' + U.fmt(m.iterations, 0) +
        ' 次，末端梯度范数 ' + U.fmt(m.gradNorm, 6) + '，终点 f = ' + U.fmt(m.fStar, 8) + '。';
      if ((rec.method || '').indexOf('最速下降') >= 0) {
        return head2 + '最速下降的方向完全由负梯度决定，精确线搜索下相邻两步的方向接近正交，' +
          '所以在狭长谷底会反复横跳；条件数 κ 越大，误差按 ((κ−1)/(κ+1)) 衰减得越慢。' +
          '可在"四法对比"表中查看同一问题上其余三种方法的迭代次数。';
      }
      if ((rec.method || '').indexOf('共轭') >= 0) {
        return head2 + '共轭梯度用历史方向修正负梯度，在 n 维二次函数上理论上 n 步到达最优点；' +
          '线搜索不够精确时共轭性会被破坏，需要重启（平台在方向失去下降性时自动退回负梯度方向）。';
      }
      if ((rec.method || '').indexOf('BFGS') >= 0) {
        return head2 + 'BFGS 用梯度差商更新逆海森近似，不需要二阶导数却具有超线性收敛速度，' +
          '是工程上最常用的一阶方法；当 yᵀs ≤ 0 时跳过本次更新，以保持 H 的正定性。';
      }
      return head2 + '二维牛顿法每步解 ∇²f(xₖ)d = −gₖ，在极小点附近二次收敛；' +
        '但海森矩阵非正定（鞍点附近或离极小点较远）时牛顿方向未必下降，平台会退化为负梯度方向。';
    }
    if (rec.lab === 'constr') {
      var ok = m.status === 'converged';
      var lamTxt = Array.isArray(m.lambda) ? '(' + m.lambda.map(function (v) { return U.fmt(v, 5); }).join(', ') + ')' : '—';
      return '外点罚函数共做了 ' + U.fmt(m.iterations, 0) + ' 次外层迭代，末罚因子 μ = ' + U.fmtSci(m.mu) +
        '，终止时约束违反量 max gᵢ = ' + U.fmtSci(m.violation) + '，乘子估计 λ = ' + lamTxt +
        '，平稳性残差 ' + U.fmtSci(m.kkt) + '。' +
        (ok
          ? '乘子 λᵢ 只在 gᵢ 起作用（取等号）时才可能为正；互补松弛 λᵢgᵢ = 0 因此自动成立。'
          : '未满足约束容差，说明 μ 还不够大或外层次数不足：可以把放大系数调大，或增加外层迭代上限；' +
            '但 μ 过大时罚函数极其陡峭，内层求解会出现数值停滞。') +
        '注意外点法的中间迭代点都允许落在可行域外，这与始终可行但需要严格内点的障碍函数法不同；' +
        '实际计算中常改用增广拉格朗日法，用乘子的迭代估计降低对 μ 的依赖。';
    }
    if (rec.lab === 'heur') {
      var sa = (rec.method || '').indexOf('模拟退火') >= 0;
      var gap = typeof m.gap === 'number' && isFinite(m.gap) ? m.gap : null;
      return '本次使用' + (rec.method || '启发式算法') + '，共做 ' + U.fmt(m.evaluations, 0) + ' 次函数求值，' +
        '得到最优值 f_best = ' + U.fmtSci(m.bestF) +
        (gap === null ? '' : '，与已知全局最优值相差 ' + U.fmtSci(gap)) + '。' +
        (sa
          ? '模拟退火的关键是温度曲线：T₀ 决定前期能跳多远，降温系数 α 决定“探索”与“开发”的切换速度。' +
            '降温过快会退化为普通局部搜索，过慢则把大量求值浪费在高温游走上。'
          : '遗传算法的关键在多样性：种群规模太小容易早熟收敛，交叉概率过低则个体之间缺少信息交换，' +
            '变异概率过低则难以跳出局部极小。精英保留保证了最优值单调不增。') +
        '启发式算法只给出概率意义下的近似全局最优，固定随机种子后结果才能复现；换种子观察结果的波动，' +
        '比只看一次运行更能说明随机性的影响。';
    }

    if (rec.lab === 'lp') {
      if (m.status !== 'optimal') {
        return '本次求解未能得到最优解，状态为「' + (m.status || '未提供') + '」。可能原因：约束相互矛盾导致可行域为空，' +
          '或目标函数在可行域上无界。建议检查约束的右端项符号与不等号方向。';
      }
      return '经 ' + U.fmt(m.iterations, 0) + ' 次迭代得到最优解，最优目标值 z* = ' + U.fmt(m.objective, 4) +
        '。单纯形法的每一次迭代都从一个基本可行解移动到相邻的、目标值不劣的顶点，' +
        '因此目标值序列单调（最大化时不减、最小化时不增）。若某次比值测试出现 θ = 0，说明发生退化，' +
        '此时可能出现基循环，需要借助 Bland 规则或扰动法处理。';
    }
    if (rec.lab === 'svm') {
      return '训练得到 ' + U.fmt(m.supportVectors, 0) + ' 个支持向量，训练准确率 ' + U.fmt(m.accuracy * 100, 2) +
        '%。只有 α<sub>i</sub> > 0 的样本参与决策函数的构造，其余样本被"忽略"，这正是支持向量机稀疏性的来源。' +
        '惩罚参数 C 越大，违反间隔约束的代价越高。可比较不同 C 下的支持向量个数和分类结果。' +
        '当数据在原始空间线性不可分时，可引入核函数把样本映射到高维空间再求线性超平面。';
    }
    if (rec.lab === 'pricing') {
      var range = (rec.params || {}).priceRange;
      var outside = Array.isArray(range) && (m.priceAnalytic < range[0] || m.priceAnalytic > range[1]);
      return '最小二乘拟合得到 q = ' + U.fmt(m.a, 4) + ' − ' + U.fmt(Math.abs(m.bFit), 4) + '·p（R² = ' + U.fmt(m.r2, 4) + '）。' +
        '黄金分割法迭代 ' + U.fmt(m.iterations, 0) + ' 步得到最优价 p* ≈ ' + U.fmt(m.price, 5) + '，最大利润 π* ≈ ' + U.fmt(m.profit, 4) + '；' +
        '利润曲线的顶点价格为 ' + U.fmt(m.priceAnalytic, 5) + ' 元。' +
        (outside ? '顶点不在指定区间内，区间最优价取更靠近顶点的端点。' :
          '搜索价与顶点价格相差 ' + U.fmt(Math.abs(m.price - m.priceAnalytic), 5) + ' 元。需求曲线不变时，单位成本每上升 1 元，顶点价格上升 0.5 元。');
    }
    if (rec.lab === 'nn') {
      return '训练结束时损失为 ' + U.fmtSci(m.finalLoss) + '。比较优化器时应固定样本、初始权重和训练轮数。SGD 沿负梯度更新；' +
        'Momentum 借助历史梯度累积，在平坦区域仍能保持速度；RMSprop 通过梯度平方的滑动平均为每个参数单独缩放步长；' +
        'Adam 结合两者并做偏差修正。' +
        '需要注意，最终损失更低不一定意味着泛化更好，还应结合验证集判断是否过拟合。';
    }
    return '';
  }

  function build(rec) {
    var d = new Date(rec.createdAt);
    // 记录缺少时间或时间非法时，不能把 "Invalid Date" 写进笔记正文
    var stamp = isNaN(d.getTime()) ? '未记录时间' : d.toLocaleString('zh-CN');
    var title = '实验笔记 · ' + (rec.labName || rec.title);
    var lines = [];
    lines.push('# ' + title);
    lines.push('');
    lines.push('> 记录时间：' + stamp + '　|　实验模块：' + (rec.labName || '—') + '　|　方法：' + (rec.method || '—'));
    lines.push('');
    lines.push('## 一、实验目的');
    lines.push('');
    lines.push(PURPOSE[rec.lab] || '记录一次算法实验的过程与结果。');
    lines.push('');
    lines.push('## 二、实验原理');
    lines.push('');
    (PRINCIPLE[rec.lab] || []).forEach(function (p) { lines.push(p + '  '); });
    lines.push('');
    lines.push('## 三、实验参数');
    lines.push('');
    lines.push(paramTable(rec.params || {}));
    lines.push('');
    lines.push('## 四、实验结果');
    lines.push('');
    lines.push(metricList(rec.metrics || {}));
    lines.push('');
    lines.push('## 五、结果分析');
    lines.push('');
    lines.push(analysis(rec));
    lines.push('');
    lines.push('## 六、结论与思考');
    lines.push('');
    lines.push('1. ' + (rec.lab === 'range'
      ? '黄金分割法和斐波那契法只比较函数值，导数二分法还要求能得到可靠的导数。'
      : rec.lab === 'point'
        ? '牛顿法使用二阶导数，割线法用两次梯度估计曲率；两者的表现都与初始点有关。'
        : rec.lab === 'unc2d'
          ? '在二维问题里，"方向"与"步长"同样重要：最速下降的方向几乎是局部最优的，却因为只看当前梯度而收敛慢；共轭梯度与拟牛顿法用少量历史信息换来了快得多的收敛。'
        : rec.lab === 'lp'
          ? '单纯形法的几何本质是沿可行域顶点移动，代数本质是换基与主元消去。'
          : rec.lab === 'constr'
            ? '罚函数法把约束问题变成一串无约束问题：增大 μ 会加强对违反约束的惩罚，也可能导致数值病态。即使满足 KKT 条件，非凸问题仍需进一步判断。'
          : rec.lab === 'svm'
            ? 'SMO 把大的二次规划拆成一系列两变量子问题，每次都有解析解，工程上易于实现。'
            : rec.lab === 'heur'
              ? '启发式算法用“随机性 + 接受劣解/种群重组”换取跳出局部极小的能力，函数求值次数是它的主要成本；结果必须标注随机种子才有意义。'
            : rec.lab === 'pricing'
              ? '一维搜索可以直接用于定价这类单变量决策问题；当目标函数有解析形式时，算法结果应与解析解对照验证。'
            : '优化器的选择会显著影响训练效率，但超参数（尤其是学习率）往往比优化器本身更关键。'));
    lines.push('2. 参数变化对结果的影响：____________________________________________');
    lines.push('3. 本次实验的疑问：__________________________________________________');
    lines.push('');
    lines.push('---');
    lines.push('');
    lines.push('*本笔记由 OptLab 教学版本地模板生成，可自由编辑后导出。*');
    return { title: title, content: lines.join('\n') };
  }

  /* ---------------- 极简 Markdown 渲染（覆盖笔记所需语法） ---------------- */
  /** 行内渲染：先整体转义，再恢复生成模板用到的 <sub>/<sup> 白名单标签 */
  function inline(s) {
    return U.esc(s)
      .replace(/&lt;(\/??)(sub|sup)&gt;/g, '<$1$2>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function mdToHtml(md) {
    var lines = String(md || '').split(/\r?\n/);
    var out = [];
    var i = 0;
    var inList = null;

    function closeList() {
      if (inList) { out.push('</' + inList + '>'); inList = null; }
    }

    while (i < lines.length) {
      var line = lines[i];
      if (/^\s*$/.test(line)) { closeList(); i++; continue; }

      if (/^#{1,4}\s/.test(line)) {
        closeList();
        var level = line.match(/^#+/)[0].length;
        out.push('<h' + level + '>' + inline(line.replace(/^#+\s*/, '')) + '</h' + level + '>');
        i++; continue;
      }
      if (/^>\s?/.test(line)) {
        closeList();
        out.push('<blockquote style="margin:8px 0;padding:8px 12px;border-left:3px solid var(--line-2);color:var(--muted);font-size:12.5px">' +
          inline(line.replace(/^>\s?/, '')) + '</blockquote>');
        i++; continue;
      }
      if (/^---+\s*$/.test(line)) { closeList(); out.push('<hr class="hr">'); i++; continue; }

      if (/^\|/.test(line) && i + 1 < lines.length && /^\|[\s:|-]+\|?\s*$/.test(lines[i + 1])) {
        closeList();
        var header = splitRow(line);
        i += 2;
        var body = [];
        while (i < lines.length && /^\|/.test(lines[i])) { body.push(splitRow(lines[i])); i++; }
        out.push('<table><thead><tr>' + header.map(function (h) { return '<th>' + inline(h) + '</th>'; }).join('') +
          '</tr></thead><tbody>' + body.map(function (r) {
            return '<tr>' + r.map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>';
          }).join('') + '</tbody></table>');
        continue;
      }

      var m = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(line);
      if (m) {
        var tag = /\d/.test(m[1]) ? 'ol' : 'ul';
        if (inList !== tag) { closeList(); out.push('<' + tag + '>'); inList = tag; }
        out.push('<li>' + inline(m[2]) + '</li>');
        i++; continue;
      }

      closeList();
      // 段落：合并连续非空行
      var para = [line];
      i++;
      while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^[#>\-|]|^\d+\./.test(lines[i])) {
        para.push(lines[i]); i++;
      }
      // 先转义每行的用户文本，再生成 Markdown 硬换行。
      var text = para.map(function (part, index) {
        var separator = index === 0 ? '' : /  $/.test(para[index - 1]) ? '<br>' : ' ';
        return separator + inline(part.trimEnd());
      }).join('');
      out.push('<p>' + text + '</p>');
    }
    closeList();
    return out.join('\n');
  }

  function splitRow(line) {
    return line.replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (s) { return s.trim(); });
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.note = { build: build, mdToHtml: mdToHtml, PARAM_LABEL: PARAM_LABEL, METRIC_LABEL: METRIC_LABEL, fmtConstraint: fmtConstraint };
})(typeof window !== 'undefined' ? window : globalThis);
