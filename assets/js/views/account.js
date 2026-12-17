/* ============================================================
 * 视图：实验记录 / 实验笔记 / 个人中心
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var ui = root.OptLab.ui;
  var store = root.OptLab.store;

  var LAB_META = {
    range: { name: '一维搜索 · 区间消去法', icon: 'i-target', color: '#c2410c' },
    pricing: { name: '应用实践 · 定价与利润', icon: 'i-chart', color: '#b7791f' },
    point: { name: '一维搜索 · 导数法', icon: 'i-chart', color: '#0f6b63' },
    unc2d: { name: '多维无约束优化', icon: 'i-target', color: '#b7791f' },
    constr: { name: '约束优化 · 罚函数与 KKT', icon: 'i-layers', color: '#0f6b63' },
    lp: { name: '线性规划', icon: 'i-layers', color: '#6d28d9' },
    svm: { name: '支持向量机', icon: 'i-box', color: '#1d4ed8' },
    heur: { name: '启发式算法 · 模拟退火与遗传算法', icon: 'i-chart', color: '#6d28d9' },
    nn: { name: '神经网络优化', icon: 'i-cpu', color: '#be123c' }
  };

  var filter = { lab: 'all', q: '' };

  /* ---------------- 记录列表 ---------------- */
  function filtered(recs) {
    return recs.filter(function (r) {
      if (filter.lab !== 'all' && r.lab !== filter.lab) return false;
      if (filter.q) {
        var t = (r.title + r.method + r.labName).toLowerCase();
        if (t.indexOf(filter.q.toLowerCase()) < 0) return false;
      }
      return true;
    });
  }

  function loginHint() {
    if (store.current()) return '';
    return '<div class="note-inline" style="margin-bottom:12px"><b>尚未登录。</b>实验页保存的记录按账号区分，请先登录或以访客身份继续，否则保存的记录不会显示在这里。' +
      '<div class="mt-1"><button class="btn btn-primary btn-xs" data-go-login>登录 / 注册</button> <button class="btn btn-ghost btn-xs" data-go-guest>以访客身份继续</button></div></div>';
  }

  function bindAuthButtons(el, render) {
    el.querySelectorAll('[data-go-login]').forEach(function (b) { b.addEventListener('click', function () { root.OptLab.app.openAuth('login'); }); });
    el.querySelectorAll('[data-go-guest]').forEach(function (b) {
      b.addEventListener('click', function () {
        var result = store.loginGuest();
        if (!result.ok) { ui.toast(result.error, 'err'); return; }
        root.OptLab.app.refreshUser();
        render(el);
      });
    });
  }

  function renderRecords(el) {
    var recs = store.records();

    el.innerHTML = '<div class="container page">' +
      '<div class="flex-between wrap gap-10" style="margin-bottom:18px">' +
      '<div><div class="crumbs"><a href="#/home">首页</a> / 实验记录</div>' +
      '<h1>实验记录</h1><p class="muted" data-rec-total style="margin:6px 0 0;font-size:13px">共 ' + recs.length + ' 条记录，保存在当前浏览器本地。</p></div>' +
      '<div class="flex gap-6 wrap">' +
      '<button class="btn btn-ghost btn-sm" id="expCsv" title="导出当前筛选结果"><svg><use href="#i-download"/></svg>导出 CSV</button>' +
      '<button class="btn btn-ghost btn-sm" id="expJson" title="导出当前筛选结果">导出 JSON</button>' +
      '<button class="btn btn-ghost btn-sm" id="impJson"><svg><use href="#i-upload"/></svg>导入 JSON</button>' +
      '<input type="file" id="fileImport" accept=".json,application/json" class="hidden">' +
      '<button class="btn btn-ghost btn-sm" id="clearAll">清空</button>' +
      '</div></div>' +
      loginHint() +

      '<div class="panel" style="padding:14px 16px">' +
      '<div class="flex-between wrap gap-10">' +
      '<div class="flex gap-6 wrap">' +
      '<button class="btn btn-xs ' + (filter.lab === 'all' ? 'btn-dark' : 'btn-ghost') + '" data-lab="all">全部 <span data-count="all"></span></button>' +
      Object.keys(LAB_META).map(function (k) {
        return '<button class="btn btn-xs ' + (filter.lab === k ? 'btn-dark' : 'btn-ghost') + '" data-lab="' + k + '">' +
          LAB_META[k].name + ' <span data-count="' + k + '"></span></button>';
      }).join('') + '</div>' +
      '<div style="position:relative;min-width:200px">' +
      '<input class="input" id="q" aria-label="搜索实验名称或方法" placeholder="搜索实验名称或方法…" value="' + U.esc(filter.q) + '" style="padding-left:30px">' +
      '<svg style="position:absolute;left:9px;top:9px;width:14px;height:14px;color:var(--muted-2)"><use href="#i-search"/></svg>' +
      '</div></div></div>' +

      '<div class="mt-2" id="recordList"></div>' +
      '</div>';
    bindAuthButtons(el, renderRecords);
    var iconUpload = document.querySelector('symbol[id="i-upload"]');
    if (!iconUpload) {
      // 图标符号表里没有上传图标，动态补一个
      var defs = document.querySelector('svg[aria-hidden="true"] defs');
      if (defs) defs.insertAdjacentHTML('beforeend', '<symbol id="i-upload" viewBox="0 0 24 24"><path d="M12 19V7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><polyline points="7 11 12 6 17 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 21h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></symbol>');
    }

    function bindItem() {
      var list = document.getElementById('recordList');
      list.querySelectorAll('[data-view]').forEach(function (b) {
        b.addEventListener('click', function () {
          showDetail(store.records().filter(function (r) { return r.id === b.dataset.view; })[0]);
        });
      });
      list.querySelectorAll('[data-note]').forEach(function (b) {
        b.addEventListener('click', function () {
          root.OptLab.app.openNoteDraft(store.records().filter(function (r) { return r.id === b.dataset.note; })[0]);
        });
      });
      list.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          ui.confirm('删除这条实验记录？', { danger: true, okText: '删除' }).then(function (ok) {
            if (!ok) return;
            if (!store.removeRecord(b.dataset.del)) { ui.toast('删除失败，请检查本机存储', 'err'); return; }
            ui.toast('已删除'); paint();
          });
        });
      });
    }

    function paint() {
      var all = store.records();
      var list = filtered(all);
      var box = document.getElementById('recordList');
      if (!box) return;
      var counts = { all: all.length };
      all.forEach(function (r) { counts[r.lab] = (counts[r.lab] || 0) + 1; });
      el.querySelectorAll('[data-count]').forEach(function (span) {
        span.textContent = counts[span.dataset.count] || 0;
      });
      box.innerHTML = list.length ? '<div class="record-list">' + list.map(recordItem).join('') + '</div>'
        : emptyState(all.length ? '没有匹配的记录' : (store.current() ? '还没有实验记录' : '登录后才会显示你的记录'),
          all.length ? '换个筛选条件或清空搜索关键词试试。' : (store.current() ? '完成一次实验后点击右上角「保存记录」，这里就会出现条目。' : '上方登录或以访客身份继续，然后在实验页点击「保存记录」。'),
          all.length ? '' : '<a class="btn btn-primary btn-sm" href="#/courses">去课程中心</a>');
      bindItem();
      var summary = document.querySelector('[data-rec-total]');
      if (summary) summary.textContent = '共 ' + all.length + ' 条记录，当前显示 ' + list.length + ' 条。';
    }

    el.querySelectorAll('[data-lab]').forEach(function (b) {
      b.addEventListener('click', function () {
        filter.lab = b.dataset.lab;
        el.querySelectorAll('[data-lab]').forEach(function (x) {
          x.className = 'btn btn-xs ' + (x.dataset.lab === filter.lab ? 'btn-dark' : 'btn-ghost');
        });
        paint();
      });
    });

    var q = document.getElementById('q');
    q.addEventListener('input', function () { filter.q = q.value; paint(); });

    // 导出遵循当前筛选：页面上看到几条，文件里就是几条
    document.getElementById('expCsv').addEventListener('click', function () {
      var list = filtered(store.records());
      if (!list.length) { ui.toast('当前筛选下没有可导出的记录', 'err'); return; }
      U.download('optlab-records-' + Date.now() + '.csv', '\ufeff' + store.toCSV(list), 'text/csv;charset=utf-8');
      ui.toast('已导出 ' + list.length + ' 条记录（当前筛选）', 'ok');
    });
    document.getElementById('expJson').addEventListener('click', function () {
      var list = filtered(store.records());
      if (!list.length) { ui.toast('当前筛选下没有可导出的记录', 'err'); return; }
      U.download('optlab-records-' + Date.now() + '.json', JSON.stringify(list, null, 2), 'application/json');
      ui.toast('已导出 ' + list.length + ' 条记录（当前筛选）', 'ok');
    });
    document.getElementById('impJson').addEventListener('click', function () {
      if (!ui.requireLogin('导入记录')) return;
      document.getElementById('fileImport').click();
    });
    document.getElementById('fileImport').addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) return;
      var input = this;
      U.readFileText(file, function (err, text) {
        if (!input.isConnected) return;
        if (err) { ui.toast(err.message, 'err'); return; }
        var arr;
        try { arr = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { ui.toast('JSON 解析失败：文件不是有效的 JSON', 'err'); return; }
        var r = store.importRecords(arr);
        if (!r.ok) { ui.toast(r.error, 'err'); return; }
        var msg = '已导入 ' + r.added + ' 条，跳过 ' + r.skipped + ' 条';
        if (r.skipped > r.limited) msg += '（含格式不符或重复记录）';
        if (r.limited) msg += '，其中 ' + r.limited + ' 条超出每人 200 条的上限';
        ui.toast(msg, r.added ? 'ok' : '');
        paint();
      });
      this.value = '';
    });
    document.getElementById('clearAll').addEventListener('click', function () {
      ui.confirm('将删除当前账号的全部实验记录，此操作不可撤销。', { danger: true, okText: '确认清空' }).then(function (ok) {
        if (!ok) return;
        if (!store.clearRecords()) { ui.toast('清空失败，请检查本机存储', 'err'); return; }
        ui.toast('已清空记录'); paint();
      });
    });

    paint();
  }

  function recordItem(r) {
    var meta = Object.prototype.hasOwnProperty.call(LAB_META, r.lab) ? LAB_META[r.lab] : { name: r.labName, icon: 'i-flask', color: '#918a7e' };
    var m = r.metrics || {};
    var key = m.iterations !== undefined ? m.iterations + ' 次迭代'
      : m.finalLoss !== undefined ? 'loss ' + U.fmtSci(m.finalLoss) : '';
    return '<div class="record-item">' +
      '<div class="record-icon" style="color:' + meta.color + '"><svg><use href="#' + meta.icon + '"/></svg></div>' +
      '<div><div class="record-title">' + U.esc(r.title) + '</div>' +
      '<div class="record-meta"><span>' + U.esc(meta.name) + '</span><span>' + U.esc(r.method || '') + '</span>' +
      (key ? '<span class="mono">' + U.esc(key) + '</span>' : '') + '<span>' + U.fullTime(r.createdAt) + '</span></div></div>' +
      '<div class="record-ops">' +
      '<button class="btn btn-ghost btn-xs" data-view="' + U.esc(r.id) + '">查看</button>' +
      '<button class="btn btn-soft btn-xs" data-note="' + U.esc(r.id) + '">生成笔记</button>' +
      '<button class="btn btn-ghost btn-xs" aria-label="删除记录" data-del="' + U.esc(r.id) + '"><svg><use href="#i-trash"/></svg></button>' +
      '</div></div>';
  }

  function emptyState(title, desc, action) {
    return '<div class="empty"><svg><use href="#i-flask"/></svg><h3>' + title + '</h3><p>' + desc + '</p>' + (action || '') + '</div>';
  }

  function kvTable(obj, labels, kind) {
    var L = root.OptLab.note;
    var rows = Object.keys(obj || {}).map(function (k) {
      var v = obj[k];
      if (Array.isArray(v)) {
        v = v.length && v[0] && v[0].rel
          ? v.map(function (r) { return L.fmtConstraint(r); }).join('；')
          : v.map(function (x) { return typeof x === 'object' ? JSON.stringify(x) : U.fmt(x, 4); }).join(', ');
      } else if (typeof v === 'object' && v) v = JSON.stringify(v);
      else if (typeof v === 'number') v = U.fmtSci(v);
      else if (typeof v === 'boolean') v = v ? '是' : '否';
      var label = (labels && labels[k]) || (kind === 'metric' ? L.METRIC_LABEL[k] : L.PARAM_LABEL[k]) || k;
      return '<tr><td class="txt" style="color:var(--muted)">' + U.esc(label) + '</td><td class="txt">' + U.esc(String(v)) + '</td></tr>';
    }).join('');
    return '<table class="data-table"><tbody>' + rows + '</tbody></table>';
  }

  function showDetail(r) {
    if (!r) return;
    ui.modal({
      title: r.title,
      subtitle: U.esc(LAB_META[r.lab] ? LAB_META[r.lab].name : r.labName) + ' · ' + U.fullTime(r.createdAt),
      wide: true,
      body: '<div class="split-2 even" style="gap:14px">' +
        '<div><div class="panel-title" style="margin-bottom:8px"><span class="mark"></span>实验参数</div>' + kvTable(r.params, null, 'param') + '</div>' +
        '<div><div class="panel-title" style="margin-bottom:8px"><span class="mark"></span>结果指标</div>' + kvTable(r.metrics, null, 'metric') + '</div></div>' +
        '<div class="panel-title" style="margin:16px 0 8px"><span class="mark"></span>过程摘要</div>' +
        '<pre class="formula" style="white-space:pre-wrap;font-size:12px;line-height:1.8">' + U.esc(r.summary || '—') + '</pre>',
      footer: '<button class="btn btn-ghost" data-json>导出该条 JSON</button>' +
        '<button class="btn btn-soft" data-note>生成实验笔记</button>' +
        '<button class="btn btn-dark" data-close>关闭</button>',
      onMount: function (modalEl, close) {
        modalEl.querySelector('[data-note]').addEventListener('click', function () {
          close(); root.OptLab.app.openNoteDraft(r);
        });
        modalEl.querySelector('[data-json]').addEventListener('click', function () {
          U.download('record-' + r.id + '.json', JSON.stringify(r, null, 2), 'application/json');
        });
        modalEl.querySelector('[data-close]').addEventListener('click', close);
      }
    });
  }

  /* ---------------- 笔记 ---------------- */
  var noteState = { active: null, editing: false };
  // 笔记列表的筛选条件：关键词（标题/正文）、所属实验、更新日期范围
  var noteFilter = { q: '', lab: '', from: '', to: '' };

  function hasDraft() {
    var editor = document.getElementById('noteEditor');
    return editor && editor.value !== editor.defaultValue;
  }

  function canLeave() {
    return !hasDraft() || root.confirm('当前笔记尚未保存，确定放弃修改并离开？');
  }

  function protectDraft(event) {
    if (!hasDraft()) return;
    event.preventDefault();
    event.returnValue = '';
  }

  function renderNotes(el, params) {
    if (params && params.id) {
      noteState.active = params.id;
      noteState.editing = false;
    }
    var all = store.notes();
    var active = all.find(function (n) { return n.id === noteState.active; });
    if (!active) {
      active = all[0];
      noteState.active = active ? active.id : null;
      noteState.editing = false;
    }
    var labNames = [];
    all.forEach(function (n) {
      var k = n.labName || '通用';
      if (labNames.indexOf(k) < 0) labNames.push(k);
    });

    el.innerHTML = '<div class="container page notes-page">' +
      '<div class="flex-between wrap gap-10" style="margin-bottom:18px">' +
      '<div><div class="crumbs"><a href="#/home">首页</a> / 实验笔记</div>' +
      '<h1>实验笔记</h1><p class="muted" style="margin:6px 0 0;font-size:13px">由实验记录自动生成，可编辑后导出为 Markdown；每次生成都会新建一篇，不会覆盖已有笔记。</p></div>' +
      '<div class="flex gap-6"><a class="btn btn-ghost btn-sm" href="#/records">从记录生成</a>' +
      '<button class="btn btn-primary btn-sm" id="newNote"><svg><use href="#i-plus"/></svg>新建笔记</button></div></div>' +
      loginHint() +

      (all.length ? filterBarHTML(labNames) +
        '<div class="note-layout">' +
        '<div class="note-side" id="noteSide"></div>' +
        '<div class="panel">' +
        (active ? '<div class="flex-between wrap gap-10" style="margin-bottom:12px">' +
          '<div><h2 style="font-size:18px">' + U.esc(active.title) + '</h2>' +
          '<div class="tiny muted">更新于 ' + U.fullTime(active.updatedAt) + '</div></div>' +
          '<div class="flex gap-6">' +
          '<button class="btn btn-ghost btn-xs" id="editNote">' + (noteState.editing ? '保存并预览' : '编辑') + '</button>' +
          '<button class="btn btn-ghost btn-xs" id="exportNote"><svg><use href="#i-download"/></svg>导出 .md</button>' +
          '<button class="btn btn-ghost btn-xs" id="delNote" aria-label="删除笔记"><svg><use href="#i-trash"/></svg></button>' +
          '</div></div>' +
          (noteState.editing
            ? '<textarea class="textarea mono" id="noteEditor" aria-label="笔记正文" style="min-height:56vh;font-size:12.5px">' + U.esc(active.content) + '</textarea>' +
              '<div class="modal-foot"><button class="btn btn-primary btn-sm" id="saveNote">保存修改</button></div>'
            : '<div class="note-body">' + root.OptLab.note.mdToHtml(active.content.replace(/^#\s+.*\n/, '')) + '</div>')
          : '<div class="empty">选择左侧笔记查看</div>') +
        '</div></div>'
        : emptyState('还没有实验笔记', '在实验页点击「AI 总结」，或在实验记录中选择一条记录生成笔记。',
          '<a class="btn btn-primary btn-sm" href="#/records">查看实验记录</a>')) +
      '</div>';

    bindAuthButtons(el, renderNotes);
    if (noteState.editing) {
      root.addEventListener('beforeunload', protectDraft);
      document.getElementById('noteEditor').focus();
    } else root.removeEventListener('beforeunload', protectDraft);

    function switchNote(action) {
      if (!hasDraft()) { action(); return; }
      ui.confirm('当前笔记有未保存的修改，切换后将丢失。是否放弃修改？', { danger: true, okText: '放弃修改' })
        .then(function (ok) { if (ok) action(); });
    }
    function filterBarHTML(labs) {
      var opts = '<option value="">全部实验</option>' + labs.map(function (k) {
        return '<option value="' + U.esc(k) + '"' + (noteFilter.lab === k ? ' selected' : '') + '>' + U.esc(k) + '</option>';
      }).join('');
      return '<div class="panel note-filters" style="padding:12px 14px;margin-bottom:14px">' +
        '<div class="flex wrap gap-8" style="align-items:center">' +
        '<input class="input" id="noteSearch" aria-label="搜索标题或正文" type="search" placeholder="搜索标题或正文…" value="' + U.esc(noteFilter.q) + '" style="flex:1;min-width:200px">' +
        '<select class="input" id="noteLab" aria-label="按实验筛选" style="width:200px">' + opts + '</select>' +
        '<input class="input" id="noteFrom" type="date" value="' + U.esc(noteFilter.from) + '" style="width:148px" title="更新日期起">' +
        '<span class="tiny muted">至</span>' +
        '<input class="input" id="noteTo" type="date" value="' + U.esc(noteFilter.to) + '" style="width:148px" title="更新日期止">' +
        '<button class="btn btn-ghost btn-xs" id="noteReset">重置</button>' +
        '</div><div class="tiny muted" id="noteCount" style="margin-top:8px"></div></div>';
    }

    function filteredNotes() {
      var q = noteFilter.q.toLowerCase();
      return all.filter(function (n) {
        if (noteFilter.lab && (n.labName || '通用') !== noteFilter.lab) return false;
        var day = String(n.updatedAt || '').slice(0, 10);
        if (noteFilter.from && day < noteFilter.from) return false;
        if (noteFilter.to && day > noteFilter.to) return false;
        if (q && (String(n.title || '') + '\n' + String(n.content || '')).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
    }

    /** 只重绘左侧列表，避免筛选时打断正在编辑的正文 */
    function paintNoteList() {
      var side = document.getElementById('noteSide');
      if (!side) return;
      var list = filteredNotes();
      var filtered = !!(noteFilter.q || noteFilter.lab || noteFilter.from || noteFilter.to);
      var cnt = document.getElementById('noteCount');
      if (cnt) cnt.textContent = '共 ' + all.length + ' 篇笔记' + (filtered ? '，命中 ' + list.length + ' 篇' : '');
      side.innerHTML = list.length ? list.map(function (n) {
        return '<button type="button" class="note-side-item ' + (n.id === noteState.active ? 'active' : '') +
          '" aria-pressed="' + (n.id === noteState.active) + '" data-note-id="' + U.esc(n.id) + '">' +
          '<span class="t">' + U.esc(n.title) + '</span><br>' +
          '<span class="d">' + U.esc(n.labName || '通用') + ' · ' + U.timeAgo(n.updatedAt) + '</span></button>';
      }).join('') : '<div class="empty" style="padding:24px 12px;text-align:center;font-size:12.5px">没有匹配的笔记</div>';
      side.querySelectorAll('[data-note-id]').forEach(function (n) {
        n.addEventListener('click', function () {
          if (n.dataset.noteId === noteState.active) return;
          switchNote(function () {
            renderNotes(el, { id: n.dataset.noteId });
            var cur = el.querySelector('.note-side-item.active');
            if (cur) cur.focus();
          });
        });
      });
    }

    if (all.length) {
      var syncFilter = function () {
        noteFilter.q = document.getElementById('noteSearch').value.trim();
        noteFilter.lab = document.getElementById('noteLab').value;
        noteFilter.from = document.getElementById('noteFrom').value;
        noteFilter.to = document.getElementById('noteTo').value;
        paintNoteList();
      };
      ['noteSearch', 'noteFrom', 'noteTo'].forEach(function (id) {
        var node = document.getElementById(id);
        node.addEventListener('input', syncFilter);
        node.addEventListener('change', syncFilter);
      });
      document.getElementById('noteLab').addEventListener('change', syncFilter);
      document.getElementById('noteReset').addEventListener('click', function () {
        noteFilter = { q: '', lab: '', from: '', to: '' };
        ['noteSearch', 'noteLab', 'noteFrom', 'noteTo'].forEach(function (id) {
          document.getElementById(id).value = '';
        });
        paintNoteList();
      });
      paintNoteList();
    }
    document.getElementById('newNote').addEventListener('click', function () {
      if (!ui.requireLogin('新建笔记')) return;
      switchNote(function () {
        var n = store.saveNote({ title: '未命名笔记', content: '# 未命名笔记\n\n## 实验目的\n\n\n## 实验过程\n\n\n## 结论\n\n', labName: '通用' });
        if (!n) { ui.toast('保存失败：本机存储不可用', 'err'); return; }
        noteState.active = n.id; noteState.editing = true; renderNotes(el);
      });
    });
    if (!active) return;

    function toggleEditor() {
      if (noteState.editing) {
        var content = document.getElementById('noteEditor').value;
        var heading = /^#\s+([^\n]+)/.exec(content);
        var edited = Object.assign({}, active, { content: content });
        if (heading && active.title === '未命名笔记') edited.title = heading[1].trim();
        if (!store.saveNote(edited)) { ui.toast('保存失败：本机存储不可用', 'err'); return; }
        ui.toast('已保存', 'ok');
      }
      noteState.editing = !noteState.editing;
      renderNotes(el);
      if (!noteState.editing) document.getElementById('editNote').focus();
    }
    document.getElementById('editNote').addEventListener('click', toggleEditor);
    document.getElementById('exportNote').addEventListener('click', function () {
      U.download(active.title.replace(/[\\/:*?"<>|]/g, '_') + '.md', noteState.editing ? document.getElementById('noteEditor').value : active.content, 'text/markdown;charset=utf-8');
      ui.toast('已导出 Markdown', 'ok');
    });
    document.getElementById('delNote').addEventListener('click', function () {
      ui.confirm('删除这篇笔记？', { danger: true, okText: '删除' }).then(function (ok) {
        if (!ok) return;
        if (!store.removeNote(active.id)) { ui.toast('删除失败，请检查本机存储', 'err'); return; }
        noteState.active = null; noteState.editing = false;
        ui.toast('已删除'); renderNotes(el);
      });
    });
    var save = document.getElementById('saveNote');
    if (save) save.addEventListener('click', toggleEditor);
  }

  function destroyNotes() {
    noteState.editing = false;
    root.removeEventListener('beforeunload', protectDraft);
  }

  /* ---------------- 个人中心 ---------------- */
  function renderProfile(el) {
    var user = store.current();
    var stats = store.stats();
    if (!user) {
      el.innerHTML = '<div class="container page"><div class="empty" style="margin-top:40px">' +
        '<h3>请先登录</h3><p>登录后可以保存实验记录、生成笔记并跨页面查看。</p>' +
        '<button class="btn btn-primary" id="goLogin">登录 / 注册</button></div></div>';
      document.getElementById('goLogin').addEventListener('click', function () { root.OptLab.app.openAuth(); });
      return;
    }

    var isGuest = user.isGuest;
    el.innerHTML = '<div class="container page" style="max-width:900px">' +
      '<div class="crumbs"><a href="#/home">首页</a> / 个人中心</div>' +
      '<div class="panel" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">' +
      '<div class="avatar" style="width:56px;height:56px;font-size:20px;' + (isGuest ? '' : '') + '">' +
      U.esc((user.name || 'U').slice(0, 1).toUpperCase()) + '</div>' +
      '<div style="flex:1;min-width:180px"><h2 style="font-size:20px">' + U.esc(user.name) + '</h2>' +
      '<div class="muted small">' + (isGuest ? '访客账号（数据仅保存在本机）' : U.esc(user.email)) + '</div></div>' +
      '<div class="flex gap-6">' +
      (isGuest ? '<button class="btn btn-primary btn-sm" id="upgrade">注册正式账号</button>' : '') +
      '<button class="btn btn-ghost btn-sm" id="logout"><svg><use href="#i-logout"/></svg>退出登录</button>' +
      '</div></div>' +

      '<div class="kpi-grid mt-2" style="grid-template-columns:repeat(2,1fr)">' +
      '<div class="kpi"><div class="kpi-label">实验记录</div><div class="kpi-value brand">' + stats.records + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">实验笔记</div><div class="kpi-value teal">' + stats.notes + '</div></div>' +
      '</div>' +

      '<div class="split-2 even mt-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>基本信息</div></div>' +
      '<div class="field"><label class="field-label" for="uname"><span>用户名</span></label>' +
      '<input class="input" id="uname" value="' + U.esc(user.name) + '"' + (isGuest ? ' disabled' : '') + '></div>' +
      '<div class="field"><label class="field-label" for="profileEmail"><span>邮箱</span></label>' +
      '<input class="input" id="profileEmail" value="' + U.esc(user.email) + '" disabled></div>' +
      '<button class="btn btn-dark btn-sm" id="saveName"' + (isGuest ? ' disabled' : '') + '>保存修改</button>' +
      '</div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>修改密码</div></div>' +
      (isGuest ? '<p class="small muted">访客账号不支持修改密码，注册正式账号后可使用。</p>' :
        '<div class="field"><label class="field-label" for="pwOld"><span>原密码</span></label><input class="input" type="password" id="pwOld"></div>' +
        '<div class="field"><label class="field-label" for="pwNew"><span>新密码</span></label><input class="input" type="password" id="pwNew"></div>' +
        '<button class="btn btn-dark btn-sm" id="savePw">更新密码</button>') +
      '</div></div>' +

      '<div class="panel mt-2"><div class="panel-head"><div class="panel-title"><span class="mark"></span>数据管理</div></div>' +
      '<p class="small muted">所有数据保存在浏览器 localStorage 中。更换浏览器或清除站点数据会导致数据丢失，建议定期导出备份。</p>' +
      '<div class="flex gap-6 wrap"><button class="btn btn-ghost btn-sm" id="expAll">导出全部记录</button>' +
      '<a class="btn btn-ghost btn-sm" href="#/records">查看记录</a></div></div>' +
      '</div>';

    var logout = document.getElementById('logout');
    logout.addEventListener('click', function () {
      if (!store.logout()) { ui.toast('退出失败，请检查本机存储', 'err'); return; }
      ui.toast('已退出登录');
      root.OptLab.app.refreshUser();
      location.hash = '#/home';
    });
    var upgrade = document.getElementById('upgrade');
    if (upgrade) upgrade.addEventListener('click', function () { root.OptLab.app.openAuth('register'); });

    var saveName = document.getElementById('saveName');
    if (!isGuest && saveName) saveName.addEventListener('click', function () {
      var r = store.updateProfile(document.getElementById('uname').value);
      if (!r.ok) { ui.toast(r.error, 'err'); return; }
      ui.toast('已更新用户名', 'ok'); root.OptLab.app.refreshUser(); renderProfile(el);
    });
    var savePw = document.getElementById('savePw');
    if (savePw) savePw.addEventListener('click', function () {
      var r = store.changePassword(document.getElementById('pwOld').value, document.getElementById('pwNew').value);
      if (!r.ok) { ui.toast(r.error, 'err'); return; }
      ui.toast('密码已更新', 'ok');
      document.getElementById('pwOld').value = ''; document.getElementById('pwNew').value = '';
    });
    document.getElementById('expAll').addEventListener('click', function () {
      var recs = store.records();
      if (!recs.length) { ui.toast('没有可导出的记录', 'err'); return; }
      U.download('optlab-backup-' + Date.now() + '.json', JSON.stringify(recs, null, 2), 'application/json');
      ui.toast('已导出备份', 'ok');
    });
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.records = { render: renderRecords };
  root.OptLab.views.notes = { render: renderNotes, canLeave: canLeave, destroy: destroyNotes };
  root.OptLab.views.profile = { render: renderProfile };
})(typeof window !== 'undefined' ? window : globalThis);
