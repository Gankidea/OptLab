/* ============================================================
 * OptLab 教学版 —— 通用工具
 * ============================================================ */
(function (root) {
  'use strict';

  function fmt(n, d) {
    if (n === null || n === undefined || (typeof n === 'number' && !isFinite(n))) return '—';
    if (typeof n !== 'number') return String(n);
    d = d === undefined ? 4 : d;
    if (Math.abs(n) < 1e-12) n = 0;
    var s = n.toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }

  function fmtSci(n) {
    if (!isFinite(n)) return '—';
    if (n === 0) return '0';
    if (Math.abs(n) >= 1e-3 && Math.abs(n) < 1e5) return fmt(n, 4);
    var e = Math.floor(Math.log10(Math.abs(n)));
    var m = n / Math.pow(10, e);
    return m.toFixed(2) + '×10' + sup(e);
  }

  function sup(n) {
    var map = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    return String(n).split('').map(function (c) { return map[c] || c; }).join('');
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function timeAgo(iso) {
    var t = new Date(iso).getTime();
    var d = Date.now() - t;
    if (d < 60000) return '刚刚';
    if (d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if (d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if (d < 86400000 * 7) return Math.floor(d / 86400000) + ' 天前';
    return new Date(iso).toLocaleDateString('zh-CN');
  }

  function fullTime(iso) {
    var d = new Date(iso);
    var p = function (x) { return String(x).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  /**
   * 解析 CSV 文本：支持双引号包裹、引号内逗号与 "" 转义；返回二维字符串数组，空行跳过
   */
  function parseCSV(text) {
    var rows = [], row = [], field = '', inQ = false;
    var str = String(text || '').replace(/^\ufeff/, '');
    for (var i = 0; i < str.length; i++) {
      var c = str[i];
      if (inQ) {
        if (c === '"') {
          if (str[i + 1] === '"') { field += '"'; i++; } else inQ = false;
        } else field += c;
      } else if (c === '"') inQ = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c === '\r') { /* skip */ }
      else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim() !== ''; }); })
      .map(function (r) { return r.map(function (x) { return x.trim(); }); });
  }

  /** 读取用户选择的文本文件 */
  function readFileText(file, cb) {
    var reader = new FileReader();
    reader.onload = function () { cb(null, String(reader.result || '')); };
    reader.onerror = function () { cb(new Error('文件读取失败')); };
    reader.readAsText(file);
  }

  function debounce(fn, ms) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }


  root.OptLab = root.OptLab || {};
  root.OptLab.util = {
    fmt: fmt, fmtSci: fmtSci, sup: sup, esc: esc,
    timeAgo: timeAgo, fullTime: fullTime, download: download,
    debounce: debounce, parseCSV: parseCSV, readFileText: readFileText
  };
})(typeof window !== 'undefined' ? window : globalThis);
