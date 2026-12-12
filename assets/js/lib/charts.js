/* ============================================================
 * OptLab 教学版 —— 图表组件（基于 D3 v7）
 * 统一坐标轴、网格、图例与配色，所有图表使用 viewBox 自适应
 *
 * ============================================================ */
(function (root) {
  'use strict';

  var C = {
    ink: '#1c1b19',
    muted: '#6f6a61',
    grid: '#e8e4dc',
    axis: '#c9c3b8',
    curve: '#0f6b63',
    curveSoft: 'rgba(15,107,99,0.10)',
    accent: '#c2410c',
    accentSoft: 'rgba(194,65,12,0.12)',
    gold: '#b7791f',
    violet: '#6d28d9',
    blue: '#1d4ed8',
    rose: '#be123c'
  };

  function svgIn(container, w, h, label) {
    var el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return null;
    el.innerHTML = '';
    var svg = d3.select(el).append('svg')
      .attr('viewBox', '0 0 ' + w + ' ' + h)
      .attr('preserveAspectRatio', 'xMidYMid meet')
      .attr('class', 'chart-svg')
      .attr('role', 'img');
    if (label) svg.attr('aria-label', label);
    return svg;
  }

  function fmtNum(d, log) {
    if (log) return d3.format('.0e')(d).replace('e+', 'e');
    return d3.format('~g')(d);
  }

  /**
   * 折线图
   * @param {Element|string} container
   * @param {Object} o {series:[{name,color,points:[[x,y]],dash,width,dots,area}], xLabel,yLabel,height,width,logY,legend,emptyText}
   */
  function line(container, o) {
    o = o || {};
    var w = o.width || 560;
    var h = o.height || 240;
    var m = Object.assign({ top: 18, right: 20, bottom: 40, left: 58 }, o.margin || {});
    var el = typeof container === 'string' ? document.querySelector(container) : container;
    var label = [o.yLabel, o.xLabel].filter(Boolean).join(' – ');
    var svg = svgIn(container, w, h, (o.ariaLabel || '折线图') + (label ? '（' + label + '）' : ''));
    if (!svg) return;

    var series = (o.series || []).filter(function (s) { return s && s.points && s.points.length; });
    var showLegend = o.legend !== false && series.length > 1;
    if (showLegend) m.top += 16;
    if (!series.length) {
      svg.append('text').attr('x', w / 2).attr('y', h / 2)
        .attr('text-anchor', 'middle').attr('fill', C.muted).attr('font-size', 13)
        .text(o.emptyText || '暂无数据');
      return;
    }

    var all = [];
    series.forEach(function (s) {
      s.points.forEach(function (p) {
        var x = Array.isArray(p) ? p[0] : p.x;
        var y = Array.isArray(p) ? p[1] : p.y;
        if (isFinite(x) && isFinite(y)) all.push([x, y]);
      });
    });
    if (!all.length) return;

    var xExtent = d3.extent(all, function (d) { return d[0]; });
    if (xExtent[0] === xExtent[1]) { xExtent[0] -= 1; xExtent[1] += 1; }

    var yVals = all.map(function (d) { return d[1]; });
    var yMax = d3.max(yVals), yMin = d3.min(yVals);

    var x = d3.scaleLinear().domain(xExtent).nice().range([m.left, w - m.right]);
    var y;
    var logY = !!o.logY && yMin > 0;
    if (logY) {
      y = d3.scaleLog().domain([Math.max(yMin * 0.7, 1e-14), yMax * 1.4]).range([h - m.bottom, m.top]);
    } else {
      var pad = (yMax - yMin) * 0.12 || Math.abs(yMax) * 0.1 || 1;
      y = d3.scaleLinear().domain([yMin - pad, yMax + pad]).nice().range([h - m.bottom, m.top]);
    }

    var g = svg.append('g');

    // 对数轴刻度：只取 10 的幂；跨越不足三个数量级时补 2×/5×
    var yTicks = y.ticks(logY ? 8 : 5);
    if (logY) {
      var lo = Math.floor(Math.log10(Math.max(yMin * 0.7, 1e-14))), hi = Math.ceil(Math.log10(yMax * 1.4));
      yTicks = [];
      for (var e = lo; e <= hi; e++) {
        yTicks.push(Math.pow(10, e));
        if (hi - lo <= 3) { yTicks.push(2 * Math.pow(10, e)); yTicks.push(5 * Math.pow(10, e)); }
      }
      yTicks = yTicks.filter(function (t) { return t >= yMin * 0.7 && t <= yMax * 1.4 && isFinite(y(t)); });
    }

    // 网格
    g.append('g').attr('class', 'grid')
      .selectAll('line').data(yTicks).join('line')
      .attr('x1', m.left).attr('x2', w - m.right)
      .attr('y1', function (d) { return y(d); })
      .attr('y2', function (d) { return y(d); })
      .attr('stroke', C.grid).attr('stroke-width', 1);

    var xTicks = x.ticks(Math.min(7, Math.max(3, Math.floor(w / 90))));
    g.append('g').selectAll('line').data(xTicks).join('line')
      .attr('y1', m.top).attr('y2', h - m.bottom)
      .attr('x1', function (d) { return x(d); })
      .attr('x2', function (d) { return x(d); })
      .attr('stroke', C.grid).attr('stroke-width', 1);

    // 坐标轴
    var axisColor = C.axis;
    g.append('line').attr('x1', m.left).attr('x2', w - m.right)
      .attr('y1', h - m.bottom).attr('y2', h - m.bottom).attr('stroke', axisColor);
    g.append('line').attr('x1', m.left).attr('x2', m.left)
      .attr('y1', m.top).attr('y2', h - m.bottom).attr('stroke', axisColor);

    g.append('g').selectAll('text').data(yTicks).join('text')
      .attr('x', m.left - 8).attr('y', function (d) { return y(d); })
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle')
      .attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return fmtNum(d, logY); });

    g.append('g').selectAll('text').data(xTicks).join('text')
      .attr('x', function (d) { return x(d); }).attr('y', h - m.bottom + 16)
      .attr('text-anchor', 'middle').attr('font-size', 10.5).attr('fill', C.muted)
      .text(function (d) { return fmtNum(d, false); });

    if (o.xLabel) {
      g.append('text').attr('x', (m.left + w - m.right) / 2).attr('y', h - 6)
        .attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', C.muted)
        .text(o.xLabel);
    }
    if (o.yLabel) {
      g.append('text').attr('transform', 'rotate(-90)')
        .attr('x', -(m.top + h - m.bottom) / 2).attr('y', 14)
        .attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', C.muted)
        .text(o.yLabel);
    }

    // 折线
    var lineGen = d3.line()
      .defined(function (d) { return isFinite(d[1]) && d[1] > (logY ? 0 : -Infinity); })
      .x(function (d) { return x(d[0]); })
      .y(function (d) { return y(d[1]); })
      .curve(d3.curveMonotoneX);

    var drawn = [];
    series.forEach(function (s, i) {
      var pts = s.points.map(function (p) {
        return Array.isArray(p) ? [p[0], p[1]] : [p.x, p.y];
      }).filter(function (p) { return isFinite(p[0]) && isFinite(p[1]) && (!logY || p[1] > 0); });
      if (!pts.length) return;
      var color = s.color || [C.curve, C.accent, C.violet, C.blue][i % 4];
      if (s.area) {
        var area = d3.area()
          .x(function (d) { return x(d[0]); })
          .y0(h - m.bottom)
          .y1(function (d) { return y(d[1]); })
          .curve(d3.curveMonotoneX);
        svg.append('path').datum(pts).attr('d', area)
          .attr('fill', color).attr('opacity', 0.08);
      }
      svg.append('path').datum(pts).attr('d', lineGen)
        .attr('fill', 'none').attr('stroke', color)
        .attr('stroke-width', s.width || 2)
        .attr('stroke-dasharray', s.dash || null)
        .attr('stroke-linejoin', 'round');
      if (s.dots && pts.length <= 60) {
        svg.append('g').selectAll('circle').data(pts).join('circle')
          .attr('cx', function (d) { return x(d[0]); })
          .attr('cy', function (d) { return y(d[1]); })
          .attr('r', 2.6).attr('fill', '#fff').attr('stroke', color).attr('stroke-width', 1.4);
      }
      drawn.push({ name: s.name || ('序列' + (i + 1)), color: color, pts: pts });
    });

    if (showLegend) {
      var lg = svg.append('g').attr('transform', 'translate(' + (m.left + 2) + ',' + 8 + ')');
      var off = 0;
      series.forEach(function (s, i) {
        var color = s.color || [C.curve, C.accent, C.violet, C.blue][i % 4];
        var row = lg.append('g').attr('transform', 'translate(' + off + ',0)');
        off += 24 + (s.name || '').length * 11.5;
        row.append('line').attr('x1', 0).attr('x2', 14).attr('y1', 6).attr('y2', 6)
          .attr('stroke', color).attr('stroke-width', 2.4);
        row.append('text').attr('x', 19).attr('y', 9.5).attr('font-size', 10.5).attr('fill', C.muted)
          .text(s.name || ('序列' + (i + 1)));
      });
    }

    /* ---------- 悬停提示：显示最近点的数值 ---------- */
    var fmtY = function (v) { return Math.abs(v) >= 1e-3 && Math.abs(v) < 1e5 ? d3.format('.4g')(v) : d3.format('.2e')(v); };
    var tip = d3.select(el).append('div').attr('class', 'chart-tip').style('display', 'none');
    var cursor = svg.append('line')
      .attr('y1', m.top).attr('y2', h - m.bottom)
      .attr('stroke', 'rgba(28,27,25,0.25)').attr('stroke-dasharray', '3 3').style('display', 'none');
    var dots = svg.append('g').style('display', null);
    function onMove(ev) {
      var pt = d3.pointer(ev, svg.node());
      var sx = x.invert(pt[0]);
      var best = null;
      drawn.forEach(function (s) {
        s.pts.forEach(function (p) {
          var d0 = Math.abs(p[0] - sx);
          if (!best || d0 < best.d0) best = { d0: d0, p: p, s: s };
        });
      });
      if (!best || best.d0 > (x.domain()[1] - x.domain()[0]) * 0.5) { tip.style('display', 'none'); cursor.style('display', 'none'); dots.selectAll('circle').remove(); return; }
      var px = x(best.p[0]), py = y(best.p[1]);
      cursor.attr('x1', px).attr('x2', px).style('display', null);
      dots.selectAll('circle').data(drawn).join('circle')
        .attr('cx', function (s) { return x(nearestX(s, best.p[0])[0]); })
        .attr('cy', function (s) { return y(nearestX(s, best.p[0])[1]); })
        .attr('r', 4).attr('fill', function (s) { return s.color; }).attr('stroke', '#fff').attr('stroke-width', 1.5);
      var lines = drawn.map(function (s) {
        var q = nearestX(s, best.p[0]);
        return '<span><i style="background:' + s.color + '"></i>' + s.name + '：' + fmtY(q[1]) + '</span>';
      }).join('');
      tip.html('<b>' + d3.format('~g')(best.p[0]) + '</b>' + lines).style('display', 'block');
      var bw = el.clientWidth, tw = tip.node().offsetWidth;
      var left = px / w * bw + 12;
      if (left + tw > bw - 4) left = px / w * bw - tw - 12;
      tip.style('left', Math.max(0, left) + 'px').style('top', Math.max(0, py / h * el.clientHeight - 28) + 'px');
    }
    function nearestX(s, xv) {
      var b = s.pts[0];
      s.pts.forEach(function (p) { if (Math.abs(p[0] - xv) < Math.abs(b[0] - xv)) b = p; });
      return b;
    }
    function onLeave() { tip.style('display', 'none'); cursor.style('display', 'none'); dots.selectAll('circle').remove(); }
    svg.on('mousemove', onMove).on('mouseleave', onLeave).on('touchstart', onMove).on('touchmove', onMove).on('touchend', onLeave);
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.chart = { line: line, colors: C, svgIn: svgIn, fmtNum: fmtNum };
})(typeof window !== 'undefined' ? window : globalThis);
