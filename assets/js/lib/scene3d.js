/* ============================================================
 * OptLab 教学版 —— 轻量三维渲染器（Canvas 2D 手写投影）
 * 用于 SVM 核技巧实验：展示二维数据升维到三维后的线性可分性
 * 不依赖 Three.js，保证 file:// 直接打开即可运行
 *
 * ============================================================ */
(function (root) {
  'use strict';

  function create(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var state = {
      yaw: -0.62,
      pitch: 0.30,
      zoom: 1,
      auto: true,
      points: [],
      plane: null,
      box: null,
      hover: null,
      drag: null,
      paused: false
    };
    var reduceMotion = false;
    try { reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
    if (reduceMotion) state.auto = false;
    var raf = null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      W = Math.max(280, rect.width);
      H = Math.max(240, opts.height || rect.height || 360);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function rot(p) {
      var x = p[0], y = p[1], z = p[2];
      var cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
      var x1 = x * cy + z * sy;
      var z1 = -x * sy + z * cy;
      var cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
      var y2 = y * cp - z1 * sp;
      var z2 = y * sp + z1 * cp;
      return [x1, y2, z2];
    }

    function project(p) {
      var scale = Math.min(W, H) * 0.36 * state.zoom;
      var persp = 3.9 / (3.9 + p[2] * 0.9);
      return [W / 2 + p[0] * scale * persp, H / 2 - p[1] * scale * persp, p[2]];
    }

    function boxOf() {
      if (state.box) return state.box;
      var maxAbs = 1;
      state.points.forEach(function (pt) {
        pt.p.forEach(function (v) { maxAbs = Math.max(maxAbs, Math.abs(v)); });
      });
      if (state.plane) {
        // 平面到原点的距离也要纳入
        var w = state.plane.w;
        var nw = Math.hypot(w[0], w[1], w[2]);
        if (nw > 1e-9) maxAbs = Math.max(maxAbs, Math.abs(state.plane.b) / nw * 1.2);
      }
      return { min: -maxAbs * 1.15, max: maxAbs * 1.15, scale: maxAbs };
    }

    function clipPolyBox(poly, box) {
      var planes = [
        function (p) { return p[0] - box.max; },
        function (p) { return box.min - p[0]; },
        function (p) { return p[1] - box.max; },
        function (p) { return box.min - p[1]; },
        function (p) { return p[2] - box.max; },
        function (p) { return box.min - p[2]; }
      ];
      var out = poly;
      for (var k = 0; k < planes.length && out.length; k++) {
        var f = planes[k];
        var next = [];
        for (var i = 0; i < out.length; i++) {
          var cur = out[i], nx = out[(i + 1) % out.length];
          var fc = f(cur), fn = f(nx);
          var inCur = fc <= 0, inNxt = fn <= 0;
          if (inCur) next.push(cur);
          if (inCur !== inNxt) {
            var t = fc / (fc - fn);
            next.push([cur[0] + t * (nx[0] - cur[0]), cur[1] + t * (nx[1] - cur[1]), cur[2] + t * (nx[2] - cur[2])]);
          }
        }
        out = next;
      }
      return out;
    }

    function planeQuad(box) {
      var pl = state.plane;
      if (!pl) return null;
      var w = pl.w, nw = Math.hypot(w[0], w[1], w[2]);
      if (nw < 1e-9) return null;
      var u = [w[0] / nw, w[1] / nw, w[2] / nw];
      // 构造与法向垂直的两个正交基
      var a = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      var e1 = [
        a[1] * u[2] - a[2] * u[1],
        a[2] * u[0] - a[0] * u[2],
        a[0] * u[1] - a[1] * u[0]
      ];
      var n1 = Math.hypot(e1[0], e1[1], e1[2]);
      e1 = [e1[0] / n1, e1[1] / n1, e1[2] / n1];
      var e2 = [
        u[1] * e1[2] - u[2] * e1[1],
        u[2] * e1[0] - u[0] * e1[2],
        u[0] * e1[1] - u[1] * e1[0]
      ];
      var p0 = [-pl.b * u[0] / nw, -pl.b * u[1] / nw, -pl.b * u[2] / nw];
      var R = (box.max - box.min) * 0.46;
      var quad = [
        [p0[0] - e1[0] * R - e2[0] * R, p0[1] - e1[1] * R - e2[1] * R, p0[2] - e1[2] * R - e2[2] * R],
        [p0[0] + e1[0] * R - e2[0] * R, p0[1] + e1[1] * R - e2[1] * R, p0[2] + e1[2] * R - e2[2] * R],
        [p0[0] + e1[0] * R + e2[0] * R, p0[1] + e1[1] * R + e2[1] * R, p0[2] + e1[2] * R + e2[2] * R],
        [p0[0] - e1[0] * R + e2[0] * R, p0[1] - e1[1] * R + e2[1] * R, p0[2] - e1[2] * R + e2[2] * R]
      ];
      return clipPolyBox(quad, box);
    }

    var axisLabels = [];
    function drawAxes(box) {
      axisLabels = [];
      var axes = [
        { p: [[box.min, 0, 0], [box.max, 0, 0]], c: 'rgba(28,27,25,0.55)', label: 'x₁' },
        { p: [[0, box.min, 0], [0, box.max, 0]], c: 'rgba(28,27,25,0.55)', label: 'x₂' },
        { p: [[0, 0, box.min], [0, 0, box.max]], c: 'rgba(194,65,12,0.7)', label: 'x₁²+x₂²' }
      ];
      axes.forEach(function (ax) {
        var a = project(rot(ax.p[0])), b = project(rot(ax.p[1]));
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        ctx.strokeStyle = ax.c; ctx.lineWidth = 1.2; ctx.stroke();
        axisLabels.push({ x: b[0], y: b[1], c: ax.c, text: ax.label });
      });

      // 立方体线框，提供空间参照
      var c = [
        [box.min, box.min, box.min], [box.max, box.min, box.min], [box.max, box.max, box.min], [box.min, box.max, box.min],
        [box.min, box.min, box.max], [box.max, box.min, box.max], [box.max, box.max, box.max], [box.min, box.max, box.max]
      ];
      var edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
      ctx.strokeStyle = 'rgba(28,27,25,0.10)';
      ctx.lineWidth = 1;
      edges.forEach(function (e) {
        var a = project(rot(c[e[0]])), b = project(rot(c[e[1]]));
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      });

      // 底面网格
      ctx.strokeStyle = 'rgba(28,27,25,0.07)';
      ctx.lineWidth = 1;
      var step = (box.max - box.min) / 6;
      for (var i = -3; i <= 3; i++) {
        var p1 = project(rot([i * step, box.min, box.min]));
        var p2 = project(rot([i * step, box.min, box.max]));
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
        var p3 = project(rot([box.min, box.min, i * step]));
        var p4 = project(rot([box.max, box.min, i * step]));
        ctx.beginPath(); ctx.moveTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]); ctx.stroke();
      }
    }

    function drawPlane(box) {
      var quad = planeQuad(box);
      if (!quad || quad.length < 3) return;
      var pts = quad.map(function (p) { return project(rot(p)); });
      ctx.beginPath();
      pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
      ctx.closePath();
      ctx.fillStyle = 'rgba(15,107,99,0.075)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,107,99,0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    function drawPoints(box) {
      var order = state.points.map(function (pt) {
        return { pt: pt, z: rot(pt.p)[2] };
      }).sort(function (a, b) { return a.z - b.z; });

      order.forEach(function (item) {
        var pt = item.pt;
        var pos = project(rot(pt.p));
        var floor = project(rot([pt.p[0], box.min, pt.p[2]]));
        // 到底面的投影虚线
        ctx.beginPath();
        ctx.moveTo(pos[0], pos[1]); ctx.lineTo(floor[0], floor[1]);
        ctx.strokeStyle = pt.label > 0 ? 'rgba(194,65,12,0.22)' : 'rgba(29,78,216,0.22)';
        ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.stroke(); ctx.setLineDash([]);

        var r = 4.8 * (3.9 / (3.9 + item.z * 0.9));
        ctx.beginPath();
        ctx.arc(pos[0], pos[1], Math.max(2.4, r), 0, Math.PI * 2);
        ctx.fillStyle = pt.label > 0 ? '#e2580f' : '#2b5fd9';
        ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
      });
    }

    function render() {
      if (!W) resize();
      ctx.clearRect(0, 0, W, H);
      var box = boxOf();
      drawAxes(box);
      drawPlane(box);
      drawPoints(box);

      // 轴标签最后画：先垫一层背景色再写字，保证在平面与点之上可读
      ctx.font = '600 11px ui-sans-serif, system-ui';
      axisLabels.forEach(function (l) {
        var tw = ctx.measureText(l.text).width;
        ctx.fillStyle = 'rgba(251,250,247,0.82)';
        ctx.fillRect(l.x + 3, l.y - 15, tw + 6, 14);
        ctx.fillStyle = l.c;
        ctx.fillText(l.text, l.x + 6, l.y - 4);
      });

      // 提示文字
      ctx.fillStyle = 'rgba(111,106,97,0.85)';
      ctx.font = '11px ui-sans-serif, system-ui';
      ctx.fillText('拖动旋转 · 滚轮缩放', 12, H - 12);
    }

    function loop() {
      if (state.paused) { raf = null; return; }
      if (state.auto) {
        state.yaw += 0.0035;
        render();
      }
      raf = requestAnimationFrame(loop);
    }
    function start() {
      if (raf === null && !state.paused) raf = requestAnimationFrame(loop);
    }

    function onDown(e) {
      state.drag = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch };
      state.auto = false;
      canvas.style.cursor = 'grabbing';
      if (opts.onUserRotate) opts.onUserRotate();
    }
    function onMove(e) {
      if (!state.drag) return;
      state.yaw = state.drag.yaw + (e.clientX - state.drag.x) * 0.008;
      state.pitch = Math.max(-1.2, Math.min(1.2, state.drag.pitch + (e.clientY - state.drag.y) * 0.006));
      render();
    }
    function onUp() {
      state.drag = null;
      canvas.style.cursor = 'grab';
    }
    function onWheel(e) {
      e.preventDefault();
      state.zoom = Math.max(0.6, Math.min(1.9, state.zoom * (e.deltaY > 0 ? 0.94 : 1.06)));
      render();
    }

    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      onDown(e);
    });
    canvas.addEventListener('pointermove', function (e) { if (state.drag) { onMove(e); } });
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // 容器尺寸变化（窗口缩放、标签切换）时重算画布
    var resizeTimer = null;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && Math.round(rect.width) !== W) { resize(); render(); }
      }, 80);
    }
    window.addEventListener('resize', onResize);

    resize();
    render();
    start();

    return {
      setData: function (d) {
        state.points = (d.points || []).map(function (p) {
          return { p: p.p, label: p.label };
        });
        state.plane = d.plane || null;
        state.box = d.box || null;
        render();
      },
      setAuto: function (v) { state.auto = !!v; if (v) start(); },
      /** 隐藏场景时暂停渲染循环，重新显示时 resume */
      pause: function () { state.paused = true; if (raf !== null) { cancelAnimationFrame(raf); raf = null; } },
      resume: function () { state.paused = false; start(); },
      render: render,
      resize: function () { resize(); render(); },
      destroy: function () {
        state.paused = true;
        if (raf !== null) cancelAnimationFrame(raf);
        raf = null;
        clearTimeout(resizeTimer);
        window.removeEventListener('resize', onResize);
        canvas.removeEventListener('wheel', onWheel);
        // pointer 监听挂在 canvas 上，随 DOM 移除一并失效
      }
    };
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.scene3d = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);
