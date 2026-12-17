/* ============================================================
 * 视图：原理页（八篇）
 * 路由：#/lab/<id>/intro　内容：定义、公式、适用条件、计算步骤、常见误区、示意图
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;

  /* ---------------- 示意图（内联 SVG，每页一张） ---------------- */
  function figRange() {
    var f = function (t) { return (t - 0.56) * (t - 0.56) * 2.1 + 0.16; };
    var W = 720, H = 240, pad = { l: 40, r: 20, t: 18, b: 34 };
    var x = function (t) { return pad.l + t * (W - pad.l - pad.r); };
    var y = function (v) { return H - pad.b - v * (H - pad.t - pad.b) / 1.1; };
    var pts = [];
    for (var i = 0; i <= 80; i++) { var t = i / 80; pts.push((i ? 'L' : 'M') + x(t).toFixed(1) + ',' + y(f(t)).toFixed(1)); }
    function vline(t, label, color, dy) {
      return '<line x1="' + x(t) + '" y1="' + y(f(t)) + '" x2="' + x(t) + '" y2="' + (H - pad.b) + '" stroke="' + color + '" stroke-width="1.3" stroke-dasharray="3 3"/>' +
        '<circle cx="' + x(t) + '" cy="' + y(f(t)) + '" r="4.5" fill="#fff" stroke="' + color + '" stroke-width="2"/>' +
        '<text x="' + x(t) + '" y="' + (y(f(t)) + (dy || -10)) + '" text-anchor="middle" font-size="12" fill="' + color + '" font-weight="600">' + label + '</text>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="区间消去示意：比较两个试探点的函数值决定舍弃哪一段">' +
      '<rect x="' + x(0.3) + '" y="' + pad.t + '" width="' + (x(0.86) - x(0.3)) + '" height="' + (H - pad.t - pad.b) + '" fill="#c2410c" opacity="0.07"/>' +
      '<rect x="' + x(0.08) + '" y="' + pad.t + '" width="' + (x(0.3) - x(0.08)) + '" height="' + (H - pad.t - pad.b) + '" fill="#efebe3"/>' +
      '<line x1="' + pad.l + '" y1="' + (H - pad.b) + '" x2="' + (W - pad.r) + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      '<path d="' + pts.join(' ') + '" fill="none" stroke="#0f6b63" stroke-width="2.4"/>' +
      vline(0.08, 'a', '#c2410c', 18) + vline(0.86, 'b', '#c2410c', 18) + vline(0.44, 'a₁', '#b7791f') + vline(0.72, 'b₁', '#b7791f') +
      '<text x="' + x(0.19) + '" y="' + (pad.t + 16) + '" font-size="11" fill="#6f6a61" text-anchor="middle">舍弃（f(a₁) &gt; f(b₁)）</text>' +
      '<text x="' + pad.l + '" y="14" font-size="11" fill="#6f6a61">f(x)</text><text x="' + (W - pad.r + 4) + '" y="' + (H - pad.b + 14) + '" font-size="11" fill="#6f6a61">x</text>' +
      '</svg>';
  }

  function figPoint() {
    var f = function (x) { return 0.5 * (x - 2) * (x - 2) + 0.4; };
    var W = 720, H = 240, pad = { l: 40, r: 20, t: 18, b: 34 };
    var x = function (v) { return pad.l + (v + 1) / 6 * (W - pad.l - pad.r); };
    var y = function (v) { return H - pad.b - v / 5.2 * (H - pad.t - pad.b); };
    var pts = [];
    for (var i = 0; i <= 80; i++) { var v = -1 + 6 * i / 80; pts.push((i ? 'L' : 'M') + x(v).toFixed(1) + ',' + y(f(v)).toFixed(1)); }
    var x0 = 0, g = f(x0 + 1e-3) - 0, slope = 2 * 0.5 * (x0 - 2);
    var x1 = x0 - 0.2 * slope, x2 = x1 - 0.2 * (x1 - 2);
    function dot(v, label, color, dy) {
      return '<circle cx="' + x(v) + '" cy="' + y(f(v)) + '" r="5" fill="#fff" stroke="' + color + '" stroke-width="2.2"/>' +
        '<text x="' + x(v) + '" y="' + (y(f(v)) + (dy || -10)) + '" text-anchor="middle" font-size="12" fill="' + color + '" font-weight="600">' + label + '</text>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="导数法示意：沿负梯度方向从 x0 移动到 x1、x2 逐步逼近极小点">' +
      '<line x1="' + pad.l + '" y1="' + (H - pad.b) + '" x2="' + (W - pad.r) + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      '<path d="' + pts.join(' ') + '" fill="none" stroke="#0f6b63" stroke-width="2.4"/>' +
      '<line x1="' + x(x0) + '" y1="' + y(f(x0)) + '" x2="' + x(x1) + '" y2="' + y(f(x1)) + '" stroke="#c2410c" stroke-width="1.8" marker-end="url(#ar)"/>' +
      '<line x1="' + x(x1) + '" y1="' + y(f(x1)) + '" x2="' + x(x2) + '" y2="' + y(f(x2)) + '" stroke="#c2410c" stroke-width="1.8" marker-end="url(#ar)"/>' +
      dot(x0, 'x₀', '#c2410c', 20) + dot(x1, 'x₁', '#c2410c', 20) + dot(x2, 'x₂', '#c2410c', 20) + dot(2, 'x*', '#1c1b19') +
      '<defs><marker id="ar" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#c2410c"/></marker></defs>' +
      '<text x="' + pad.l + '" y="14" font-size="11" fill="#6f6a61">f(x)</text><text x="' + (W - pad.r + 4) + '" y="' + (H - pad.b + 14) + '" font-size="11" fill="#6f6a61">x</text>' +
      '</svg>';
  }

  function figUnc2d() {
    var W = 720, H = 268, pad = { l: 40, r: 22, t: 16, b: 30 };
    var cx = pad.l + (W - pad.l - pad.r) * 0.63;
    var cy = pad.t + (H - pad.t - pad.b) * 0.52;
    var rings = '';
    var radii = [1.9, 1.55, 1.2, 0.85, 0.5];
    radii.forEach(function (k, i) {
      rings += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (150 * k) + '" ry="' + (46 * k) +
        '" transform="rotate(-22 ' + cx + ' ' + cy + ')" fill="none" stroke="' +
        (i === radii.length - 1 ? '#b7791f' : '#cfc8bb') + '" stroke-width="' + (i === radii.length - 1 ? 1.8 : 1.1) + '"/>';
    });
    // 最速下降的锯齿路径（相邻两步接近正交）
    var pts = [
      [cx - 168, cy + 46], [cx - 96, cy + 12], [cx - 92, cy - 34], [cx - 40, cy - 12],
      [cx - 38, cy + 8], [cx - 12, cy - 2], [cx - 11, cy + 3]
    ];
    var path = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var dots = pts.map(function (p, i) {
      return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === 0 ? 5.2 : 3.4) + '" fill="' +
        (i === 0 ? '#c2410c' : '#fff') + '" stroke="#c2410c" stroke-width="1.8"/>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="多维无约束优化示意：等高线、最速下降的锯齿轨迹与最优点">' +
      '<rect x="' + pad.l + '" y="' + pad.t + '" width="' + (W - pad.l - pad.r) + '" height="' + (H - pad.t - pad.b) + '" fill="#fbfaf6"/>' +
      rings +
      '<path d="' + path + '" fill="none" stroke="#c2410c" stroke-width="1.7" stroke-dasharray="5 3"/>' +
      dots +
      '<circle cx="' + cx + '" cy="' + cy + '" r="4" fill="#1c1b19"/>' +
      '<text x="' + (cx + 9) + '" y="' + (cy - 8) + '" font-size="11.5" fill="#1c1b19" font-weight="600">x*</text>' +
      '<text x="' + (pts[0][0] - 6) + '" y="' + (pts[0][1] + 20) + '" font-size="11" fill="#c2410c">x₀</text>' +
      '<text x="' + (pad.l + 10) + '" y="' + (pad.t + 18) + '" font-size="11" fill="#6f6a61">等高线：同一椭圆上 f 相等</text>' +
      '<text x="' + (pad.l + 10) + '" y="' + (H - pad.b - 8) + '" font-size="11" fill="#c2410c">负梯度方向只在局部最优 ⇒ 锯齿前进</text>' +
      '<line x1="' + pad.l + '" y1="' + (H - pad.b) + '" x2="' + (W - pad.r) + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      '<text x="' + (W - pad.r + 6) + '" y="' + (H - pad.b + 4) + '" font-size="11" fill="#6f6a61">x₁</text>' +
      '<text x="' + (pad.l - 10) + '" y="' + (pad.t + 12) + '" font-size="11" fill="#6f6a61">x₂</text>' +
      '</svg>';
  }

  function figLP() {
    var W = 720, H = 260, pad = { l: 40, r: 20, t: 18, b: 34 };
    var x = function (v) { return pad.l + v / 6 * (W - pad.l - pad.r); };
    var y = function (v) { return H - pad.b - v / 5 * (H - pad.t - pad.b); };
    var poly = [[0, 0], [4, 0], [4, 2], [2, 3], [0, 3]];
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="线性规划示意：可行域多边形、目标函数等值线与顶点上的最优解">' +
      '<polygon points="' + poly.map(function (p) { return x(p[0]) + ',' + y(p[1]); }).join(' ') + '" fill="#6d28d9" opacity="0.12" stroke="#6d28d9" stroke-opacity="0.6" stroke-width="1.5"/>' +
      '<line x1="' + pad.l + '" y1="' + (H - pad.b) + '" x2="' + (W - pad.r) + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      '<line x1="' + pad.l + '" y1="' + pad.t + '" x2="' + pad.l + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      [2, 3, 4].map(function (k) {
        return '<line x1="' + pad.l + '" y1="' + y(k) + '" x2="' + (W - pad.r) + '" y2="' + y(k - 1.333) + '" stroke="#0f6b63" stroke-width="1" stroke-dasharray="4 3" opacity="0.6"/>';
      }).join('') +
      poly.map(function (p) { return '<circle cx="' + x(p[0]) + '" cy="' + y(p[1]) + '" r="4" fill="#fff" stroke="#6d28d9" stroke-width="1.8"/>'; }).join('') +
      '<circle cx="' + x(4) + '" cy="' + y(2) + '" r="6" fill="#c2410c" stroke="#fff" stroke-width="2"/>' +
      '<text x="' + (x(4) + 10) + '" y="' + (y(2) + 4) + '" font-size="12" fill="#c2410c" font-weight="600">最优顶点 (4, 2)</text>' +
      '<text x="' + pad.l + '" y="14" font-size="11" fill="#6f6a61">x₂</text><text x="' + (W - pad.r + 4) + '" y="' + (H - pad.b + 14) + '" font-size="11" fill="#6f6a61">x₁</text>' +
      '<text x="' + (W - pad.r - 4) + '" y="' + (y(3) - 6) + '" font-size="11" fill="#0f6b63" text-anchor="end">z = 2x₁ + 3x₂ 的等值线</text>' +
      '</svg>';
  }

  function figSVM() {
    var W = 720, H = 260, pad = { l: 40, r: 20, t: 18, b: 34 };
    var cx = W / 2, cy = H / 2 + 6;
    var rnd = root.OptLab.algo.mulberry32(7);
    var pos = '', neg = '';
    for (var i = 0; i < 9; i++) {
      var a = rnd() * Math.PI * 2, r1 = 10 + rnd() * 22, r2 = 62 + rnd() * 34;
      pos += '<circle cx="' + (cx - 110 + Math.cos(a) * r1).toFixed(1) + '" cy="' + (cy + Math.sin(a) * r1 * 0.7).toFixed(1) + '" r="5" fill="#e2580f" stroke="#fff" stroke-width="1.2"/>';
      neg += '<circle cx="' + (cx + 110 + Math.cos(a) * r2 * 0.5).toFixed(1) + '" cy="' + (cy + Math.sin(a) * r2 * 0.45).toFixed(1) + '" r="5" fill="#2b5fd9" stroke="#fff" stroke-width="1.2"/>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="支持向量机示意：两类样本、最大间隔超平面与间隔边界">' +
      '<line x1="' + pad.l + '" y1="' + (H - 40) + '" x2="' + (W - pad.r) + '" y2="' + (H - 40) + '" stroke="#c9c3b8"/>' +
      pos + neg +
      '<line x1="' + pad.l + '" y1="' + (H - 34) + '" x2="' + (W - pad.r) + '" y2="14" stroke="#0f6b63" stroke-width="2.2"/>' +
      '<line x1="' + (pad.l + 40) + '" y1="' + (H - 22) + '" x2="' + (W - pad.r) + '" y2="' + (14 + 52) + '" stroke="#b7791f" stroke-width="1.3" stroke-dasharray="5 4"/>' +
      '<line x1="' + pad.l + '" y1="' + (H - 92) + '" x2="' + (W - pad.r - 40) + '" y2="4" stroke="#b7791f" stroke-width="1.3" stroke-dasharray="5 4"/>' +
      '<text x="' + (W - pad.r - 6) + '" y="' + (14 + 18) + '" font-size="11" fill="#0f6b63" text-anchor="end">决策边界 wᵀx + b = 0</text>' +
      '<text x="' + (W - pad.r - 6) + '" y="' + (14 + 70) + '" font-size="11" fill="#b7791f" text-anchor="end">间隔边界 y·(wᵀx + b) = 1</text>' +
      '<text x="' + (cx - 110) + '" y="' + (cy - 42) + '" font-size="11" fill="#e2580f" text-anchor="middle">y = +1</text>' +
      '<text x="' + (cx + 110) + '" y="' + (cy + 48) + '" font-size="11" fill="#2b5fd9" text-anchor="middle">y = −1</text>' +
      '</svg>';
  }

  function figNN() {
    var W = 720, H = 240;
    var layers = [[140, [70, 120, 170]], [330, [40, 75, 110, 145, 180, 215]], [540, [70, 120, 170]], [660, [120]]];
    var lines = '';
    layers.slice(0, -1).forEach(function (L, li) {
      var N = layers[li + 1];
      L[1].forEach(function (y1) { N[1].forEach(function (y2) {
        var w = (Math.abs(y1 * 7 + y2 * 3) % 10) / 10;
        lines += '<line x1="' + L[0] + '" y1="' + y1 + '" x2="' + N[0] + '" y2="' + y2 + '" stroke="#0f6b63" stroke-width="' + (0.4 + w * 1.6) + '" opacity="' + (0.25 + w * 0.5).toFixed(2) + '"/>';
      }); });
    });
    var nodes = layers.map(function (L, li) {
      return L[1].map(function (y) {
        var r = li === 0 || li === layers.length - 1 ? 9 : 6;
        return '<circle cx="' + L[0] + '" cy="' + y + '" r="' + r + '" fill="#fff" stroke="#c2410c" stroke-width="' + (li === 0 ? 2.6 : 1.8) + '"/>';
      }).join('');
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="神经网络示意：1-6-3-1 全连接网络，连线粗细表示权重大小">' + lines + nodes +
      '<text x="140" y="232" font-size="11" fill="#6f6a61" text-anchor="middle">输入 x（1）</text>' +
      '<text x="330" y="232" font-size="11" fill="#6f6a61" text-anchor="middle">隐藏层 1（激活 tanh）</text>' +
      '<text x="540" y="232" font-size="11" fill="#6f6a61" text-anchor="middle">隐藏层 2</text>' +
      '<text x="660" y="232" font-size="11" fill="#6f6a61" text-anchor="middle">输出 ŷ</text>' +
      '</svg>';
  }

  /* ---------------- 五篇原理 ---------------- */
  function figConstr() {
    var W = 720, H = 268, pad = { l: 44, r: 22, t: 16, b: 30 };
    var cx = pad.l + (W - pad.l - pad.r) * 0.44;
    var cy = pad.t + (H - pad.t - pad.b) * 0.52;
    var R = 86;
    var ell = '';
    [1.85, 1.5, 1.15, 0.82, 0.5].forEach(function (k, i) {
      ell += '<ellipse cx="' + (cx + 40) + '" cy="' + (cy - 26) + '" rx="' + (118 * k) + '" ry="' + (50 * k) + '"' +
        ' transform="rotate(-24 ' + (cx + 40) + ' ' + (cy - 26) + ')" fill="none" stroke="' +
        (i === 4 ? '#b7791f' : '#d3ccbf') + '" stroke-width="' + (i === 4 ? 1.6 : 1.1) + '"/>';
    });
    var ox = cx + R * Math.cos(-Math.PI / 6), oy = cy + R * Math.sin(-Math.PI / 6);
    var path = [[cx + 200, cy - 100], [cx + 150, cy - 72], [cx + 104, cy - 52], [ox, oy]];
    var line = path.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var dots = path.map(function (p, i) {
      return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (i === 0 ? 5 : 3.6) + '"' +
        ' fill="' + (i === path.length - 1 ? '#fff' : '#fff') + '" stroke="#c2410c" stroke-width="1.8"/>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="约束优化示意：圆内为可行域，迭代点从可行域外逐步逼近边界上的最优点">' +
      '<rect x="' + pad.l + '" y="' + pad.t + '" width="' + (W - pad.l - pad.r) + '" height="' + (H - pad.t - pad.b) + '" fill="#fbfaf6"/>' +
      ell +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="rgba(15,107,99,0.10)"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="#0f6b63" stroke-width="2"/>' +
      '<path d="' + line + '" fill="none" stroke="#c2410c" stroke-width="1.7" stroke-dasharray="5 4"/>' +
      dots +
      '<circle cx="' + ox.toFixed(1) + '" cy="' + oy.toFixed(1) + '" r="5" fill="#0f6b63" stroke="#fff" stroke-width="1.8"/>' +
      '<text x="' + (ox + 9).toFixed(1) + '" y="' + (oy - 8).toFixed(1) + '" font-size="11.5" fill="#0f6b63" font-weight="600">x*</text>' +
      '<text x="' + (path[0][0] - 4).toFixed(1) + '" y="' + (path[0][1] - 10).toFixed(1) + '" font-size="11" fill="#c2410c" text-anchor="end">x₀（可行域外）</text>' +
      '<text x="' + (cx + 8) + '" y="' + (cy - R - 8) + '" font-size="11" fill="#0f6b63">约束边界 g₁ = 0</text>' +
      '<text x="' + (cx - 74) + '" y="' + (cy + 58) + '" font-size="11" fill="#6f6a61">可行域 g ≤ 0</text>' +
      '<text x="' + (cx + 96) + '" y="' + (cy + 46) + '" font-size="11" fill="#b7791f">f 的等高线</text>' +
      '<line x1="' + pad.l + '" y1="' + (H - pad.b) + '" x2="' + (W - pad.r) + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      '<line x1="' + pad.l + '" y1="' + pad.t + '" x2="' + pad.l + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      '<text x="' + (W - pad.r + 4) + '" y="' + (H - pad.b + 14) + '" font-size="11" fill="#6f6a61">x</text>' +
      '<text x="' + (pad.l - 12) + '" y="' + (pad.t + 12) + '" font-size="11" fill="#6f6a61">y</text>' +
      '</svg>';
  }

  function figHeur() {
    var W = 720, H = 268, pad = { l: 44, r: 22, t: 18, b: 34 };
    var x = function (u) { return pad.l + u * (W - pad.l - pad.r); };
    var y = function (v) { return H - pad.b - v * (H - pad.t - pad.b) / 0.82; };
    var fu = function (u) { return 0.55 + 0.16 * Math.cos(6 * Math.PI * u) - 0.25 * u; };
    var pts = [];
    for (var i = 0; i <= 120; i++) {
      var u = i / 120;
      pts.push((i ? 'L' : 'M') + x(u).toFixed(1) + ',' + y(fu(u)).toFixed(1));
    }
    var jumps = [0.17, 0.34, 0.50, 0.66, 0.80, 0.83];
    var jumpDots = jumps.map(function (u, i) {
      return '<circle cx="' + x(u).toFixed(1) + '" cy="' + y(fu(u)).toFixed(1) + '" r="' + (i === jumps.length - 1 ? 5 : 3.4) + '"' +
        ' fill="' + (i === jumps.length - 1 ? '#c2410c' : '#fff') + '" stroke="#c2410c" stroke-width="1.7"/>';
    }).join('');
    var arrows = '';
    for (var k = 1; k < jumps.length; k++) {
      arrows += '<line x1="' + x(jumps[k - 1]).toFixed(1) + '" y1="' + y(fu(jumps[k - 1])).toFixed(1) +
        '" x2="' + x(jumps[k]).toFixed(1) + '" y2="' + y(fu(jumps[k])).toFixed(1) +
        '" stroke="rgba(194,65,12,0.55)" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#arHeur)"/>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="viz-svg" role="img" aria-label="启发式算法示意：多峰函数上的随机采样点允许暂时上坡，从而跳出局部极小">' +
      '<defs><marker id="arHeur" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="rgba(194,65,12,0.65)"/></marker></defs>' +
      '<path d="' + pts.join(' ') + '" fill="none" stroke="#0f6b63" stroke-width="2.2"/>' +
      arrows + jumpDots +
      '<text x="' + x(0.17).toFixed(1) + '" y="' + (y(fu(0.17)) - 10).toFixed(1) + '" font-size="11" fill="#6f6a61" text-anchor="middle">局部极小</text>' +
      '<text x="' + x(0.83).toFixed(1) + '" y="' + (y(fu(0.83)) + 22).toFixed(1) + '" font-size="11" fill="#c2410c" text-anchor="middle">全局极小</text>' +
      '<text x="' + x(0.40).toFixed(1) + '" y="' + (pad.t + 16) + '" font-size="11" fill="#c2410c">允许暂时上坡：P = exp(−Δ/T)</text>' +
      '<line x1="' + pad.l + '" y1="' + (H - pad.b) + '" x2="' + (W - pad.r) + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      '<line x1="' + pad.l + '" y1="' + pad.t + '" x2="' + pad.l + '" y2="' + (H - pad.b) + '" stroke="#c9c3b8"/>' +
      '<text x="' + (W - pad.r + 4) + '" y="' + (H - pad.b + 14) + '" font-size="11" fill="#6f6a61">x</text>' +
      '<text x="' + (pad.l - 12) + '" y="' + (pad.t + 12) + '" font-size="11" fill="#6f6a61">f(x)</text>' +
      '</svg>';
  }

  var PAGES = {
    range: {
      title: '区间消去法', badge: '一维搜索', lab: '#/lab/range', fig: figRange, figCap: '图 1　比较 f(a₁) 与 f(b₁) 决定舍弃左段还是右段',
      def: '（也称区间收缩法、试探法）区间消去法解决的是一维极小问题 min f(x), x ∈ [a, b]：在区间内取两个试探点，比较它们的函数值，排除不可能含极小点的一段，反复进行直到区间短到可以接受。它只用到函数值的比较，不要求导数，是最"朴素"的一维搜索。',
      formulas: [
        ['黄金分割法试探点', 'a₁ = a + ρ(b − a)，b₁ = b − ρ(b − a)，ρ = (3 − √5)/2 ≈ 0.382'],
        ['区间收缩规律', 'Lₖ = 0.618ᵏ · L₀，所需迭代次数 k ≈ ln(ε/L₀) / ln 0.618'],
        ['斐波那契法比例', 'a₁ = a + (Fₖ₋₂/Fₖ)(b − a)，b₁ = b − (Fₖ₋₂/Fₖ)(b − a)'],
        ['二分法决策', 'm = (a + b)/2；f′(m) &gt; 0 ⇒ 极小点在 [a, m]，小于零时在 [m, b]，为零时检查驻点']
      ],
      conds: '函数在区间上必须单峰：只有一个极小点，且极小点左侧单调递减、右侧单调递增。若区间内有多个极值点，算法仍会停止，但停在一个局部极小点，换一个起点可能得到另一个答案。二分法额外要求 f 可导且 f′ 在区间内变号。本平台用中心差分计算数值导数，在不可导点附近结果不可靠。',
      steps: [
        '确定初始区间 [a, b] 与精度 ε（区间长度的上限，不是函数值的精度）。',
        '按所选方法计算两个试探点 a₁ &lt; b₁，求 f(a₁) 与 f(b₁)。',
        '若 f(a₁) &gt; f(b₁)，极小点不可能在 [a, a₁]，令 a ← a₁；若 f(a₁) &lt; f(b₁)，令 b ← b₁；相等时两端都可以舍弃。',
        '黄金分割法的关键：新区间里必有一个旧试探点仍可复用，所以每步只需计算一个新函数值。',
        '当 b − a ≤ ε 时停止，取区间中点作为 x* 的近似。'
      ],
      pitfalls: [
        '把 ε 理解成"函数值误差"：ε 约束的是区间长度，最终 x* 的误差不超过 ε/2，但 f(x*) 的误差与 f 在极小点附近的曲率有关。',
        '在非单峰区间上使用：例如 sin(x) 在 [0, 20] 上内部有 3 个极小点和 3 个极大点，结果只对某一个局部负责。实验页会检测并提示。',
        '以为二分法"迭代少所以一定快"：它每步要算一次导数，而本平台的数值导数需要两次函数求值。'
      ],
      example: '把目标设为 (x−2)²+1，先用区间 [0,5]，不要急着看最终答案。第一次试探的横坐标约为 1.910 和 3.090。前者离 2 只有约 0.090，函数值较小，所以右端点可以从 5 移到 3.090。第二步开始时，先用尺子在纸上画出新区间，在中心附近标出两个试探点，再对照迭代表中的左右端点。表中每行给出作决定前的区间，操作一列决定下一行的端点。常规黄金分割可复用一个旧点，工作台为逐行展示重算两个函数值。把初始区间改为 [0,4]，观察两侧函数值相等时能同时删去多少。最后把函数换为平方根函数，取左端点为负的区间。中点可计算并不能保证全区间都有定义，遇到无效试探点时应先修正输入。记录实验时建议同时写下区间长度、返回点、函数值和停止原因，以便判断缩短区间是否确实改善了近似解。',
      next: '进入实验后先把 ε 从 1e−2 改到 1e−6，观察迭代次数如何按 ln(ε) 增长；再把目标函数换成 sin(x) 看非单峰提示。'
    },
    point: {
      title: '导数法', badge: '一维搜索', lab: '#/lab/point', fig: figPoint, figCap: '图 1　梯度下降：每一步沿负梯度方向移动，步长由学习率决定',
      def: '导数法不从"区间"出发，而是从一个初始点 x₀ 出发，利用导数信息构造一个移动方向与步长，生成序列 x₁, x₂, … 逼近极小点。按使用导数的阶数分为梯度下降法（一阶）、牛顿法（二阶）和割线法（用差商近似二阶）。',
      formulas: [
        ['梯度下降法', 'xₖ₊₁ = xₖ − α · f′(xₖ)，α 为学习率（步长）'],
        ['牛顿法', 'xₖ₊₁ = xₖ − f′(xₖ) / f″(xₖ)'],
        ['割线法', 'xₖ₊₁ = xₖ − (xₖ − xₖ₋₁) · f′(xₖ) / (f′(xₖ) − f′(xₖ₋₁))'],
        ['停止准则', '|f′(xₖ)| &lt; ε，或达到最大迭代次数']
      ],
      conds: '梯度下降要求 f 一阶可导，且学习率满足 α &lt; 2/L（L 为 f″ 的上界）才稳定；对二次函数 f = ½λx² 这个界就是 α &lt; 2/λ。牛顿法要求 f 二阶可导且 f″ 在迭代点处不为 0，否则牛顿方向无定义；它对初始点敏感，离极小点远时可能发散。割线法需要两个初始点 x₀、x₋₁，且两点的导数不能相等。',
      steps: [
        '给定初始点 x₀（割线法还要给 x₋₁），计算 f′(x₀)。',
        '按方法计算移动量 Δx：梯度下降是 −α f′，牛顿法是 −f′/f″，割线法是 −(xₖ − xₖ₋₁)f′ₖ/(f′ₖ − f′ₖ₋₁)。',
        '更新 xₖ₊₁ = xₖ + Δx，重新计算梯度。',
        '检查停止准则；若 |x| 超过 1e10 判定发散，若 Δx 小于 1e−14 判定停滞。'
      ],
      pitfalls: [
        '学习率越大收敛越快：对 f(x) = (x − 2)²，α = 0.2 稳定收敛，α = 3 直接发散。',
        '在 f″ = 0 的点用牛顿法：例如 f(x) = x，一阶导数恒为 1，没有驻点，且 f″ 恒为 0，牛顿方向不存在。',
        '把割线法用在 x₀ = x₋₁：差商分母为 0，算法立即失效。'
      ],
      example: '在二次函数 (x−2)² 上取初始点 0，导数是 2x−4。令每一步与最优点的有向距离为 e，代入更新式可得下一步距离为 (1−2α)e。取 α=0.2，距离每步缩小到原来的六成，前三个位置依次为 0、0.8 和 1.28。改取 0.75 后乘数是负的二分之一，虽然点在谷底两边来回移动，误差仍逐次减小。若取 1，轨迹在 0 与 4 之间循环；再继续增大步长，误差绝对值就会增长。试着用回放按钮检查这几种轨迹，再对照梯度范数图的斜率。回到初始点，牛顿法用曲率 2 修正方向，理论上一次就到 2。计算机通过差分近似导数，舍入误差可能让停止条件晚一步满足。改用绝对值函数并从零出发，中心差分可能给出零，左右差商却分别为负一和正一。记录结果时应区分光滑函数的驻点、不可导点和迭代上限三种情形。试着把初始点改为 6，保持学习率 0.2，先在纸上算出第一步的位置 4.4，再对照迭代表。若两次实验的停止精度相同，第二次的初始误差是第一次的两倍，需要更多步才能达到同一精度。还可以把学习率设为 0.5，此时误差乘数为零。这个结果依赖于二次项的系数，把函数改成 3(x−2)² 后就要重新计算合适的步长。',
      next: '先在默认函数上把 α 设为 0.2、1.2、3 三档对比，再切换到牛顿法观察"一步到位"，最后看"梯度范数下降"图比较三种方法的收敛速度。'
    },
    unc2d: {
      title: '多维无约束优化', badge: '无约束优化', lab: '#/lab/unc2d', fig: figUnc2d, figCap: '图 1　等高线与最速下降的锯齿路径：方向永远取负梯度，靠近最优点时步长越来越小',
      def: '二维无约束问题 min f(x₁, x₂) 不再有"搜索区间"，迭代格式统一写成 xₖ₊₁ = xₖ + αₖdₖ：方向 dₖ 由梯度、共轭方向或逆海森矩阵给出，步长 αₖ 由线搜索给出。所有方法共用同一套"方向 + 步长"框架，区别只在用多少历史信息来决定方向。工作台中自变量写作 x、y，分别对应 x₁、x₂。',
      formulas: [
        ['最速下降', 'dₖ = −gₖ，gₖ = ∇f(xₖ)'],
        ['共轭梯度 (FR)', 'dₖ = −gₖ + βₖdₖ₋₁，βₖ = ‖gₖ‖² / ‖gₖ₋₁‖²'],
        ['BFGS', 'dₖ = −Hₖgₖ，Hₖ₊₁ = (I − ρsyᵀ)Hₖ(I − ρysᵀ) + ρssᵀ，ρ = 1/(yᵀs)'],
        ['牛顿法', '解 ∇²f(xₖ)dₖ = −gₖ，即 dₖ = −[∇²f(xₖ)]⁻¹gₖ'],
        ['Armijo 条件', 'f(xₖ + αdₖ) ≤ f(xₖ) + c₁αgₖᵀdₖ，c₁ = 10⁻⁴，不满足则 α ← α/2']
      ],
      conds: '要求 f 二阶连续可微（共轭梯度与最速下降只需一阶）。牛顿法还要求海森矩阵正定，否则牛顿方向可能不是下降方向；本平台在海森非正定时自动退化为负梯度方向。共轭梯度要求线搜索足够精确，否则共轭性被破坏；固定步长要求 α &lt; 2/L（L 为海森最大特征值上界），否则发散。',
      steps: [
        '选定测试函数与初始点 x₀，计算梯度 g₀ = ∇f(x₀) 与其范数 ‖g₀‖。',
        '按所选方法计算下降方向 dₖ：最速下降取 −gₖ，共轭梯度加上 βₖdₖ₋₁，BFGS 用 −Hₖgₖ，牛顿法解线性方程组。',
        '做线搜索确定 αₖ：精确线搜索对 φ(α) = f(xₖ + αdₖ) 做一维极小；Armijo 回溯从 α = 1 起反复减半；固定步长直接取给定值。',
        '更新 xₖ₊₁ = xₖ + αₖdₖ，重新计算梯度；用 g 的差商更新 BFGS 的逆海森近似 H。',
        '当 ‖gₖ‖ &lt; ε 时停止；若迭代次数超限、出现非有限值或步长退化，则分别报告"达到最大迭代""迭代发散""步长退化"。'
      ],
      pitfalls: [
        '以为最速下降每步都"最速"：它只是每步局部最优，相邻两步方向接近正交，在狭长谷底几乎原地打转。',
        '把共轭梯度直接用在非二次函数上而不重启：线搜索不精确时方向会失去共轭性，需要按负梯度重启。',
        '牛顿法不做正定性检查：在鞍点附近海森不定，−H⁻¹g 可能指向上坡方向，迭代反而使函数值增大。',
        '固定步长调得过大：对 f = ½xᵀAx，只要 α &gt; 2/λ_max 就必然发散，与初始点无关。'
      ],
      example: '在碗形函数 f = x₁² + 4x₂² 上从 (−2, 1.5) 出发，梯度是 (2x₁, 8x₂)，最速下降配精确线搜索需要十几步才把 ‖g‖ 压到 10⁻⁶；换共轭梯度后第 2 步就已到达最优点，因为二维二次函数只有两个共轭方向。把测试函数换条件数约 40 的倾斜椭球，最速下降的锯齿会更明显，步数不减反增；而 BFGS 只要 2 步、牛顿法 1 步。再把线搜索改成固定步长 0.1，这个病态问题的海森最大特征值是 20，α = 0.1 超过 2/20 的稳定界，迭代会在几步内冲出十万量级并报告发散。Rosenbrock 函数则展示了另一种困难：谷是弯的，负梯度方向与指向最优点的方向夹角很大，最速下降跑满迭代上限仍在半路，而共轭梯度、BFGS 与牛顿法都能到达 (1, 1)。最后换成多峰的 Himmelblau 函数，同样的算法会因为起点不同收敛到 4 个局部极小点中的不同一个，这正是无约束方法只保证局部最优的直接证据。',
      next: '先在默认的碗形函数上单步回放，数一数最速下降的锯齿有几段；再切到 Rosenbrock 对比四种方法的迭代次数；最后把线搜索换成固定步长 0.1，观察发散时迭代表中的数值如何爆炸。'
    },
    constr: {
      title: '约束优化 · 罚函数与 KKT', badge: '约束优化', lab: '#/lab/constr', fig: figConstr, figCap: '图 1　圆内是可行域，约束边界 g₁ = 0 把最优点从无约束极小点“推”到圆周上',
      def: '约束优化是在满足若干约束的前提下极小化目标函数。本页把约束统一写成 gᵢ(x, y) ≤ 0 的形式：满足全部约束的点构成可行域，最优点往往落在可行域的边界上。外点罚函数不直接处理约束，而是把违反约束的程度“罚”进目标函数：P(x, μ) = f(x) + μ·Σ max(0, gᵢ(x))²。μ 越大，可行域外的点被罚得越重；若存在可行最优解且每次都得到罚函数的全局极小点，则当 μ 趋于无穷时，这些点的任一聚点都是原问题的最优解。实际计算仍需检查可行性与收敛状态。',
      formulas: [
        ['问题形式', 'min f(x)，s.t. gᵢ(x) ≤ 0，i = 1, 2, …, m'],
        ['外点罚函数', 'P(x, μ) = f(x) + μ·Σᵢ [max(0, gᵢ(x))]²，μ ← c·μ（c &gt; 1）'],
        ['乘子估计', 'λᵢ ≈ 2μ·max(0, gᵢ(x))，μ → ∞ 时收敛到真实乘子'],
        ['KKT 条件', '∇f(x*) + Σλᵢ∇gᵢ(x*) = 0，λᵢ ≥ 0，λᵢgᵢ(x*) = 0']
      ],
      conds: '要求 f 与各 gᵢ 连续可微。外点法的迭代点允许落在可行域外，因此中间结果都不可行；μ 过大时罚函数极其陡峭，内层无约束求解会出现数值病态，实际计算中常用增广拉格朗日法替代。若约束互相矛盾（可行域为空），罚函数仍有极小点但违反量不会趋于 0，此时应检查约束本身。',
      steps: [
        '写出目标函数与约束，把约束统一整理成 gᵢ(x, y) ≤ 0 的形式。',
        '取初始点 x₀（可以违反约束）、初始罚因子 μ₀ 与放大系数 c &gt; 1。',
        '固定 μ，用无约束方法（本平台用 BFGS + Armijo 线搜索）极小化 P(x, μ)，得到 x(μ)。',
        '按 μ ← c·μ 放大罚因子，以上一步的 x(μ) 作为新的初始点，重复第 3 步。',
        '每次外层迭代后检查约束违反量 max gᵢ 与 KKT 残差 ‖∇f + Σλᵢ∇gᵢ‖，两者都足够小即停止。'
      ],
      pitfalls: [
        '把外点法的中间点当成可行解：它通常违反约束，只有 μ → ∞ 的极限才落在可行域上。',
        '认为 μ 越大越好：μ 每放大 10 倍，罚函数的海森条件数也随之恶化，内层求解会在数值上停滞。',
        '忘记乘子的非负性：λᵢ &gt; 0 才表示该约束“卡住”了最优点，λᵢ = 0 表示它没有起作用。',
        '把“约束违反量很小”当成收敛的充分条件：还要看 KKT 残差，否则可能停在一个与最优性无关的可行点上。'
      ],
      example: '取 f = (x−1)² + (y−1)²，约束是单位圆 x² + y² ≤ 1。无约束极小点 (1, 1) 在圆外，因此最优点只能落在圆周上。由对称性令 x = y，圆约束给出 x = √2/2 ≈ 0.7071，此时 f = 3 − 2√2 ≈ 0.1716。这个例子里 ∇f = (−0.5858, −0.5858)，∇g = (1.4142, 1.4142)，两者反向共线，乘子 λ = 0.4142 = √2 − 1。工作台里 μ = 1 时罚函数的极小点在 (0.7607, 0.7607)，违反量约 0.157；μ 放大到 10、100、… 时，迭代点一步步贴向圆周，乘子估计也从 0.31 收敛到 0.4142。把预设换成两条线性约束的交点，会看到两个乘子同时为正，这是“角点”的典型形态；线性约束预设则给出另一个极端——约束是直线，最优点就是原点在直线上的投影。外点法还有一个必须接受的事实：中途的迭代点都不满足约束，只有极限才可行。',
      next: '先在圆约束预设上单步走完外层迭代，注意迭代表里 μ、违反量与 KKT 残差三列的同步变化；再切到双不等式预设比较两个乘子；最后把放大系数改成 3 与 60，对比收敛步数与数值稳定性。'
    },
    lp: {
      title: '线性规划：单纯形法与两阶段法', badge: '线性规划', lab: '#/lab/lp', fig: figLP, figCap: '图 1　可行域是一个凸多边形，最优解落在顶点 (4, 2)',
      def: '线性规划研究目标函数与约束都是线性函数时的极值问题：max/min z = cᵀx，s.t. Ax ≤ / ≥ / = b，x ≥ 0。可行域是一个凸多面体，若存在有限最优值，在本实验的非负约束下可在某个顶点（基本可行解）上取得——这是单纯形法的理论基础。',
      formulas: [
        ['标准形', 'min cᵀx，s.t. Ax = b，x ≥ 0（≤ 加松弛变量 s，≥ 减剩余变量 e 后加人工变量 a）'],
        ['检验数', 'σⱼ = cⱼ − zⱼ = cⱼ − c_Bᵀ B⁻¹Aⱼ；最大化时 σⱼ ≤ 0 对所有 j 成立即最优'],
        ['比值测试', 'θ = min{ bᵢ / aᵢₖ : aᵢₖ &gt; 0 }，取到最小 θ 的行为出基行'],
        ['两阶段法', '第一阶段 min w = Σ 人工变量；w &gt; 0 ⇒ 无可行解，w = 0 ⇒ 得到原问题的一个基本可行解']
      ],
      conds: '所有变量默认非负；约束右端项为负时先两边同乘 −1 并翻转不等号。系数矩阵需行满秩，否则存在冗余约束（本平台会在第一阶段结束后自动删除冗余行）。退化（θ = 0）时可能出现基循环，平台通过检测基的重复来终止。',
      steps: [
        '把模型化为标准形：每个 ≤ 约束加一个松弛变量，每个 ≥ 约束减一个剩余变量并加一个人工变量，每个 = 约束加人工变量。',
        '若有第一个单纯形表（阶段一），以人工变量为基开始迭代，直到 w = 0 或确认无解。',
        '阶段二：用原目标系数计算检验数 σⱼ；最大化时选最大正 σ 对应的变量入基（最小化时选最小负 σ）。',
        '对入基列做比值测试，θ 最小的非负比值所在行为出基行，交叉处为主元。',
        '以主元做高斯消去（主元行除以主元，其余行减去倍数），得到新的单纯形表，回到第 3 步。'
      ],
      pitfalls: [
        '把"入基列无正元素"当成无解：那是无界（目标可无限改进），无可行解只在第一阶段 w &gt; 0 时出现。',
        '忘记 x ≥ 0 的默认假设：平台的单纯形表不显示非负约束，但所有变量都受它限制。',
        '符号写反：在"最大化"标签下误填了"最小化"的检验数规则。平台会按所选方向自动选入基变量，但读表时要看清方向。'
      ],
      example: '以标准示例为例，目标是让 2x₁+3x₂ 尽量大。第一条约束限制 x₁+2x₂ 不超过 8，后两条分别限制 x₁ 不超过 4、x₂ 不超过 3。从原点开始只提高第二个变量时，第一条约束允许它到 4，最后一条却只允许到 3。因此先抵达 (0,3)，此时目标值为 9。让第二个变量保持在 3，第一个变量可以再增加到 2，目标值变为 13。沿第一条约束对应的直线继续走，横坐标每增加一个单位，纵坐标就减少半个单位，目标值净增半个单位，直到 (4,2) 达到 14。试着把这三个点标在可行域图上，并从单纯形表中找出对应的基变量。最优点处第三条约束还剩 4 个单位的松弛量，说明放宽这一条约束不会立刻改善目标。切到三变量时平面图无法完整表示可行域，此时逐条代入解向量，检查等式是否满足、不等式的剩余量是否非负，并用各项的目标贡献之和核对最后一张表。',
      next: '先用标准示例逐步走 3 次迭代，对照右侧可行域图看红点如何从一个顶点跳到相邻顶点；再切到两阶段示例看第一阶段的 w 如何降到 0。'
    },
    svm: {
      title: '支持向量机与 SMO', badge: '约束优化', lab: '#/lab/svm', fig: figSVM, figCap: '图 1　决策边界、两条间隔边界与两类样本',
      def: '支持向量机在样本空间中寻找一个使两类间隔最大的超平面 wᵀx + b = 0。间隔最大等价于 ‖w‖ 最小，这是一个带线性约束的凸二次规划；通过拉格朗日对偶可转化为只关于乘子 α 的问题，SMO 算法每次只优化一对乘子，把大规模二次规划拆成解析可解的小问题。',
      formulas: [
        ['软间隔原问题', 'min ½‖w‖² + CΣξᵢ，s.t. yᵢ(wᵀxᵢ + b) ≥ 1 − ξᵢ，ξᵢ ≥ 0'],
        ['对偶问题', 'max Σαᵢ − ½ ΣΣ αᵢαⱼyᵢyⱼ K(xᵢ, xⱼ)，s.t. 0 ≤ αᵢ ≤ C，Σαᵢyᵢ = 0'],
        ['决策函数', 'f(x) = Σ αᵢyᵢ K(xᵢ, x) + b；αᵢ &gt; 0 的样本即支持向量'],
        ['KKT 条件', 'αᵢ = 0 ⇒ yᵢf(xᵢ) ≥ 1；0 &lt; αᵢ &lt; C ⇒ yᵢf(xᵢ) = 1；αᵢ = C ⇒ yᵢf(xᵢ) ≤ 1']
      ],
      conds: '硬间隔要求线性可分；软间隔用惩罚参数 C 允许少量样本落入间隔内或被错分：C 越大越不容忍错分，间隔越窄。核函数 K 把线性不可分的数据隐式映射到高维空间，常用的有线性核、多项式核 (γ⟨x,z⟩ + c)^d 与高斯核 exp(−γ‖x − z‖²)。',
      steps: [
        '初始化所有乘子 αᵢ = 0，b = 0。',
        '扫描样本，找到违反 KKT 条件（误差超过容差）的 αᵢ。',
        '选择第二个乘子 αⱼ 使 |Eᵢ − Eⱼ| 最大（E 为预测误差），构成一个两变量子问题。',
        '解析求出 αⱼnew 并裁剪到 [L, H]，由等式约束得到 αᵢnew，更新 b。',
        '重复 2～4，直到所有乘子满足 KKT 或达到最大更新次数。'
      ],
      pitfalls: [
        '以为支持向量越多越好：支持向量越多说明越多样本落在间隔内或边界上，常见于 C 太小或噪声太大。',
        '把"达到最大更新次数"当作收敛：平台会明确标注"未收敛"，此时应增大更新上限或调整 C。',
        '以为核技巧一定要显式计算映射：实验页的三维视图只是教学演示，真正计算时只用核函数 K。'
      ],
      example: '先看两个一维样本，正类位于 1，负类位于 −1，取线性决策函数 f(x)=x。这两个样本的函数间隔都是 1，恰好落在两条间隔边界上。如果再加入一个横坐标为 0.2 的正类样本，它仍然被分对，但函数间隔只有 0.2，需要至少 0.8 的松弛量。这说明训练准确率相同的两条边界，目标值可能差得很远。进入二维实验，固定随机种子，逐次改变惩罚参数，比较支持向量数、间隔宽度与训练准确率。若把最大更新次数降到很小，即使分类已经全部正确，仍应检查乘子是否满足最优性条件。再试同心圆数据，内圈点到原点的距离小，外圈点到原点的距离大。把半径的平方作为第三个坐标后，内外两圈在竖直方向分开。拖动画布从侧面观察分离平面，再从上方看投影。这个例子显式构造了一个特征；使用高斯核时，求解器只需要样本之间的核值，无须把所有高维坐标列出来。提交实验记录时应注明使用的核、容差与样本来源。',
      next: '先在线性可分数据上单步观察"每次只动两个乘子"，再把 C 改为 0.1 和 10 对比间隔宽度和支持向量数量；最后切到核技巧 3D 看升维如何把同心圆拉开。'
    },
    heur: {
      title: '启发式算法 · 模拟退火与遗传算法', badge: '启发式', lab: '#/lab/heur', fig: figHeur, figCap: '图 1　目标函数有多个局部极小：随机搜索靠“允许暂时上坡”跳出较浅的坑',
      def: '启发式算法不使用梯度，只利用函数值信息，在一个矩形搜索范围（盒约束）内反复采样。模拟退火是单点搜索：每步随机产生邻域候选解，若更好就接受，若更差则以概率 exp(−Δ/T) 接受，温度 T 逐层下降。遗传算法维护一个种群：按适应度做锦标赛选择，用交叉组合两个父代的信息，再按变异概率施加随机扰动，并保留精英。两者都只保证概率意义下接近全局最优，因此必须记录随机种子。',
      formulas: [
        ['Metropolis 准则', 'P(接受) = 1（Δ ≤ 0）；P(接受) = exp(−Δ/T)（Δ &gt; 0）'],
        ['降温策略', 'Tₖ = T₀·αᵏ（0 &lt; α &lt; 1），每个温度做 L 步马尔可夫链'],
        ['高斯邻域', 'x′ = x + σ·ξ，ξ ~ N(0, 1)，并裁剪到搜索范围内'],
        ['遗传算法', '锦标赛选择 → 算术交叉 x′ = a·p₁ + (1−a)·p₂ → 高斯变异 → 精英保留']
      ],
      conds: '两种算法都要求搜索范围是有界矩形，并且目标函数在范围内可以求值（不要求可导）。模拟退火对温度曲线敏感：降温过快会退化为局部搜索，过慢则把大量求值浪费在高温游走上。遗传算法对种群规模与变异概率敏感：规模太小容易早熟收敛，变异率太低难以跳出局部极小。结果依赖随机种子，固定种子才能复现。',
      steps: [
        '在给定矩形范围内随机（或指定）确定初始点或初始种群，并计算对应的目标值。',
        '模拟退火：在当前温度 T 下重复 L 次，产生高斯邻域候选点并裁剪到范围内，计算 Δ = f(候选) − f(当前)。',
        '若 Δ ≤ 0 直接接受，否则以概率 exp(−Δ/T) 接受；接受后更新历史最优点，然后令 T ← αT。',
        '遗传算法：按锦标赛从种群中选出两个父代，以概率 p_c 做算术交叉，子代每一维再以概率 p_m 施加高斯变异。',
        '子代填满新种群，同时把当代最优个体直接复制过去（精英保留），重复 G 代。',
        '输出历史最优解，并记录函数求值次数作为成本指标；固定随机种子以便复现。'
      ],
      pitfalls: [
        '以为启发式算法一定找到全局最优：它只保证概率意义下接近，结果随种子波动。',
        '模拟退火停得太早：终止温度过高时算法还在“高温游走”，最优值远未稳定。',
        '遗传算法只看一次运行就下结论：应比较多次运行的分布，而不是单次结果。',
        '忽略函数求值次数：同样精度下随机搜索比梯度法贵一到两个数量级。',
        '忘记盒约束：两种算法都需要有界的搜索范围，范围设得太小会把真正的最优点排除在外。'
      ],
      example: '以 Rastrigin 函数 f = 20 + x² + y² − 10(cos2πx + cos2πy) 为例，它在原点取全局最小值 0，但周围排满了函数值约为 1 的局部极小点，梯度法从任何非原点出发都会掉进其中一个。模拟退火在 T = 5 时，函数值变差 5 的解仍有 exp(−1) ≈ 0.368 的概率被接受，因此能跨过这些“矮墙”；温度降到 0.01 时接受概率变成 exp(−500) ≈ 0，算法退化为局部搜索，只用来在最优点附近精修。遗传算法则用 40 个个体并行覆盖整个范围，交叉把两个较好个体的坐标组合起来，变异提供新方向，精英保留保证最优值单调不增。工作台的对比表会给出两者的最优值与函数求值次数：遗传算法在单次运行中往往更精确，但每一代都要对全部个体求值，成本也更高。把随机种子从 7 改成 8，再观察 Himmelblau 预设会收敛到四个局部极小点中的哪一个，这就是随机性的直接体现。',
      next: '先在 Rastrigin 预设上单步走完模拟退火，注意接受率随温度下降而变小；再切到遗传算法观察种群如何聚拢、多样性如何下降；最后固定种子重复运行，比较两种算法的求值次数。'
    },
    nn: {
      title: '神经网络与优化器', badge: '深度学习', lab: '#/lab/nn', fig: figNN, figCap: '图 1　全连接网络：每个箭头是一个权重，反向传播沿箭头反方向逐层求梯度',
      def: '训练神经网络就是最小化损失函数 L(θ)，θ 是所有权重与偏置。梯度由反向传播（链式法则）计算，更新规则由优化器决定。实验页用一个 1-16-16-1 的小网络拟合曲线，四种优化器从同一组初始权重出发，比较它们的损失曲线。',
      formulas: [
        ['前向传播', 'z⁽ˡ⁾ = W⁽ˡ⁾a⁽ˡ⁻¹⁾ + b⁽ˡ⁾，a⁽ˡ⁾ = σ(z⁽ˡ⁾)'],
        ['反向传播', 'δ⁽ᴸ⁾ = ∂L/∂ŷ ⊙ σ′(z⁽ᴸ⁾)，δ⁽ˡ⁾ = (W⁽ˡ⁺¹⁾)ᵀδ⁽ˡ⁺¹⁾ ⊙ σ′(z⁽ˡ⁾)，∂L/∂W⁽ˡ⁾ = δ⁽ˡ⁾(a⁽ˡ⁻¹⁾)ᵀ'],
        ['Momentum / RMSprop', 'v ← βv − ηg，θ ← θ + v；s ← βs + (1 − β)g²，θ ← θ − ηg/(√s + ε)'],
        ['Adam', 'm ← β₁m + (1 − β₁)g，v ← β₂v + (1 − β₂)g²，θ ← θ − η · m̂/(√v̂ + ε)']
      ],
      conds: '网络结构、激活函数、学习率与调度都会影响结果。学习率过大导致损失震荡甚至爆炸，过小则收敛缓慢；余弦退火等调度策略让学习率先大后小。平台对梯度做了裁剪（范数上限 5），并对全批量梯度取平均。',
      steps: [
        '初始化权重（固定种子，保证四种优化器从同一起点出发）。',
        '对全部样本做一次前向传播，计算预测值与均方误差损失。',
        '从输出层开始逐层计算误差项 δ，再由 δ 与上一层激活值相乘得到权重梯度。',
        '把梯度交给优化器：SGD 直接减 ηg，Momentum 累积动量，RMSprop 按梯度平方的滑动平均缩放，Adam 两者并用并做偏差修正。',
        '记录本 epoch 的损失与学习率，按调度更新 η，进入下一轮。'
      ],
      pitfalls: [
        '只看最终损失判断优化器优劣：Adam 在部分算例中前期下降较快，但要注意过拟合，应结合验证集判断。',
        '把学习率调度当常数：余弦退火末期学习率接近 0，曲线变平是调度造成的，不是"不再学习"。',
        '忘记批量平均：批梯度要除以样本数，否则损失尺度与学习率不匹配。'
      ],
      example: '把训练过程拆开来看。假设只有一个输入和一个线性输出，初始权重取 0，偏置固定为 0，训练样本为 (1,2) 和 (2,4)。此时预测都是零，两个平方误差分别是 4 和 16，均值为 10。把每个样本的误差对权重求导，再取平均，得到梯度 −10。沿负梯度方向移动会把权重调大。若采用工作台的范数裁剪，梯度会先变为 −5，学习率取 0.1 时，第一次更新得到权重 0.5。重新计算两条样本的预测，分别为 0.5 和 1，新的均方误差为 5.625。这个小例子说明，某一轮记录的损失应该和同一轮的权重相对应。工作台的第零帧保存初始网络，可以先拖到起点，再逐步向后查看。曲线看上去几乎不变时，观察对数坐标上的损失是否还在减小。比较四种优化器时保持层数、激活函数、训练轮数和样本相同，每次只改一个因素。最后打开固定种子噪声，比较曲线在样本之间的弯曲程度。训练损失只衡量已见样本上的误差，要判断对新样本的预测能力还需另设验证数据。',
      next: '先用默认参数训练，观察四条损失曲线；再把学习率改为 0.1 与 0.005 各训练一次，比较哪种优化器对学习率更敏感。'
    }
  };

  function render(el, params) {
    var key = params && params.lab;
    var pg = PAGES[key];
    if (!pg) {
      el.innerHTML = '<div class="container page"><div class="empty"><h3>暂无原理页</h3><p>该实验还没有原理页。</p><a class="btn btn-primary btn-sm" href="#/courses">返回课程中心</a></div></div>';
      return;
    }
    var text = (pg.def + pg.conds + pg.next + pg.example + pg.pitfalls.join('') + pg.steps.join('')).replace(/&[lg]t;/g, ' ').replace(/\s/g, '');
    var nav = Object.keys(PAGES).map(function (k) {
      return '<a class="course-lab-chip' + (k === key ? ' intro' : '') + '" href="#/lab/' + k + '/intro">' + PAGES[k].title + '</a>';
    }).join('');
    el.innerHTML = '<div class="container page intro-page" style="max-width:960px">' +
      '<div class="crumbs"><a href="#/home">首页</a> / <a href="#/courses">课程中心</a> / 原理</div>' +
      '<div class="lab-head"><div><h1>' + pg.title + ' <span class="badge teal">原理页</span></h1>' +
      '<p class="lab-desc">定义、公式、适用条件、计算步骤与常见误区。读完再进工作台，实验里每一步在做什么会清楚得多。</p></div>' +
      '<div class="lab-actions"><a class="btn btn-primary btn-sm" href="' + pg.lab + '">进入实验<svg><use href="#i-arrow"/></svg></a></div></div>' +

      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>示意图</div><span class="panel-sub">' + pg.badge + '</span></div>' +
      pg.fig() + '<div class="tiny muted" style="margin-top:6px">' + pg.figCap + '</div></div>' +

      '<div class="split-2 even mt-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>1. 定义与公式</div></div>' +
      '<p class="small" style="line-height:1.85">' + pg.def + '</p>' +
      pg.formulas.map(function (f) { return '<div class="tiny muted" style="margin-top:10px">' + f[0] + '</div><div class="formula">' + f[1] + '</div>'; }).join('') +
      '</div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>2. 适用条件与 3. 计算步骤</div></div>' +
      '<p class="small" style="line-height:1.85">' + pg.conds + '</p>' +
      '<ol class="small" style="line-height:1.8;padding-left:20px;margin-top:8px">' + pg.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>' +
      '</div></div>' +

      '<div class="panel mt-2"><div class="panel-head"><div class="panel-title"><span class="mark"></span>4. 常见误区</div></div>' +
      '<ul class="small" style="line-height:1.8;padding-left:20px;margin:0">' + pg.pitfalls.map(function (p) { return '<li style="margin:6px 0">' + p + '</li>'; }).join('') + '</ul></div>' +

      '<div class="panel mt-2"><h3>5. 算例与观察</h3>' +
      pg.example.split(/(?<=。)(?=试着|若取|改用|切到|再试|最后|工作台|把初始|沿第一|进入二维|这个小例子|比较四种)/).map(function (line) {
        return '<p class="mt-1" style="line-height:1.85">' + line + '</p>';
      }).join('') + '</div>' +
      '<div class="note-inline mt-2"><b>建议的实验顺序：</b>' + pg.next + '</div>' +

      '<div class="mt-2"><div class="tiny muted" style="margin-bottom:8px">其他原理页</div><div class="course-labs">' + nav + '</div></div>' +
      '<div class="tiny muted mt-2">正文约 ' + text.length + ' 字</div>' +
      '</div>';
    if (root.OptLab.assistant) root.OptLab.assistant.setContext(null, '', null);
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.intro = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
