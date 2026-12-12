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
      '斐波那契法用 F<sub>k−2</sub>/F<sub>k</sub> 作为收缩比例；二分法则对 f′(x) 求零点。'
    ],
    point: [
      '点搜索法从初始点出发构造下降序列 {x<sub>k</sub>}：',
      '梯度下降：x<sub>k+1</sub> = x<sub>k</sub> − α f′(x<sub>k</sub>)；',
      '牛顿法：x<sub>k+1</sub> = x<sub>k</sub> − f′(x<sub>k</sub>)/f″(x<sub>k</sub>)；',
      '割线法用两点梯度差商代替 f″，收敛阶约为 1.618。'
    ],
    lp: [
      '线性规划的标准形为 min cᵀx, s.t. Ax = b, x ≥ 0。单纯形法在基本可行解之间迭代：',
      '检验数 σ<sub>j</sub> = c<sub>j</sub> − z<sub>j</sub> 判定当前解是否最优；',
      '入基变量取最大改进方向，出基变量由最小比值 θ = b<sub>i</sub>/a<sub>ij</sub> 确定；',
      '含 ≥ 或 = 约束时用两阶段法，先最小化人工变量之和，再转入原目标。'
    ],
    svm: [
      '软间隔支持向量机求解 min ½‖w‖² + CΣξ<sub>i</sub>，约束为 y<sub>i</sub>(wᵀx<sub>i</sub>+b) ≥ 1 − ξ<sub>i</sub>，ξ<sub>i</sub> ≥ 0。',
      '其拉格朗日对偶为 max Σα<sub>i</sub> − ½ΣΣα<sub>i</sub>α<sub>j</sub>y<sub>i</sub>y<sub>j</sub>K(x<sub>i</sub>,x<sub>j</sub>)，要求 0 ≤ α<sub>i</sub> ≤ C 且 Σα<sub>i</sub>y<sub>i</sub> = 0。',
      'SMO 每次固定其余乘子，只优化一对 (α<sub>i</sub>, α<sub>j</sub>)，沿约束方向解析求解并裁剪到可行区间。',
      '满足 KKT 条件时收敛，此时 α<sub>i</sub> > 0 的样本即为支持向量。'
    ],
    pricing: [
      '定价问题的第一步是用最小二乘法由 n 组价格-销量数据拟合线性需求 q(p) = a + b·p（b < 0）。',
      '利润函数 π(p) = (p − c)·(a + b·p) 是开口向下的抛物线，其中 c 为单位成本。',
      '对 −π(p) 做一维搜索即得最优价；抛物线顶点的解析解为 p* = −(a − b·c)/(2b)，可与搜索结果互相校验。'
    ],
    nn: [
      '前向传播逐层计算 z<sup>(l)</sup> = W<sup>(l)</sup>a<sup>(l−1)</sup> + b<sup>(l)</sup>，a<sup>(l)</sup> = σ(z<sup>(l)</sup>)。',
      '损失函数取均方误差 L = (1/n)Σ(ŷ<sub>i</sub> − y<sub>i</sub>)²，反向传播按链式法则逐层求梯度。',
      '优化器决定如何利用梯度更新参数：SGD 直接沿负梯度走，Momentum 累积动量，',
      'RMSprop 按梯度平方的滑动平均缩放步长，Adam 同时估计一阶与二阶矩并做偏差修正。'
    ]
  };

  var PURPOSE = {
    range: '通过调节搜索区间与精度，观察区间收缩法的迭代过程，理解"试探点取法"如何决定收敛速度，并比较黄金分割法、斐波那契法与二分法的差异。',
    point: '比较梯度下降、牛顿法与割线法在同一目标函数上的收敛行为，理解导数信息的阶数对收敛速度的影响，以及学习率对稳定性的约束。',
    lp: '将实际问题写成线性规划模型，观察单纯形表的入基、出基与主元消去过程，理解检验数与比值测试的作用，并验证最优解。',
    svm: '训练最大间隔分类器，观察 SMO 的乘子更新过程与支持向量的形成，理解惩罚参数 C 与核函数对决策边界的影响。',
    nn: '在同一网络结构与初始权重下比较不同一阶优化器的训练过程，理解动量、自适应步长与偏差修正对收敛的作用。',
    pricing: '用最小二乘拟合需求函数，再用黄金分割法搜索最优价格，把一维搜索用于定价与利润最大化问题，并用解析解校验算法结果。'
  };

  var METRIC_LABEL = {
    xStar: '近似最优点 x*', fStar: '最优函数值 f(x*)', iterations: '迭代次数', finalLength: '末区间长度',
    ratio: '区间收缩率', grad: '末端梯度 f′', status: '终止状态', objective: '最优目标值 z*',
    solution: '最优解', accuracy: '训练准确率', supportVectors: '支持向量个数', b: '偏置 b',
    finalLoss: '最终损失', params: '参数总量', seed: '随机种子', noise: '加噪', sampleCount: '样本数',
    price: '最优价格 p*', profit: '最大利润 π*', a: '截距 a', bFit: '斜率 b', r2: '拟合优度 R²',
    priceAnalytic: '顶点价格', converged: '是否收敛', rmse: '均方根误差'
  };
  var PARAM_LABEL = {
    f: '目标函数 f(x)', a: '区间左端 a', b: '区间右端 b', eps: '精度 ε',
    x0: '初始点 x₀', xPrev: '前一点 x₋₁', alpha: '学习率 α', tol: '容差 ε',
    maxIter: '最大迭代次数', sense: '优化方向', c: '目标系数 c', constraints: '约束条件',
    preset: '数据集', C: '惩罚参数 C', kernel: '核函数', maxUpdates: '最大更新次数',
    layers: '网络结构', act: '激活函数', optimizer: '优化器', lr: '学习率 η',
    epochs: '训练轮数', sched: '学习率调度', seed: '随机种子', noise: '加噪', source: '数据来源',
    sampleCount: '样本数', prices: '样本价格', demand: '样本销量', unitCost: '单位成本 c', priceRange: '价格区间',
    fit: '需求拟合'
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

  function metricList(m) {
    return Object.keys(m).map(function (k) {
      var v = m[k];
      if (Array.isArray(v)) v = v.map(function (x) { return U.fmt(x, 4); }).join(', ');
      else if (typeof v === 'boolean') v = v ? '是' : '否';
      else v = U.fmt(v, 6);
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
      var head = '本次使用' + (rec.method || '点搜索法') + '，' + st + '，共迭代 ' + U.fmt(m.iterations, 0) + ' 次，末端梯度为 ' + U.fmt(m.grad, 8) + '。';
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
    var title = '实验笔记 · ' + (rec.labName || rec.title);
    var lines = [];
    lines.push('# ' + title);
    lines.push('');
    lines.push('> 记录时间：' + d.toLocaleString('zh-CN') + '　|　实验模块：' + (rec.labName || '—') + '　|　方法：' + (rec.method || '—'));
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
        : rec.lab === 'lp'
          ? '单纯形法的几何本质是沿可行域顶点移动，代数本质是换基与主元消去。'
          : rec.lab === 'svm'
            ? 'SMO 把大的二次规划拆成一系列两变量子问题，每次都有解析解，工程上易于实现。'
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
