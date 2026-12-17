/* ============================================================
 * 视图：使用说明 / 自检测试
 * ============================================================ */
(function (root) {
  'use strict';
  var U = root.OptLab.util;
  var ui = root.OptLab.ui;

  function layoutSvg() {
    return '<svg viewBox="0 0 820 300" style="width:100%;height:auto" role="img" aria-label="界面结构示意">' +
      '<rect x="1" y="1" width="818" height="298" rx="12" fill="#fbf9f6" stroke="#e4dfd4"/>' +
      '<rect x="1" y="1" width="818" height="34" rx="12" fill="#fff" stroke="#e4dfd4"/>' +
      '<rect x="20" y="12" width="60" height="12" rx="3" fill="#1c1b19" opacity=".75"/>' +
      '<rect x="300" y="13" width="34" height="10" rx="3" fill="#d5cec0"/>' +
      '<rect x="344" y="13" width="34" height="10" rx="3" fill="#d5cec0"/>' +
      '<rect x="388" y="13" width="34" height="10" rx="3" fill="#d5cec0"/>' +
      '<rect x="700" y="9" width="96" height="18" rx="9" fill="#fdf0e8" stroke="#e9bda6"/>' +
      // 左栏
      '<rect x="18" y="52" width="204" height="188" rx="9" fill="#fff" stroke="#e4dfd4"/>' +
      '<rect x="32" y="66" width="60" height="8" rx="3" fill="#c2410c" opacity=".7"/>' +
      '<rect x="32" y="86" width="176" height="18" rx="4" fill="#f2ede5"/>' +
      '<rect x="32" y="112" width="84" height="16" rx="4" fill="#f2ede5"/>' +
      '<rect x="124" y="112" width="84" height="16" rx="4" fill="#f2ede5"/>' +
      '<rect x="32" y="140" width="176" height="26" rx="6" fill="#c2410c" opacity=".85"/>' +
      '<rect x="32" y="178" width="52" height="20" rx="5" fill="#f2ede5"/>' +
      '<rect x="90" y="178" width="56" height="20" rx="5" fill="#f2ede5"/>' +
      '<rect x="152" y="178" width="56" height="20" rx="5" fill="#f2ede5"/>' +
      // 主区
      '<rect x="236" y="52" width="566" height="122" rx="9" fill="#fff" stroke="#e4dfd4"/>' +
      '<path d="M262 152 C 320 60, 380 60, 430 120 S 540 168, 600 96 S 720 70, 776 118" fill="none" stroke="#0f6b63" stroke-width="2.2"/>' +
      '<rect x="360" y="60" width="160" height="106" fill="#c2410c" opacity=".07"/>' +
      '<line x1="360" y1="60" x2="360" y2="166" stroke="#c2410c" stroke-dasharray="3 3"/>' +
      '<line x1="520" y1="60" x2="520" y2="166" stroke="#c2410c" stroke-dasharray="3 3"/>' +
      '<circle cx="410" cy="86" r="4" fill="#fff" stroke="#b7791f" stroke-width="2"/>' +
      '<circle cx="470" cy="96" r="4" fill="#fff" stroke="#b7791f" stroke-width="2"/>' +
      '<rect x="236" y="186" width="276" height="90" rx="9" fill="#fff" stroke="#e4dfd4"/>' +
      '<rect x="250" y="198" width="46" height="6" rx="3" fill="#d5cec0"/>' +
      '<rect x="250" y="212" width="248" height="1" fill="#eee9e0"/>' +
      '<rect x="250" y="222" width="248" height="1" fill="#eee9e0"/>' +
      '<rect x="250" y="232" width="248" height="1" fill="#eee9e0"/>' +
      '<rect x="250" y="242" width="248" height="1" fill="#eee9e0"/>' +
      '<rect x="250" y="252" width="248" height="1" fill="#eee9e0"/>' +
      '<rect x="526" y="186" width="276" height="90" rx="9" fill="#fff" stroke="#e4dfd4"/>' +
      '<polyline points="546,258 590,240 634,246 678,220 722,228 766,204" fill="none" stroke="#c2410c" stroke-width="2"/>' +
      // 标注
      '<g font-family="ui-sans-serif, system-ui" font-size="11" font-weight="700">' +
      '<circle cx="14" cy="44" r="9" fill="#1c1b19"/><text x="14" y="48" fill="#fff" text-anchor="middle">1</text>' +
      '<circle cx="230" cy="44" r="9" fill="#1c1b19"/><text x="230" y="48" fill="#fff" text-anchor="middle">2</text>' +
      '<circle cx="230" cy="180" r="9" fill="#1c1b19"/><text x="230" y="184" fill="#fff" text-anchor="middle">3</text>' +
      '<circle cx="806" cy="18" r="9" fill="#1c1b19"/><text x="806" y="22" fill="#fff" text-anchor="middle">4</text>' +
      '</g></svg>';
  }

  function renderGuide(el) {
    el.innerHTML = '<div class="container page" style="max-width:960px">' +
      '<div class="crumbs"><a href="#/home">首页</a> / 使用说明</div>' +
      '<h1>使用说明</h1>' +
      '<p class="muted" style="max-width:660px;margin-top:8px">平台不需要注册即可试用。建议按"先跑示例、再改参数、最后做对比"的顺序使用，每个实验都内置了可直接运行的参数。</p>' +

      '<div class="section" style="padding:28px 0 10px"><div class="section-kicker">Step by step</div>' +
      '<h2>三步完成一次实验</h2>' +
      '<div class="flow mt-2">' +
      '<div class="flow-step"><div class="flow-dot">01</div><h4>选实验</h4><p>从课程中心进入任一工作台，示例数据已就绪。</p></div>' +
      '<div class="flow-step"><div class="flow-dot">02</div><h4>调参数</h4><p>修改函数、区间、学习率等，点击「应用参数」重新求解。</p></div>' +
      '<div class="flow-step"><div class="flow-dot">03</div><h4>看过程</h4><p>单步或播放，图形与迭代表同步高亮当前状态。</p></div>' +
      '<div class="flow-step"><div class="flow-dot">04</div><h4>存结论</h4><p>「保存记录」留档，「AI 总结」生成可编辑笔记。</p></div>' +
      '</div></div>' +

      '<div class="section" style="padding:26px 0 10px"><div class="section-kicker">Interface</div>' +
      '<h2>界面分为四个区域</h2>' +
      '<div class="panel mt-2" style="padding:14px">' + layoutSvg() + '</div>' +
      '<div class="split-2 even mt-2">' +
      '<div class="note-inline"><b>① 参数区</b><br>所有可调项集中于此。让 AI 助教"指给你看"时，对应控件会高亮闪烁。</div>' +
      '<div class="note-inline"><b>② 可视化区</b><br>函数曲线、可行域、决策边界。区间消去主图与各折线图悬停可查看数值；核技巧三维视图可拖动旋转、滚轮缩放。</div>' +
      '<div class="note-inline"><b>③ 迭代表</b><br>每行对应一次迭代，点击任意行可跳转到该状态。</div>' +
      '<div class="note-inline"><b>④ AI 助教</b><br>即顶栏右侧的按钮，点开后以抽屉形式出现，可提问原理，也可让它高亮控件位置。</div>' +
      '</div></div>' +

      '<div class="section" style="padding:26px 0 10px"><div class="section-kicker">Labs</div>' +
      '<h2>各实验的操作要点</h2>' +
      '<div class="table-wrap mt-2" style="max-height:none"><table class="data-table">' +
      '<thead><tr><th style="text-align:left">实验</th><th style="text-align:left">建议先做什么</th><th style="text-align:left">重点观察</th></tr></thead><tbody>' +
      '<tr><td class="txt"><b>区间消去法</b></td><td class="txt">先读原理页；保持默认的 (x−2)²+1 与 [0,5]，精度取 1e−4，点「播放」</td><td class="txt">区间每一步缩短为原来的 0.618；迭代次数与 ε 的对数关系；函数非单峰时结果区的提示</td></tr>' +
      '<tr><td class="txt"><b>导数法</b></td><td class="txt">先把学习率设为 0.2 观察收敛，再改成 1.2 看震荡</td><td class="txt">梯度下降的振荡、牛顿法的一步到位、割线法的折中</td></tr>' +
      '<tr><td class="txt"><b>多维无约束优化</b></td><td class="txt">用相同起点比较最速下降和共轭梯度</td><td class="txt">等高线上的路径和梯度范数</td></tr>' +
      '<tr><td class="txt"><b>约束优化</b></td><td class="txt">先运行圆约束算例，再检验已知最优点</td><td class="txt">违反量、乘子和四条 KKT 条件</td></tr>' +
      '<tr><td class="txt"><b>启发式算法</b></td><td class="txt">固定种子，分别运行模拟退火和遗传算法</td><td class="txt">按求值次数比较两法的历史最优值</td></tr>' +
      '<tr><td class="txt"><b>单纯形法</b></td><td class="txt">用默认的三个 ≤ 约束求解，再切到两阶段示例</td><td class="txt">检验数的符号、θ 比值、主元位置与可行域顶点的对应</td></tr>' +
      '<tr><td class="txt"><b>SMO</b></td><td class="txt">默认线性可分数据训练完成后，把 C 改为 0.1 / 10 对比（改动即时重训）；也可上传自己的 CSV</td><td class="txt">支持向量被圈出、边界随乘子更新移动、核函数改变边界形状；未收敛时的提示</td></tr>' +
      '<tr><td class="txt"><b>神经网络</b></td><td class="txt">保持四种优化器同时训练，比较损失曲线</td><td class="txt">比较不同优化器的初期下降速度和最终损失</td></tr>' +
      '<tr><td class="txt"><b>定价实践</b></td><td class="txt">把成本从 6 改为 10，重新拟合并求解</td><td class="txt">比较搜索价格与解析解，留意区间边界。</td></tr>' +
      '</tbody></table></div>' +
      '<p class="tiny muted">桌面端在参数区内滚动，底部按钮用于求解与回放；窄屏点「展开参数」后调整。迭代表可用上下键换行。</p>' +
      '<p class="tiny muted">提示：改变参数后如果看到红色错误提示，通常是不满足定义域或区间条件，按提示调整即可。</p></div>' +

      '<div class="split-2 even mt-2">' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>键盘快捷键</div></div>' +
      '<table class="data-table"><tbody>' +
      '<tr><td class="txt">空格</td><td class="txt">播放 / 暂停当前实验（焦点在输入框或按钮上时按原有方式工作）</td></tr>' +
      '<tr><td class="txt">→</td><td class="txt">单步前进</td></tr>' +
      '<tr><td class="txt">←</td><td class="txt">后退一步</td></tr>' +
      '<tr><td class="txt">Esc</td><td class="txt">关闭弹窗或 AI 侧栏</td></tr>' +
      '</tbody></table></div>' +
      '<div class="panel"><div class="panel-head"><div class="panel-title"><span class="mark"></span>数据与隐私</div></div>' +
      '<p class="small">实验计算在浏览器内完成。启用在线助教后，提问和相关对话会发送到你配置的接口。</p>' +
      '<p class="small">账号、实验记录与笔记保存在 <code>localStorage</code>；清除浏览器站点数据会一并清除，重要结果请及时导出。</p>' +
      '<p class="small" style="margin-bottom:0">「AI 助教」默认使用内置知识库；若在设置中填写 API Key，则会直接调用你指定的大模型接口。</p>' +
      '</div></div>' +

      '<div class="panel mt-2"><div class="panel-head"><div class="panel-title"><span class="mark"></span>运行与封装</div></div>' +
      '<p class="small">本项目为纯静态站点，不含构建步骤，也不依赖后端：</p>' +
      '<ul style="font-size:12.8px">' +
      '<li><b>直接打开</b>：双击 <code>index.html</code>，用 Chrome / Edge 打开即可（推荐；Safari / Firefox 亦可，隐私模式下数据不保存）。</li>' +
      '<li><b>本地服务器</b>：在本目录执行 <code>python3 -m http.server 8000</code>，访问 <code>http://localhost:8000</code>。</li>' +
      '<li><b>浏览器外壳</b>：将整个目录作为资源打包进 Android WebView、Electron 或 Tauri，入口指向 <code>index.html</code> 即可；路由使用 hash，刷新不会 404。</li>' +
      '</ul>' +
      '<p class="tiny muted" style="margin-bottom:0">注意：若使用 <code>file://</code> 直接打开，个别浏览器（如 Safari 的严格隐私模式）会限制 localStorage，此时账号功能可能退化为仅当前会话有效。</p>' +
      '</div>' +

      '<div class="panel mt-2"><div class="panel-head"><div class="panel-title"><span class="mark"></span>常见问题</div></div>' +
      '<div class="faq">' +
      [
        ['为什么点「应用参数」没有反应？', '请检查输入框下方是否出现红色错误提示。常见原因是区间不满足 a &lt; b、精度非正，或函数表达式语法有误。'],
        ['为什么牛顿法提示「算法失效」？', '当 f″(x) 接近 0 时（例如线性函数或拐点附近），牛顿方向无定义。换一个初始点，或改用梯度下降 / 割线法。'],
        ['单纯形法显示「无界」是什么意思？', '入基列的所有系数都 ≤ 0，说明目标函数可以沿该方向无限增大（或减小），通常是缺少约束或约束方向写反。'],
        ['实验记录会同步到其他设备吗？', '不会。数据保存在本机浏览器，如需迁移请在记录页「导出 JSON」，再到另一台设备「导入 JSON」，导入时按记录 id 去重。'],
        ['为什么保存记录时提示我登录？', '记录按账号区分并保存在本机浏览器。未登录时保存的记录没有归属，会读不到，所以会先引导你登录或以访客身份继续。'],
        ['Safari 隐私模式下记录不见了？', '部分浏览器在隐私模式或 file:// 下会限制 localStorage，此时页面顶部会出现"数据不会保存"的提示。换用 Chrome / Edge 或关闭隐私模式即可。'],
        ['AI 助教能回答任意问题吗？', '默认只覆盖平台内置的 30 个知识点，并结合当前实验的参数给出提示。如需开放式问答，可在设置中接入兼容 OpenAI 协议的大模型。']
      ].map(function (q) {
        return '<details style="border-bottom:1px solid var(--line);padding:10px 0">' +
          '<summary style="cursor:pointer;font-weight:600;font-size:13px">' + q[0] + '</summary>' +
          '<p style="margin:8px 0 0;font-size:12.5px;color:var(--muted)">' + q[1] + '</p></details>';
      }).join('') +
      '</div></div>' +

      '<div class="flex gap-10 mt-3"><a class="btn btn-primary" href="#/courses">开始实验</a>' +
      '<a class="btn btn-ghost" href="#/tests">运行自检测试</a></div>' +
      '</div>';
  }

  /* ---------------- 自检测试 ---------------- */
  function renderTests(el) {
    el.innerHTML = '<div class="container page" style="max-width:1000px">' +
      '<div class="flex-between wrap gap-10">' +
      '<div><div class="crumbs"><a href="#/home">首页</a> / 自检测试</div>' +
      '<h1>算法自检测试</h1>' +
      '<p class="muted" style="margin-top:6px;font-size:13px">对表达式解析、四类算法与可复现性进行断言检查。构建 <span class="mono">' +
      U.esc(root.OPTLAB_BUILD || '未标注') + '</span></p></div>' +
      '<button class="btn btn-primary" id="rerun"><svg><use href="#i-reset"/></svg>重新运行</button></div>' +
      '<div id="testSummary" class="mt-2"></div>' +
      '<div id="testBody" class="mt-2"></div>' +
      '<div class="note-inline mt-2">同一套用例也可在命令行执行：<code>node tests/run-tests.js</code>，便于持续集成。</div>' +
      '</div>';

    // 自检页依赖的关键接口：缺少任何一个都说明有脚本被缓存成了旧版本
    var REQUIRED = ['constrSolve', 'kktCheck', 'saSolve', 'gaSolve', 'metropolisAccept'];

    function staleBanner() {
      var algo = root.OptLab.algo || {};
      var missing = REQUIRED.filter(function (k) { return typeof algo[k] !== 'function'; });
      if (!missing.length) return '';
      return '<div class="note-inline" style="margin-bottom:12px;border-color:#e3b4a8;background:#fdf1ed;color:#9a3412">' +
        '<b>脚本版本不一致：</b>当前页面缺少 <code>' + missing.join('</code>、<code>') + '</code>，' +
        '说明有 JS 文件被浏览器缓存成了旧版本，下面的失败项多半由此而来。' +
        '请按 <b>Ctrl+F5</b> 强制刷新后重新运行（本地打开时也可在地址后加 <code>?v=</code> 再回车）。</div>';
    }

    function copyText(t) {
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = t;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        ui.toast(ok ? '失败清单已复制' : '复制失败，请手动截图', ok ? 'ok' : 'err');
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { ui.toast('失败清单已复制', 'ok'); }, fallback);
      } else fallback();
    }

    function runAll() {
      var body = document.getElementById('testBody');
      var sum = document.getElementById('testSummary');
      sum.innerHTML = '<div class="panel"><div class="flex gap-10" style="align-items:center"><div class="spinner"></div><span class="small muted">正在运行测试…</span></div></div>';
      body.innerHTML = '';
      setTimeout(function () {
        var results = root.OptLab.testSuite.run({ expr: root.OptLab.expr, algo: root.OptLab.algo, util: root.OptLab.util });
        var fails = results.filter(function (r) { return !r.pass; });
        var pass = results.length - fails.length;
        var total = results.length;
        var ms = results.reduce(function (s, r) { return s + r.ms; }, 0);
        sum.innerHTML = staleBanner() +
          '<div class="panel" style="display:flex;gap:22px;align-items:center;flex-wrap:wrap">' +
          '<div><div class="kpi-label">通过</div><div class="kpi-value" style="color:' + (pass === total ? 'var(--ok)' : 'var(--danger)') + '">' + pass + ' / ' + total + '</div></div>' +
          '<div style="flex:1;min-width:200px">' +
          '<div style="height:8px;border-radius:99px;background:var(--paper-2);overflow:hidden">' +
          '<div style="height:100%;width:' + (pass / total * 100) + '%;background:' + (pass === total ? 'var(--ok)' : 'var(--danger)') + '"></div></div>' +
          '<div class="tiny muted" style="margin-top:6px">总耗时 ' + ms.toFixed(1) + ' ms　' +
          (pass === total ? '全部用例通过，算法实现与理论预期一致。' : '存在 ' + fails.length + ' 条失败用例，请查看下表定位问题。') + '</div></div>' +
          (fails.length ? '<button class="btn btn-ghost btn-xs" id="copyFails">复制失败清单</button>' : '') +
          '<span class="badge ' + (pass === total ? 'ok' : 'bad') + '">' + (pass === total ? 'PASS' : 'FAIL') + '</span></div>';

        var cf = document.getElementById('copyFails');
        if (cf) cf.addEventListener('click', function () {
          copyText(fails.map(function (r) { return r.group + ' | ' + r.name + ' | ' + (r.detail || ''); }).join('\n'));
        });


        var groups = {};
        results.forEach(function (r) { (groups[r.group] = groups[r.group] || []).push(r); });
        body.innerHTML = Object.keys(groups).map(function (gname) {
          var rows = groups[gname].map(function (r) {
            return '<tr><td class="txt" style="width:38px">' + (r.pass ? '<span class="badge ok">✓</span>' : '<span class="badge bad">✕</span>') + '</td>' +
              '<td class="txt" style="font-family:var(--font);font-size:12.5px">' + U.esc(r.name) + '</td>' +
              '<td class="txt" style="font-family:var(--font);font-size:11.5px;color:var(--muted)">' + U.esc(r.detail) + '</td>' +
              '<td style="width:64px">' + (r.ms < 0.05 ? '<0.1' : r.ms.toFixed(1)) + ' ms</td></tr>';
          }).join('');
          return '<div class="panel" style="margin-bottom:12px"><div class="panel-head"><div class="panel-title"><span class="mark"></span>' +
            U.esc(gname) + '</div><span class="panel-sub">' + groups[gname].filter(function (x) { return x.pass; }).length + '/' + groups[gname].length + '</span></div>' +
            '<table class="data-table"><tbody>' + rows + '</tbody></table></div>';
        }).join('');
      }, 30);
    }

    document.getElementById('rerun').addEventListener('click', runAll);
    runAll();
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.views = root.OptLab.views || {};
  root.OptLab.views.guide = { render: renderGuide };
  root.OptLab.views.tests = { render: renderTests };
})(typeof window !== 'undefined' ? window : globalThis);
