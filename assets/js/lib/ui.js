/* ============================================================
 * OptLab 教学版 —— 通用界面组件（提示条 / 弹窗 / 高亮 / 登录引导）
 *
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;

  function toast(msg, type) {
    var rootEl = document.getElementById('toastRoot');
    if (!rootEl) return;
    var icon = type === 'err' ? 'i-close' : type === 'ok' ? 'i-check' : 'i-info';
    var d = document.createElement('div');
    d.className = 'toast ' + (type || '');
    d.innerHTML = '<svg><use href="#' + icon + '"/></svg><span>' + U.esc(msg) + '</span>';
    rootEl.appendChild(d);
    setTimeout(function () {
      d.style.transition = 'opacity .3s, transform .3s';
      d.style.opacity = '0';
      d.style.transform = 'translateY(8px)';
      setTimeout(function () { d.remove(); }, 320);
    }, type === 'err' ? 3600 : 2400);
  }

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /**
   * 打开弹窗
   * @param {Object} o {title, subtitle, body, footer, wide, onMount, dismissible}
   */
  function modal(o) {
    o = o || {};
    var rootEl = document.getElementById('modalRoot');
    var opener = document.activeElement;
    var back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML =
      '<div class="modal ' + (o.wide ? 'wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + U.esc(o.title || '对话框') + '">' +
      '<div class="modal-head"><div><h2>' + U.esc(o.title || '') + '</h2>' +
      (o.subtitle ? '<p>' + o.subtitle + '</p>' : '') + '</div>' +
      '<button class="modal-close" data-close aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>' +
      '<div class="modal-body">' + (o.body || '') + '</div>' +
      (o.footer ? '<div class="modal-foot">' + o.footer + '</div>' : '') +
      '</div>';
    rootEl.appendChild(back);
    document.body.style.overflow = 'hidden';

    function close() {
      if (!back.isConnected) return;
      back.remove();
      if (o.onClose) o.onClose();
      if (!rootEl.children.length) document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      // 焦点回到触发元素；触发元素已不在页面时不再处理
      if (opener && document.contains(opener) && opener.focus) {
        try { opener.focus(); } catch (e) { /* ignore */ }
      }
    }
    function onKey(e) {
      if (e.key === 'Escape' && o.dismissible !== false) { close(); return; }
      if (e.key !== 'Tab') return;
      var items = Array.prototype.filter.call(back.querySelectorAll(FOCUSABLE), function (el) {
        return el.offsetParent !== null;
      });
      if (!items.length) { e.preventDefault(); return; }
      var first = items[0], last = items[items.length - 1];
      if (!back.contains(document.activeElement)) { e.preventDefault(); first.focus(); return; }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    back.dismiss = close;
    back.addEventListener('click', function (e) {
      if (e.target === back && o.dismissible !== false) close();
    });
    back.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', close);
    });
    document.addEventListener('keydown', onKey);
    var modalEl = back.querySelector('.modal');
    if (typeof o.onMount === 'function') o.onMount(modalEl, close);
    var firstInput = back.querySelector('input:not([type=hidden]), textarea, select');
    if (firstInput) setTimeout(function () { firstInput.focus(); }, 60);
    else setTimeout(function () { var b = back.querySelector('.modal-close'); if (b) b.focus(); }, 60);
    return { el: modalEl, close: close };
  }

  function confirm(message, opt) {
    opt = opt || {};
    return new Promise(function (resolve) {
      var confirmed = false;
      modal({
        title: opt.title || '请确认',
        body: '<p style="margin:0;font-size:13.5px;line-height:1.75;color:var(--ink-2)">' + message + '</p>',
        footer: '<button class="btn btn-ghost" data-cancel data-close>取消</button>' +
          '<button class="btn ' + (opt.danger ? 'btn-primary' : 'btn-dark') + '" data-ok>' + (opt.okText || '确定') + '</button>',
        onClose: function () { resolve(confirmed); },
        onMount: function (el, close) {
          el.querySelector('[data-ok]').addEventListener('click', function () { confirmed = true; close(); });
          setTimeout(function () { el.querySelector('[data-cancel]').focus(); }, 70);
        }
      });
    });
  }

  /**
   * 需要登录的操作：未登录时提示并打开登录框。
   * @param {string} action 例如"保存记录"
   * @returns {boolean} 已登录返回 true
   */
  function requireLogin(action) {
    if (root.OptLab.store.current()) return true;
    toast((action || '该操作') + '需要登录后使用，账号只保存在本机浏览器', 'err');
    root.OptLab.app.openAuth('login');
    return false;
  }

  /** 滚动到元素并高亮，用于 AI 助教的操作引导 */
  function highlight(sel, ms) {
    var el = null;
    try { el = document.querySelector(sel); } catch (e) { return false; }
    if (!el) return false;
    var scroll = el.closest('.ctrl-scroll');
    if (scroll && !scroll.offsetHeight) document.getElementById('ctrlToggle').click();
    if (!el.getClientRects().length) return false;
    // 先让目标进入参数区，再按需移动页面，给高亮脉冲留足空间。
    if (scroll) {
      var box = scroll.getBoundingClientRect(), target = el.getBoundingClientRect();
      scroll.scrollTop += target.top - box.top + (target.height - box.height) / 2;
    }
    var r = el.getBoundingClientRect();
    if (r.top < 80 || r.bottom > innerHeight - 16) el.scrollIntoView({ block: 'center' });
    if (el.focus) el.focus({ preventScroll: true });
    el.classList.add('spotlight');
    clearTimeout(el.spotTimer);
    el.spotTimer = setTimeout(function () { el.classList.remove('spotlight'); }, ms || 3400);
    return true;
  }

  function setStale(stale) {
    var main = document.querySelector('.lab-main');
    main.classList.toggle('stale', stale);
    main.inert = stale;
    var bar = main.querySelector('#staleBar, #dirtyBar');
    if (bar) bar.classList.toggle('hidden', !stale);
    document.querySelectorAll('#btnSave,#btnNote,#btnCsv,#btnPlay,#btnPrev,#btnNext,#btnStep,#btnEnd')
      .forEach(function (btn) { btn.disabled = stale; });
  }

  function followRow(box) {
    var row = box && box.querySelector('tr.current');
    if (!row) return;
    var wrap = box.getBoundingClientRect(), r = row.getBoundingClientRect();
    var top = wrap.top + box.querySelector('thead').offsetHeight + 1;
    if (r.top < top) box.scrollTop += r.top - top;
    else if (r.bottom > wrap.bottom - 1) box.scrollTop += r.bottom - wrap.bottom + 1;
    box.querySelectorAll('tbody tr').forEach(function (tr) { tr.tabIndex = tr === row ? 0 : -1; });
  }

  function setupLab(panel) {
    panel.closest('.page').classList.add('lab-page');
    var scroll = document.createElement('div');
    scroll.id = 'ctrlParams';
    scroll.className = 'ctrl-scroll';
    var head = panel.querySelector('.panel-head');
    var playback = panel.querySelector('.play-bar').closest('.ctrl-section');
    var run = panel.querySelector('#btnApply,#btnSolve,#btnTrain');
    var error = panel.querySelector('#errBox,#trainHint');
    var dock = document.createElement('div');
    dock.className = 'ctrl-dock';
    if (run) dock.appendChild(run);
    if (error) {
      error.setAttribute('role', 'status');
      dock.appendChild(error);
    }
    dock.appendChild(playback);
    var toggle = document.createElement('button');
    toggle.id = 'ctrlToggle';
    toggle.className = 'btn btn-xs btn-teal';
    toggle.setAttribute('aria-controls', scroll.id);
    function expand(open) {
      panel.classList.toggle('expanded', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '收起参数 ▴' : '展开参数 ▾';
    }
    expand(false);
    toggle.onclick = function () { expand(!panel.classList.contains('expanded')); };
    head.appendChild(toggle);
    head.remove();
    while (panel.firstChild) scroll.appendChild(panel.firstChild);
    panel.append(head, scroll, dock);
    panel.querySelector('#btnPrev').setAttribute('aria-label', '上一步');
    panel.querySelector('#btnNext').setAttribute('aria-label', '下一步');
    var table = document.getElementById('tableWrap');
    if (table) table.addEventListener('keydown', function (e) {
      var row = e.target.closest('tr[data-row]');
      if (!row) return;
      var next = e.key === 'ArrowDown' ? row.nextElementSibling : e.key === 'ArrowUp' ? row.previousElementSibling :
        e.key === 'Enter' || e.key === ' ' ? row : null;
      if (!next) return;
      e.preventDefault();
      e.stopPropagation();
      next.click();
      table.querySelector('tr.current').focus({ preventScroll: true });
    });
    // 仅在页头滚出视口时调整可用高度，吸顶后保持稳定。
    var grid = panel.parentElement;
    function fit() {
      var top = Math.max(76, Math.ceil(grid.getBoundingClientRect().top));
      panel.style.setProperty('--panel-top', top + 'px');
    }
    fit();
    var resize = new ResizeObserver(fit);
    resize.observe(document.querySelector('.lab-head'));
    window.addEventListener('scroll', fit, { passive: true });
    return function () { resize.disconnect(); window.removeEventListener('scroll', fit); };
  }

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('已复制到剪贴板', 'ok'); },
        function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('已复制到剪贴板', 'ok'); } catch (e) { toast('复制失败', 'err'); }
    ta.remove();
  }

  /** 生成一行表单项 */
  function field(label, inputHtml, hint) {
    var id = inputHtml.match(/\bid="([^"]+)"/);
    return '<div class="field"><label class="field-label"' + (id ? ' for="' + id[1] + '"' : '') + '><span>' + label + '</span>' +
      (hint ? '<span class="hint">' + hint + '</span>' : '') + '</label>' + inputHtml + '</div>';
  }

  /** 生成"播放速度"滑块（五个工作台共用，保证交互一致） */
  function speedSlider(value) {
    return '<div class="flex-between mt-1"><span class="tiny muted">播放速度</span><span class="tiny mono" data-speed-val="' + value + '">' + value + ' ms/步</span></div>' +
      '<input type="range" class="speed-range" min="80" max="1600" step="20" value="' + value + '" aria-label="播放速度">';
  }

  /** 绑定速度滑块：滑动时更新标签，并通过 onSpeed 回调让播放中的定时器换速 */
  function bindSpeed(container, onSpeed) {
    var range = container.querySelector('.speed-range');
    if (!range) return { value: function () { return 700; } };
    var label = container.querySelector('[data-speed-val]');
    range.addEventListener('input', function () {
      if (label) label.textContent = range.value + ' ms/步';
      if (typeof onSpeed === 'function') onSpeed(Number(range.value));
    });
    return { value: function () { return Number(range.value); } };
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.ui = {
    setupLab: setupLab, followRow: followRow, setStale: setStale,
    toast: toast, modal: modal, confirm: confirm, requireLogin: requireLogin,
    highlight: highlight, copy: copy, field: field,
    speedSlider: speedSlider, bindSpeed: bindSpeed
  };
})(typeof window !== 'undefined' ? window : globalThis);
