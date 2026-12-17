/* ============================================================
 * OptLab 教学版 —— 应用入口：哈希路由、导航、登录、AI 助教
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var ui = root.OptLab.ui;
  var store = root.OptLab.store;

  var NAV = [
    { hash: '#/home', label: '首页', match: ['home'] },
    { hash: '#/courses', label: '课程中心', match: ['courses', 'lab'] },
    { hash: '#/records', label: '实验记录', match: ['records'] },
    { hash: '#/notes', label: '实验笔记', match: ['notes'] },
    { hash: '#/guide', label: '使用说明', match: ['guide', 'about', 'tests'] }
  ];

  var currentView = null;
  var currentName = '';
  var lastHash = '';
  var releaseLab;

  /* ---------------- 路由 ---------------- */
  var LAB_TITLE = {
    range: '区间消去法', point: '导数法', unc2d: '多维无约束优化', constr: '约束优化 · 罚函数与 KKT',
    lp: '线性规划 · 单纯形法与两阶段法', svm: '支持向量机与 SMO', heur: '启发式算法 · 模拟退火与遗传算法',
    nn: '神经网络优化', pricing: '应用实践 · 定价与利润'
  };

  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, '');
    if (!raw) return { name: 'home', params: {} };
    var qs = '';
    var qi = raw.indexOf('?');
    if (qi >= 0) { qs = raw.slice(qi + 1); raw = raw.slice(0, qi); }
    var parts = raw.split('/').filter(Boolean);
    var params = {};
    qs.split('&').forEach(function (kv) {
      if (!kv) return;
      var p = kv.split('=');
      try { params[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); } catch (e) { /* 非法编码忽略 */ }
    });
    // #/lab/<id> 为工作台；#/lab/<id>/intro 为对应原理页
    if (parts[0] === 'lab') return { name: 'lab', lab: parts[1] || 'range', sub: parts[2] || '', params: params };
    return { name: parts[0] || 'home', params: params };
  }

  var VIEW_MAP = {
    home: 'home', courses: 'courses', records: 'records', notes: 'notes',
    profile: 'profile', guide: 'guide', about: 'about', tests: 'tests'
  };

  function notFound(viewEl, title, desc, back) {
    viewEl.innerHTML = '<div class="container page"><div class="empty" style="margin-top:40px"><h3>' + U.esc(title) + '</h3><p>' +
      U.esc(desc) + '</p><a class="btn btn-primary btn-sm" href="' + back + '">返回</a></div></div>';
    document.title = '页面不存在 · OptLab';
  }

  function route() {
    var r = parseHash();
    var viewEl = document.getElementById('view');
    var authMode = r.name;
    var auth = r.name === 'login' || r.name === 'register';
    if (auth) {
      history.replaceState(null, '', lastHash || '#/home');
      if (currentView) { openAuth(r.name); return; }
      r = parseHash();
    }
    if (currentView && currentView.canLeave && !currentView.canLeave()) {
      history.replaceState(null, '', lastHash);
      return;
    }
    lastHash = location.hash;
    if (releaseLab) { releaseLab(); releaseLab = null; }
    if (ai.open) App.closeAI();
    if (currentView && typeof currentView.destroy === 'function') {
      try { currentView.destroy(); } catch (e) { /* ignore */ }
    }
    currentView = null;
    // 切换页面时关闭残留的弹窗与移动端菜单
    var mr = document.getElementById('modalRoot');
    mr.querySelectorAll('.modal-back').forEach(function (back) { back.dismiss(); });
    closeMenu();
    window.scrollTo(0, 0);
    if (root.OptLab.assistant) root.OptLab.assistant.setContext(null, '', null);

    if (r.name === 'lab') {
      if (r.sub === 'intro') {
        currentView = root.OptLab.views.intro;
        currentName = 'intro';
        if (!currentView) { notFound(viewEl, '页面不存在', '链接可能有误。', '#/home'); return; }
        document.title = (LAB_TITLE[r.lab] || '实验') + ' · 原理 · OptLab';
        currentView.render(viewEl, { lab: r.lab });
        updateNav(r);
        return;
      }
      currentView = Object.prototype.hasOwnProperty.call(LAB_TITLE, r.lab) ? root.OptLab.views[r.lab] : null;
      currentName = r.lab;
      if (!currentView) {
        notFound(viewEl, '未找到该实验', '它可能还没有上线，先看看其他实验吧。', '#/courses');
        return;
      }
      document.title = (LAB_TITLE[r.lab] || '实验') + ' · OptLab';
      currentView.render(viewEl, r.params || {});
      releaseLab = ui.setupLab(viewEl.querySelector('.ctrl-panel'));
    } else {
      var key = VIEW_MAP[r.name];
      if (!key) { notFound(viewEl, '页面不存在', '地址 "' + r.name + '" 没有对应的页面，链接可能有误。', '#/home'); return; }
      currentView = root.OptLab.views[key];
      currentName = key;
      var titles = {
        home: '最优化实验室 · OptLab', courses: '课程中心 · OptLab', records: '实验记录 · OptLab',
        notes: '实验笔记 · OptLab', profile: '个人中心 · OptLab', guide: '使用说明 · OptLab',
        about: '关于项目 · OptLab', tests: '自检测试 · OptLab'
      };
      document.title = titles[key] || 'OptLab';
      currentView.render(viewEl, r.params || {});
    }
    updateNav(r);
    if (auth) openAuth(authMode);
  }

  function updateNav(r) {
    var group = r.name === 'lab' ? 'lab' : r.name;
    document.querySelectorAll('#nav a, #mobileMenu a').forEach(function (a) {
      var active = a.dataset.match.split(',').indexOf(group) >= 0;
      a.classList.toggle('active', active);
      if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function renderNav() {
    document.getElementById('nav').innerHTML = NAV.map(function (n) {
      return '<a href="' + n.hash + '" data-match="' + n.match.join(',') + '">' + n.label + '</a>';
    }).join('');
  }

  /* ---------------- 移动端菜单（≤760px 顶栏导航隐藏时的替代入口） ---------------- */
  var menuEl = null;
  function renderMobileMenu() {
    menuEl = document.getElementById('mobileMenu');
    menuEl.innerHTML = '<a href="#/home" data-match="home">首页</a>' +
      NAV.slice(1).map(function (n) {
        return '<a href="' + n.hash + '" data-match="' + n.match.join(',') + '">' + n.label + '</a>';
      }).join('') +
      '<a href="#/profile" data-match="profile">个人中心</a>' +
      '<button type="button" id="menuSettings">设置</button>';
    menuEl.querySelector('#menuSettings').addEventListener('click', function () { closeMenu(); openSettings(); });
    var toggle = document.getElementById('navToggle');
    toggle.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = menuEl.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.classList.toggle('active', open);
      if (open) menuEl.querySelector('a').focus();
    });
    menuEl.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
    document.addEventListener('click', function (e) {
      if (!menuEl.classList.contains('open')) return;
      if (e.target.closest('#mobileMenu') || e.target.closest('#navToggle')) return;
      closeMenu();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuEl.classList.contains('open')) { closeMenu(); toggle.focus(); } });
  }
  function closeMenu() {
    if (!menuEl) return;
    menuEl.classList.remove('open');
    var toggle = document.getElementById('navToggle');
    if (toggle) { toggle.setAttribute('aria-expanded', 'false'); toggle.classList.remove('active'); }
  }

  /* ---------------- 用户 ---------------- */
  function refreshUser() {
    var slot = document.getElementById('userSlot');
    var user = store.current();
    if (user) {
      slot.innerHTML = '<button class="user-chip" id="userChip" aria-label="个人中心">' +
        '<div class="avatar ' + (user.isGuest ? 'guest' : '') + '">' + U.esc((user.name || '访').slice(0, 1)) + '</div>' +
        '<span class="uname">' + U.esc(user.name) + '</span></button>';
      document.getElementById('userChip').addEventListener('click', function () { location.hash = '#/profile'; });
    } else {
      slot.innerHTML = '<button class="btn btn-ghost btn-sm" id="loginBtn" style="border-radius:999px;padding:6px 14px">登录</button>';
      document.getElementById('loginBtn').addEventListener('click', function () { openAuth('login'); });
    }
  }

  function openAuth(mode) {
    var tab = mode === 'register' ? 'register' : 'login';
    var m = ui.modal({
      title: '欢迎使用 OptLab',
      subtitle: '账号仅保存在本机浏览器，用于区分不同使用者的实验记录。',
      body: '<div class="tabs"><button data-tab="login"' + (tab === 'login' ? ' class="active"' : '') + '>登录</button>' +
        '<button data-tab="register"' + (tab === 'register' ? ' class="active"' : '') + '>注册</button></div>' +
        '<div id="authBody"></div>',
      footer: '<button class="btn btn-ghost btn-sm" data-guest>以访客身份继续</button>',
      onMount: function (modalEl, close) {
        var body = modalEl.querySelector('#authBody');
        function paint() {
          if (tab === 'login') {
            body.innerHTML =
              ui.field('邮箱或用户名', '<input class="input" id="acct" placeholder="you@example.com" autocomplete="username">') +
              ui.field('密码', '<input class="input" type="password" id="pw" autocomplete="current-password">') +
              '<button class="btn btn-primary btn-block" id="doLogin">登录</button>' +
              '<div class="tiny muted center mt-1">还没有账号？切换到「注册」。</div>';
          } else {
            body.innerHTML =
              ui.field('用户名', '<input class="input" id="rn" placeholder="至少 2 个字符">') +
              ui.field('邮箱', '<input class="input" id="re" placeholder="用于登录，不会发送邮件">') +
              ui.field('密码', '<input class="input" type="password" id="rp" autocomplete="new-password" aria-describedby="pwHint" placeholder="至少 6 位">') +
              ui.field('确认密码', '<input class="input" type="password" id="rp2" autocomplete="new-password">') +
              '<p id="pwHint" class="note-inline">本地账号仅使用教学演示级口令散列，请勿使用常用密码。</p>' +
              '<button class="btn btn-primary btn-block" id="doReg">创建账号</button>';
          }
          bind();
        }
        function bind() {
          if (tab === 'login') {
            var go = function () {
              var r = store.login(document.getElementById('acct').value, document.getElementById('pw').value);
              if (!r.ok) { ui.toast(r.error, 'err'); return; }
              afterAuth(close, r.user);
            };
            document.getElementById('doLogin').addEventListener('click', go);
            document.getElementById('pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
          } else {
            document.getElementById('rp2').addEventListener('keydown', function (e) {
              if (e.key === 'Enter') document.getElementById('doReg').click();
            });
            document.getElementById('doReg').addEventListener('click', function () {
              var pw = document.getElementById('rp').value;
              if (pw !== document.getElementById('rp2').value) { ui.toast('两次密码不一致', 'err'); return; }
              var r = store.register(document.getElementById('rn').value, document.getElementById('re').value, pw);
              if (!r.ok) { ui.toast(r.error, 'err'); return; }
              afterAuth(close, r.user);
              if (r.warning) ui.toast(r.warning, 'err');
            });
          }
        }
        modalEl.querySelectorAll('[data-tab]').forEach(function (b) {
          b.addEventListener('click', function () {
            tab = b.dataset.tab;
            modalEl.querySelectorAll('[data-tab]').forEach(function (x) { x.classList.toggle('active', x === b); });
            paint();
          });
        });
        modalEl.querySelector('[data-guest]').addEventListener('click', function () {
          var r = store.loginGuest();
          if (!r.ok) { ui.toast(r.error, 'err'); return; }
          afterAuth(close, r.user);
        });
        paint();
      }
    });
    return m;
  }

  function afterAuth(close, user) {
    refreshUser();
    close();
    ui.toast('欢迎，' + user.name, 'ok');
    if (['profile','records','notes','home'].includes(currentName)) route();
  }

  /* ---------------- 笔记草稿 ---------------- */
  function openNoteDraft(rec) {
    if (!rec) { ui.toast('请先保存实验记录', 'err'); return; }
    var draft = root.OptLab.note.build(rec);
    ui.modal({
      title: '生成实验笔记',
      subtitle: '基于本次实验的参数与指标自动生成，可编辑后保存。',
      wide: true,
      body: ui.field('笔记标题', '<input class="input" id="noteTitle" value="' + U.esc(draft.title) + '">') +
        '<div class="field"><label class="field-label"><span>正文（Markdown）</span><span class="hint">支持 # 标题 / 列表 / 表格</span></label>' +
        '<textarea class="textarea mono" id="noteContent" style="min-height:320px;font-size:12.5px">' + U.esc(draft.content) + '</textarea></div>' +
        '<div class="note-inline tiny">提示：保存后会新建一篇笔记，不会覆盖同一记录之前生成的笔记；生成后仍可在「实验笔记」中继续编辑，或导出为 .md 文件提交。</div>',
      footer: '<button class="btn btn-ghost" data-close>取消</button>' +
        '<button class="btn btn-soft" id="saveOnly">仅保存</button>' +
        '<button class="btn btn-primary" id="saveView">保存并查看</button>',
      onMount: function (modalEl, close) {
        var saved;
        function save() {
          saved = store.saveNote({
            title: document.getElementById('noteTitle').value || draft.title,
            content: document.getElementById('noteContent').value,
            labName: rec.labName,
            recordId: rec.id
          });
          if (!saved) { ui.toast(store.current() ? '笔记保存失败：本机存储不可用' : '请先登录后再保存笔记', 'err'); return false; }
          return true;
        }
        modalEl.querySelector('#saveOnly').addEventListener('click', function () {
          if (!save()) return;
          close(); ui.toast('笔记已保存', 'ok');
        });
        modalEl.querySelector('#saveView').addEventListener('click', function () {
          if (!save()) return;
          close(); ui.toast('笔记已保存', 'ok');
          location.hash = '#/notes?id=' + encodeURIComponent(saved.id);
        });
        modalEl.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
      }
    });
  }

  /* ---------------- AI 助教 ---------------- */
  var ai = { open: false, history: [] };

  function initAI() {
    var drawer = document.getElementById('aiDrawer');
    var body = document.getElementById('aiBody');
    var input = document.getElementById('aiInput');
    var sendBtn = document.getElementById('aiSend');

    function scrollBottom() { body.scrollTop = body.scrollHeight; }

    function bubble(role, html, actions) {
      var wrap = document.createElement('div');
      wrap.className = 'ai-msg ' + (role === 'user' ? 'user' : '');
      wrap.innerHTML = (role === 'user'
        ? '<div class="ai-avatar"><svg><use href="#i-user"/></svg></div>'
        : '<div class="ai-avatar"><svg><use href="#i-spark"/></svg></div>') +
        '<div class="ai-bubble">' + html + '</div>';
      if (actions && actions.length) {
        var box = document.createElement('div');
        box.className = 'ai-actions';
        actions.forEach(function (a) {
          var btn = document.createElement('button');
          btn.className = 'ai-act';
          btn.textContent = a.label;
          btn.addEventListener('click', function () {
            if (a.href) { location.hash = a.href; closeAI(); return; }
            if (a.sel) {
              closeAI();
              var ok = ui.highlight(a.sel);
              if (!ok) ui.toast('当前页面没有该控件', 'err');
              return;
            }
            if (a.ask) { send(a.ask); }
          });
          box.appendChild(btn);
        });
        wrap.querySelector('.ai-bubble').appendChild(box);
      }
      body.appendChild(wrap);
      scrollBottom();
    }

    function greet() {
      bubble('bot', '<p>你好，我是 OptLab 助教。可以问我算法原理、参数含义，也可以让我指给你看某个控件在哪里。</p>' +
        '<p class="ai-hint">回答来自平台内置的知识库，离线也能用。</p>');
      refreshChips();
    }

    function typing() {
      var d = document.createElement('div');
      d.className = 'ai-msg';
      d.id = 'aiTyping';
      d.innerHTML = '<div class="ai-avatar"><svg><use href="#i-spark"/></svg></div>' +
        '<div class="ai-bubble" style="color:var(--muted-2)">正在思考…</div>';
      body.appendChild(d);
      scrollBottom();
      return d;
    }

    function send(text) {
      text = (text || input.value || '').trim();
      if (!text) return;
      input.value = '';
      input.style.height = 'auto';
      bubble('user', U.esc(text).replace(/\n/g, '<br>'));
      ai.history.push({ role: 'user', content: text });

      var settings = store.getSettings();
      var useLLM = settings.llmEnabled && settings.llmKey;
      var t = typing();

      function done(html, actions, source) {
        if (t.parentNode) t.remove();
        bubble('bot', html, actions);
        ai.history.push({ role: 'assistant', content: html.replace(/<[^>]+>/g, '') });
        document.getElementById('aiFoot').textContent = source === 'llm'
          ? '回答来自已配置的大模型 · 请注意甄别'
          : '回答由本地知识库生成 · 可在设置中接入大模型';
      }

      if (useLLM) {
        root.OptLab.assistant.askLLM(text, settings, ai.history.slice(0, -1))
          .then(function (content) {
            done('<p>' + U.esc(content).replace(/\n/g, '<br>') + '</p>', [], 'llm');
          })
          .catch(function (err) {
            var local = root.OptLab.assistant.respond(text, root.OptLab.assistant.currentParams());
            done(local.html + '<p class="ai-hint">（大模型调用失败：' + U.esc(err.message) + '，已回退到本地知识库）</p>', local.actions, 'local');
          });
      } else {
        setTimeout(function () {
          var r = root.OptLab.assistant.respond(text, root.OptLab.assistant.currentParams());
          done(r.html, r.actions, 'local');
        }, 220);
      }
    }

    var mask = document.getElementById('aiMask');
    var opener;
    function openAI() {
      opener = document.activeElement;
      mask.hidden = false;
      drawer.inert = false;
      document.getElementById('aiToggle').setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
      ai.open = true;
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      if (!body.children.length) greet();
      else refreshChips();
      setAIContextLabel();
      input.focus({ preventScroll: true });
    }

    function refreshChips() {
      var chips = document.getElementById('aiChips');
      chips.innerHTML = root.OptLab.assistant.suggestions().map(function (s) {
        return '<button class="ai-chip">' + U.esc(s) + '</button>';
      }).join('');
      chips.querySelectorAll('.ai-chip').forEach(function (c) {
        c.addEventListener('click', function () { send(c.textContent); });
      });
    }

    function setAIContextLabel() {
      var ctx = root.OptLab.assistant.context();
      var el = document.getElementById('aiContext');
      if (el) el.textContent = ctx.name ? '当前：' + ctx.name : '本地知识库 · 可离线';
    }
    function closeAI() {
      ai.open = false;
      mask.hidden = true;
      drawer.inert = true;
      document.getElementById('aiToggle').setAttribute('aria-expanded', 'false');
      if (!document.querySelector('.modal')) document.body.style.overflow = '';
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
    }

    document.getElementById('aiToggle').addEventListener('click', function () {
      if (ai.open) closeAI(); else openAI();
    });
    mask.addEventListener('click', closeAI);
    drawer.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var first = document.getElementById('aiClose');
      if (e.shiftKey && e.target === first) { e.preventDefault(); sendBtn.focus(); }
      if (!e.shiftKey && e.target === sendBtn) { e.preventDefault(); first.focus(); }
    });
    document.getElementById('aiClose').addEventListener('click', closeAI);
    sendBtn.addEventListener('click', function () { send(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
    });
    input.addEventListener('input', function () {
      this.style.height = 'auto';
      this.style.height = Math.min(this.scrollHeight, 96) + 'px';
    });
    body.addEventListener('click', function (e) {
      var a = e.target.closest('[data-ask]');
      if (!a) return;
      e.preventDefault();
      send(a.getAttribute('data-ask'));
    });
    App.closeAI = closeAI;
    App.openAI = openAI;
    return { send: send, close: closeAI };
  }

  /* ---------------- 设置弹窗（大模型接入） ---------------- */
  function openSettings() {
    var s = store.getSettings();
    ui.modal({
      title: '设置',
      subtitle: 'AI 助教默认可离线使用；如需开放式问答，可接入兼容 OpenAI 协议的服务。',
      body: '<label class="switch" style="margin-bottom:14px"><input type="checkbox" id="llmOn"' + (s.llmEnabled ? ' checked' : '') + '>' +
        '<span class="track"></span><span>启用大模型回答</span></label>' +
        ui.field('接口地址', '<input class="input mono" id="llmBase" value="' + U.esc(s.llmBase) + '" placeholder="https://api.deepseek.com/v1">') +
        ui.field('模型名称', '<input class="input mono" id="llmModel" value="' + U.esc(s.llmModel) + '">') +
        ui.field('API Key', '<input class="input mono" id="llmKey" type="password" value="' + U.esc(s.llmKey) + '" placeholder="sk-...">') +
        '<div class="note-inline tiny">密钥仅保存在本机 localStorage。浏览器直接调用第三方接口可能受 CORS 限制，必要时请自建代理。</div>',
      footer: '<button class="btn btn-ghost" data-close>取消</button><button class="btn btn-primary" id="saveSettings">保存</button>',
      onMount: function (modalEl, close) {
        modalEl.querySelector('#saveSettings').addEventListener('click', function () {
          var saved = store.setSettings({
            llmEnabled: modalEl.querySelector('#llmOn').checked,
            llmBase: modalEl.querySelector('#llmBase').value.trim(),
            llmModel: modalEl.querySelector('#llmModel').value.trim(),
            llmKey: modalEl.querySelector('#llmKey').value.trim()
          });
          if (!saved) { ui.toast('设置保存失败：本机存储不可用', 'err'); return; }
          ui.toast('设置已保存', 'ok');
          close();
        });
        modalEl.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
      }
    });
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    // 全局错误兜底：避免某一处脚本异常导致整页空白
    window.addEventListener('error', function (e) {
      if (e && e.message) {
        var t = document.getElementById('toastRoot');
        if (t) {
          var d = document.createElement('div');
          d.className = 'toast err';
          d.textContent = '脚本异常：' + e.message;
          t.appendChild(d);
        }
        if (window.console) console.error('[OptLab]', e.message, e.filename + ':' + e.lineno);
      }
    });

    renderNav();
    renderMobileMenu();
    refreshUser();
    initAI();

    // 存储不可用（Safari 隐私模式、部分浏览器的 file:// 策略）时给出明确提示，而不是静默丢数据
    if (!store.available()) {
      var banner = document.createElement('div');
      banner.className = 'storage-banner';
      banner.setAttribute('role', 'alert');
      banner.innerHTML = '<svg><use href="#i-info"/></svg><span>当前浏览器限制了本地存储（常见于 Safari 隐私模式或 file:// 安全策略），账号、记录与笔记<b>不会保存</b>，仅本次打开有效。</span>';
      document.querySelector('.topbar').after(banner);
    }


    // 全局快捷键
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (e.key === 'Escape' && ai.open) { root.OptLab.app.closeAI(); return; }
      if (ai.open || document.querySelector('.modal') || e.altKey || e.ctrlKey || e.metaKey) return;
      // 焦点在可交互控件上时不劫持按键：按钮上的空格/回车应激活按钮本身
      var interactive = tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || tag === 'a' ||
        tag === 'summary' || e.target.isContentEditable;
      if (interactive) return;
      if (!currentName || !LAB_TITLE[currentName] || document.querySelector('#smoCtl.hidden')) return;
      if (e.code === 'Space') {
        var play = document.getElementById('btnPlay');
        if (play) { e.preventDefault(); play.click(); }
      } else if (e.key === 'ArrowRight') {
        var step = document.getElementById('btnStep');
        if (step && !step.disabled) { e.preventDefault(); step.click(); }
      } else if (e.key === 'ArrowLeft') {
        var prev = document.getElementById('btnPrev');
        if (prev && !prev.disabled) { e.preventDefault(); prev.click(); }
      }
    });

    window.addEventListener('hashchange', route);
    if (!location.hash) {
      try { history.replaceState(null, '', '#/home'); } catch (e) { location.hash = '#/home'; }
    }
    route();

    // 页脚设置入口
    var footer = document.querySelector('.footer');
    if (footer) {
      var link = document.createElement('a');
      link.href = '#';
      link.textContent = '设置';
      link.style.marginLeft = '8px';
      link.addEventListener('click', function (e) { e.preventDefault(); openSettings(); });
      footer.querySelector('.footer-inner div:last-child').appendChild(link);
    }
  }

  var App = {
    route: route,
    refreshUser: refreshUser,
    openAuth: openAuth,
    openNoteDraft: openNoteDraft,
    openSettings: openSettings,
    closeAI: function () {},
    openAI: function () {}
  };
  root.OptLab = root.OptLab || {};
  root.OptLab.app = App;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
