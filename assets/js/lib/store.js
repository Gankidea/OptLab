/* ============================================================
 * OptLab 教学版 —— 本地数据层
 * 账户、实验记录与笔记全部以 localStorage 本地持久化，无需后端与数据库，
 * 统一封装用户、实验记录、笔记与偏好设置，全部离线可用。
 * 每个用户独立保存实验档案，所有写入操作向调用方报告结果。
 * ============================================================ */
(function (root) {
  'use strict';

  function createStore(storage) {
    function backend() { return storage || root.localStorage; }
    var NS = 'optlab.v1.';
    var K = {
      users: NS + 'users',
      session: NS + 'session',
      records: NS + 'records',
      notes: NS + 'notes',
      settings: NS + 'settings'
    };

    function read(key, fallback) {
      try {
        var raw = backend().getItem(key);
        if (!raw) return fallback;
        var v = JSON.parse(raw);
        return v === null || v === undefined ? fallback : v;
      } catch (e) {
        return fallback;
      }
    }
    function write(key, value) {
      try {
        backend().setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    }
    function uid(prefix) {
      return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    /* ---------------- 口令散列（教学演示用，不可用于生产） ---------------- */
    function mix(str) {
      var h1 = 0x811c9dc5, h2 = 0x1000193;
      for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        h1 ^= c; h1 = Math.imul(h1, 16777619) >>> 0;
        h2 = (Math.imul(h2 ^ c, 2246822519) + 0x9e3779b9) >>> 0;
      }
      return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
    }
    function hashPassword(pw, salt) {
      var acc = salt + '|' + pw;
      for (var i = 0; i < 600; i++) acc = mix(acc + i);
      return acc;
    }

    /** 存储是否可用：Safari 隐私模式等场景下访问 localStorage 会抛异常 */
    var storageOK = null;
    function available() {
      if (storageOK !== null) return storageOK;
      try {
        backend().setItem('__optlab_probe__', '1');
        backend().removeItem('__optlab_probe__');
        storageOK = true;
      } catch (e) {
        storageOK = false;
      }
      return storageOK;
    }

    function users() { return read(K.users, []); }
    function saveUsers(list) { return write(K.users, list); }

    function current() {
      var s = read(K.session, null);
      if (!s) return null;
      if (s.isGuest) return { id: 'guest', name: '访客', email: 'guest@local', isGuest: true };
      var u = users().filter(function (x) { return x.id === s.id; })[0];
      return u || null;
    }

    function register(name, email, password) {
      name = (name || '').trim();
      email = (email || '').trim().toLowerCase();
      if (name.length < 2) return { ok: false, error: '用户名至少 2 个字符' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: '邮箱格式不正确' };
      if ((password || '').length < 6) return { ok: false, error: '密码至少 6 位' };
      var list = users();
      if (list.some(function (u) { return u.email === email; })) return { ok: false, error: '该邮箱已注册' };
      var salt = Math.random().toString(36).slice(2, 10);
      var user = {
        id: uid('u'), name: name, email: email, salt: salt,
        pass: hashPassword(password, salt), createdAt: new Date().toISOString(), role: 'student'
      };
      var before = current();
      list.push(user);
      if (!saveUsers(list)) return { ok: false, error: '本机存储不可用，无法创建账号' };
      if (!write(K.session, { id: user.id })) {
        saveUsers(list.slice(0, -1));
        return { ok: false, error: '本机存储不可用，无法保持登录状态' };
      }
      // 访客升级为正式账号：把访客期间的记录与笔记迁到新账号
      if (before && before.isGuest && !migrateGuestData(user.id, user.name)) {
        return { ok: true, user: user, warning: '账号已创建，部分资料仍在访客账号中，请检查本机存储空间。' };
      }
      return { ok: true, user: user };
    }

    function migrateGuestData(newId, newName) {
      var recordsOK = write(K.records, allRecords().map(function (r) {
        if (r.userId === 'guest') { r.userId = newId; r.userName = newName; r.migratedFrom = 'guest'; }
        return r;
      }));
      var notesOK = write(K.notes, allNotes().map(function (n) {
        if (n.userId === 'guest') { n.userId = newId; }
        return n;
      }));
      return recordsOK && notesOK;
    }

    function login(account, password) {
      account = (account || '').trim().toLowerCase();
      var list = users();
      var u = list.filter(function (x) {
        return x.email === account || (typeof x.name === 'string' && x.name.toLowerCase() === account);
      })[0];
      if (!u) return { ok: false, error: '账号不存在' };
      if (hashPassword(password || '', u.salt) !== u.pass) return { ok: false, error: '密码不正确' };
      if (!write(K.session, { id: u.id })) return { ok: false, error: '本机存储不可用，无法登录' };
      return { ok: true, user: u };
    }

    function loginGuest() {
      if (!write(K.session, { id: 'guest', isGuest: true })) return { ok: false, error: '本机存储不可用，无法以访客身份登录' };
      return { ok: true, user: current() };
    }

    function logout() {
      try { backend().removeItem(K.session); return true; } catch (e) { return false; }
    }

    function updateProfile(name) {
      var cur = current();
      if (!cur || cur.isGuest) return { ok: false, error: '访客账号不可修改资料' };
      name = (name || '').trim();
      if (name.length < 2) return { ok: false, error: '用户名至少 2 个字符' };
      var list = users();
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === cur.id) { list[i].name = name; }
      }
      if (!saveUsers(list)) return { ok: false, error: '保存失败：本机存储不可用' };
      return { ok: true };
    }

    function changePassword(oldPw, newPw) {
      var cur = current();
      if (!cur || cur.isGuest) return { ok: false, error: '访客账号不可修改密码' };
      if ((newPw || '').length < 6) return { ok: false, error: '新密码至少 6 位' };
      var list = users();
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === cur.id) {
          if (hashPassword(oldPw || '', list[i].salt) !== list[i].pass) return { ok: false, error: '原密码不正确' };
          list[i].pass = hashPassword(newPw, list[i].salt);
        }
      }
      if (!saveUsers(list)) return { ok: false, error: '保存失败：本机存储不可用' };
      return { ok: true };
    }

    /* ---------------- 实验记录 ---------------- */
    var MAX_RECORDS_PER_USER = 200;
    function allRecords() { return read(K.records, []); }

    /**
     * 把参数对象转成键序固定的结构，供 JSON.stringify 比较使用。
     * 直接用 JSON.stringify 会因为键的书写顺序不同而判定为不同实验，
     * 同一实验从不同入口进入时会产生重复记录；数组顺序有语义，保持原样。
     */
    function stableParams(value) {
      if (Array.isArray(value)) return value.map(stableParams);
      if (value && typeof value === 'object') {
        var out = {};
        Object.keys(value).sort().forEach(function (k) { out[k] = stableParams(value[k]); });
        return out;
      }
      return value;
    }

    /** 两条记录是否"同一实验、同一组参数"：保存时据此去重 */
    function sameExperiment(a, b) {
      return a.lab === b.lab && a.method === b.method &&
        JSON.stringify(stableParams(a.params || {})) === JSON.stringify(stableParams(b.params || {}));
    }

    /**
     * 新增记录。
     * @returns 新记录；同参数记录已存在时返回已有记录（不新增，existed=true）；
     *          未登录或写入失败时返回 null，由调用方提示。
     */
    function addRecord(rec) {
      var cur = current();
      if (!cur) return null;
      var list = allRecords();
      var item = {
        id: uid('rec'),
        userId: cur.id,
        userName: cur.name,
        createdAt: new Date().toISOString(),
        title: rec.title || '未命名实验',
        lab: rec.lab || '',
        labName: rec.labName || '',
        method: rec.method || '',
        params: rec.params || {},
        metrics: rec.metrics || {},
        summary: rec.summary || '',
        series: rec.series || null
      };
      var dup = list.filter(function (r) { return r.userId === cur.id && sameExperiment(r, item); })[0];
      if (dup) { dup.existed = true; return dup; }

      list.unshift(item);
      // 每个用户最多保留 200 条，避免 localStorage 溢出；截断只作用于本人记录
      var mine = list.filter(function (r) { return r.userId === cur.id; });
      if (mine.length > MAX_RECORDS_PER_USER) {
        var seen = 0;
        list = list.filter(function (r) {
          if (r.userId !== cur.id) return true;
          return seen++ < MAX_RECORDS_PER_USER;
        });
      }
      if (!write(K.records, list)) return null;
      return item;
    }

    function isObject(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function validRecord(r) {
      if (!isObject(r) || !['range', 'point', 'unc2d', 'constr', 'lp', 'svm', 'heur', 'nn', 'pricing'].includes(r.lab)) return false;
      if (typeof r.title !== 'string' || !r.title.trim()) return false;
      if (r.id !== undefined && (typeof r.id !== 'string' || !r.id.trim())) return false;
      if (r.createdAt !== undefined && (typeof r.createdAt !== 'string' || !Number.isFinite(Date.parse(r.createdAt)))) return false;
      if (['labName', 'method', 'summary'].some(function (k) { return r[k] !== undefined && typeof r[k] !== 'string'; })) return false;
      if (['params', 'metrics', 'series'].some(function (k) { return r[k] != null && !isObject(r[k]); })) return false;
      var metrics = r.metrics || {};
      return Object.keys(metrics).every(function (k) {
        var v = metrics[k];
        if (k === 'status') return typeof v === 'string';
        if (k === 'converged') return typeof v === 'boolean';
        if (k === 'solution') return v === null || (Array.isArray(v) && v.every(Number.isFinite));
        if (k === 'lambda') return Array.isArray(v) && v.every(Number.isFinite);
        return v === null || Number.isFinite(v);
      });
    }

    /** 同时接受详情页的单条记录和列表备份。已有记录优先，导入不会挤掉当前账号的数据。 */
    function importRecords(arr) {
      var cur = current();
      if (!cur) return { ok: false, error: '请先登录' };
      if (isObject(arr)) arr = [arr];
      if (!Array.isArray(arr)) return { ok: false, error: '文件格式不正确：应为单条记录或记录数组' };
      var list = allRecords();
      var mine = list.filter(function (r) { return r.userId === cur.id; });
      var existing = new Set(mine.map(function (r) { return r.id; }));
      var incoming = [], limited = 0;
      var now = new Date().toISOString();
      arr.forEach(function (r) {
        if (!validRecord(r) || existing.has(r.id)) return;
        var id = r.id || uid('rec');
        existing.add(id);
        if (mine.length + incoming.length >= MAX_RECORDS_PER_USER) { limited++; return; }
        incoming.push({
          id: id, userId: cur.id, userName: cur.name, createdAt: r.createdAt || now,
          title: r.title, lab: r.lab, labName: r.labName || '', method: r.method || '',
          params: r.params || {}, metrics: r.metrics || {}, summary: r.summary || '', series: r.series || null
        });
      });
      if (incoming.length) {
        var merged = incoming.concat(mine).sort(function (a, b) { return Date.parse(b.createdAt) - Date.parse(a.createdAt); });
        var others = list.filter(function (r) { return r.userId !== cur.id; });
        if (!write(K.records, merged.concat(others))) return { ok: false, error: '写入失败：本机存储不可用' };
      }
      return { ok: true, added: incoming.length, skipped: arr.length - incoming.length, limited: limited };
    }

    function recordsOfCurrent() {
      var cur = current();
      if (!cur) return [];
      return allRecords().filter(function (r) { return r.userId === cur.id; });
    }

    function removeRecord(id) {
      var cur = current();
      return !!cur && write(K.records, allRecords().filter(function (r) { return r.userId !== cur.id || r.id !== id; }));
    }

    function clearRecords() {
      var cur = current();
      if (!cur) return false;
      return write(K.records, allRecords().filter(function (r) { return r.userId !== cur.id; }));
    }

    function toCSV(records) {
      var head = ['记录ID', '实验名称', '实验模块', '算法', '创建时间', '参数', '关键指标'];
      var rows = records.map(function (r) {
        return [
          r.id, r.title, r.labName, r.method,
          new Date(r.createdAt).toLocaleString('zh-CN'),
          JSON.stringify(r.params), JSON.stringify(r.metrics)
        ];
      });
      return [head].concat(rows).map(function (cols) {
        return cols.map(function (c) {
          var s = String(c === undefined || c === null ? '' : c);
          if (/^\s*[=+\-@]/.test(s)) s = "'" + s;
          return '"' + s.replace(/"/g, '""') + '"';
        }).join(',');
      }).join('\r\n');
    }

    /* ---------------- 笔记 ---------------- */
    function allNotes() { return read(K.notes, []); }
    function notesOfCurrent() {
      var cur = current();
      if (!cur) return [];
      return allNotes().filter(function (n) { return n.userId === cur.id; });
    }
    /**
     * 保存笔记。仅传入已有笔记 id 时更新，来自同一记录的新笔记分别保存。
     * @returns 保存后的笔记；未登录或写入失败返回 null
     */
    function saveNote(note) {
      var cur = current();
      if (!cur) return null;
      var list = allNotes();
      var id = note.id || null;
      var item = {
        id: id || uid('note'),
        userId: cur.id,
        title: note.title || '实验笔记',
        labName: note.labName || '',
        content: note.content || '',
        recordId: note.recordId || null,
        createdAt: note.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      var idx = list.findIndex(function (n) { return n.id === item.id && n.userId === cur.id; });
      if (id && idx < 0) return null;
      if (idx >= 0) list[idx] = item; else list.unshift(item);
      if (!write(K.notes, list)) return null;
      return item;
    }
    function removeNote(id) {
      var cur = current();
      return !!cur && write(K.notes, allNotes().filter(function (n) { return n.userId !== cur.id || n.id !== id; }));
    }

    /* ---------------- 设置 ---------------- */
    var DEFAULT_SETTINGS = {
      llmEnabled: false,
      llmBase: 'https://api.deepseek.com/v1',
      llmKey: '',
      llmModel: 'deepseek-chat'
    };
    function getSettings() {
      return Object.assign({}, DEFAULT_SETTINGS, read(K.settings, {}));
    }
    function setSettings(patch) {
      var s = Object.assign({}, getSettings(), patch || {});
      if (!write(K.settings, s)) return null;
      return s;
    }

    function stats() {
      var recs = recordsOfCurrent();
      var byLab = {};
      recs.forEach(function (r) { byLab[r.lab] = (byLab[r.lab] || 0) + 1; });
      return {
        records: recs.length,
        notes: notesOfCurrent().length,
        byLab: byLab
      };
    }

    return {
      available: available,
      current: current,
      register: register,
      login: login,
      loginGuest: loginGuest,
      logout: logout,
      updateProfile: updateProfile,
      changePassword: changePassword,
      addRecord: addRecord,
      records: recordsOfCurrent,
      allRecords: allRecords,
      importRecords: importRecords,
      removeRecord: removeRecord,
      clearRecords: clearRecords,
      toCSV: toCSV,
      notes: notesOfCurrent,
      saveNote: saveNote,
      removeNote: removeNote,
      getSettings: getSettings,
      setSettings: setSettings,
      stats: stats,
      uid: uid
    };
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.store = createStore();
  root.OptLab.createStore = createStore;
})(typeof window !== 'undefined' ? window : globalThis);
