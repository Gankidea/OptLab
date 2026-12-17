/* ============================================================
 * OptLab 教学版 —— 本地智能助教
 * 由“远程大模型调用”改造为“本地知识库 + 意图识别 + 控件高亮引导”，
 * 离线可用；同时保留可选的大模型接入通道（设置中填写 API Key）。
 *
 * ============================================================ */
(function (root) {
  'use strict';

  var KB = [
    /* ---------- 通用 ---------- */
    {
      id: 'start', tags: ['开始', '怎么用', '入门', '第一次', '使用', '帮助', '不会'],
      title: '三步开始一次实验',
      html: '<p>推荐的学习路径是：<b>选实验 → 调参数 → 单步观察 → 保存记录</b>。</p>' +
        '<ol><li>在「课程中心」选择实验模块；</li>' +
        '<li>左侧参数区填写函数/区间/精度，点击「应用参数」；</li>' +
        '<li>用「单步」逐步观察，或「播放」自动演示，最后「保存记录」。</li></ol>' +
        '<p>每一步的区间、试探点、检验数都会同步显示在下方的迭代表中。</p>',
      actions: [{ label: '打开课程中心', href: '#/courses' }]
    },
    {
      id: 'save', tags: ['保存', '记录', '导出', 'csv', '笔记', '报告'],
      title: '实验记录与笔记',
      html: '<p>点击实验页右上角「保存记录」，当前参数、结果指标与迭代摘要会写入浏览器本地存储（localStorage）。</p>' +
        '<p>在「实验记录」中可查看、筛选、导出 CSV/JSON；在「实验笔记」中可基于记录自动生成结构化笔记并导出 Markdown。</p>' +
        '<p><i>数据仅保存在本机浏览器，清除站点数据会一并清除。</i></p>',
      actions: [{ label: '查看实验记录', href: '#/records' }, { label: '查看笔记', href: '#/notes' }]
    },
    {
      id: 'formula', tags: ['函数', '输入', '表达式', '公式', '语法', 'x^2', '怎么填'],
      title: '目标函数写法',
      html: '<p>支持常规数学写法，变量为 <code>x</code>：</p>' +
        '<p><code>x^2 - 4*x + 4</code>、<code>(x-2)^2 + 1</code>、<code>sin(x) + 0.2*x</code>、<code>exp(-x^2)</code>、<code>2x^2</code>（可省略乘号）</p>' +
        '<p>可用函数：sin cos tan exp ln log sqrt abs sinh cosh tanh；常数：pi、e。</p>',
      actions: []
    },
    {
      id: 'custom-objective', tags: ['自定义', '自己的函数', '目标函数', '换函数', '两元', '表达式'],
      title: '怎么自定义目标函数',
      html: '<p>一维实验（区间消去、导数法）在左栏「目标函数」里直接输入 f(x)；二维实验在「目标函数」里输入 f(x, y)（即 f(x₁, x₂)），变量名用 <code>x</code> 与 <code>y</code>。</p>' +
        '<p>支持 + − × ÷ ^、括号，以及 sin/cos/tan/exp/ln/sqrt/abs 等函数，常数 pi、e；例如 <code>x^2 + 4*y^2</code>、<code>(1-x)^2 + 100*(y-x^2)^2</code>。</p>' +
        '<p>神经网络实验的「目标曲线」可选「自定义曲线」后输入 y(x)；线性规划与定价实验的自定义对象则是模型系数与样本数据。</p>',
      actions: [{ label: '打开多维无约束优化', href: '#/lab/unc2d' }, { label: '打开导数法', href: '#/lab/point' }]
    },
    {
      id: 'diverge', tags: ['发散', '出错', '报错', '不收敛', '无限', 'NaN', '跑飞'],
      title: '算法不收敛怎么办',
      html: '<p>先判断是<b>参数问题</b>还是<b>算法适用性</b>问题：</p>' +
        '<ul><li>梯度下降发散 → 学习率 α 过大，尝试减小到 0.1 或 0.01；</li>' +
        '<li>牛顿法失败 → 二阶导数接近 0（拐点附近），换初始点；</li>' +
        '<li>区间消去法算不出 → 函数在区间内不是单峰的，先画图确认；</li>' +
        '<li>单纯形法无界 → 目标函数在可行域上可无限增大，检查是否缺少约束。</li></ul>',
      actions: []
    },
    /* ---------- 一维搜索 ---------- */
    {
      id: 'range-intro', tags: ['区间消去', '一维搜索', '原理', '单峰', '区间'],
      title: '区间消去法的基本思想',
      html: '<p>若 f 在 [a,b] 上<b>单峰</b>，任取两点 a₁&lt;b₁，比较 f(a₁)、f(b₁) 即可判定极小点位置：</p>' +
        '<p>f(a₁) &gt; f(b₁) → 极小点在 [a₁,b]；f(a₁) &lt; f(b₁) → 在 [a,b₁]；相等 → 在 [a₁,b₁]。</p>' +
        '<p>每次舍弃一段，区间长度按固定比率收缩，直到长度小于精度 ε。</p>',
      actions: [{ label: '定位「目标函数」', sel: '[data-help="range-f"]' }]
    },
    {
      id: 'golden', tags: ['黄金分割', '0.618', 'rho', '黄金'],
      title: '黄金分割法',
      html: '<p>取 ρ = (3−√5)/2 ≈ 0.382，两个试探点对称放置：</p>' +
        '<p>a₁ = a + ρ(b−a)，b₁ = b − ρ(b−a)</p>' +
        '<p>理论上可复用一个试探点。实验逐行重算两点，舍弃单侧时区间按约 0.618 收缩：L(k) = 0.618<sup>k</sup>L₀。' +
        '达到精度 ε 约需 k ≈ ln(ε/L₀)/ln 0.618 次迭代。</p>',
      actions: [{ label: '定位黄金分割', sel: '[data-help="range-method-golden"]' }]
    },
    {
      id: 'fib', tags: ['斐波那契', 'fibonacci', '数列'],
      title: '斐波那契数列法',
      html: '<p>用 Fibonacci 数列 Fₙ 确定试探点比例：</p>' +
        '<p>a₁ = a + (F<sub>k−2</sub>/F<sub>k</sub>)(b−a)，b₁ = b − (F<sub>k−2</sub>/F<sub>k</sub>)(b−a)</p>' +
        '<p>k 逐次减 1，经 n−3 次收缩后区间长度约为 L₀/Fₙ。它是<b>给定迭代次数下区间最短</b>的最优策略，但需要提前知道总步数。</p>',
      actions: [{ label: '定位斐波那契法', sel: '[data-help="range-method-fibonacci"]' }]
    },
    {
      id: 'bisect', tags: ['二分法', 'bisection', '导数', '零点'],
      title: '二分法（导数零点）',
      html: '<p>把「求 f 的极小点」转化为「求 f′ 的零点」：取中点 m，若 f′(m) &gt; 0 说明极小点在左侧，令 b←m；否则 a←m。</p>' +
        '<p>每次区间减半，收敛速度稳定（0.5<sup>k</sup>），但要求 f 可导且 f′ 在区间内变号。</p>',
      actions: [{ label: '定位二分法', sel: '[data-help="range-method-bisection"]' }]
    },
    {
      id: 'eps', tags: ['精度', 'epsilon', '停止条件', '收敛'],
      title: '精度 ε 与停止条件',
      html: '<p>ε 是区间长度的容许上限，不是函数值的精度。ε 越小迭代越多：<br>' +
        '黄金分割法 k ≈ log(ε/L₀)/log 0.618，二分法 k ≈ log₂(L₀/ε)。</p>' +
        '<p>建议课堂演示用 1e-2 ~ 1e-3，观察收缩过程；需要高精度时再取 1e-6。</p>',
      actions: [{ label: '定位「精度」', sel: '[data-help="range-eps"]' }]
    },
    {
      id: 'gd', tags: ['梯度下降', '学习率', '步长', 'alpha', 'gd'], aliases: ['梯度', '最速下降', '梯度法'],
      title: '梯度下降法',
      html: '<p>迭代格式：x<sub>k+1</sub> = x<sub>k</sub> − α f′(x<sub>k</sub>)</p>' +
        '<p>α 太大会在极小点两侧来回振荡甚至发散（一维要求 α &lt; 2/L，L 为二阶导上界）；α 太小则收敛慢。' +
        '收敛判据一般取 |f′(x<sub>k</sub>)| &lt; ε。</p>',
      actions: [{ label: '定位「学习率 α」', sel: '[data-help="point-alpha"]' }]
    },
    {
      id: 'newton', tags: ['牛顿', 'newton', '二阶', 'hessian'],
      title: '牛顿法',
      html: '<p>用二阶泰勒展开求驻点：x<sub>k+1</sub> = x<sub>k</sub> − f′(x<sub>k</sub>)/f″(x<sub>k</sub>)</p>' +
        '<p>在极小点附近具有<b>二阶收敛</b>速度，通常 2~4 步即可达到高精度；但 f″≈0 时会失效，且对初始点敏感。</p>',
      actions: []
    },
    {
      id: 'secant', tags: ['割线', 'secant', '差商'],
      title: '割线法',
      html: '<p>用差商代替牛顿法中的二阶导数：</p>' +
        '<p>x<sub>k+1</sub> = x<sub>k</sub> − (x<sub>k</sub>−x<sub>k−1</sub>)·f′(x<sub>k</sub>)/(f′(x<sub>k</sub>)−f′(x<sub>k−1</sub>))</p>' +
        '<p>不需要解析二阶导数，收敛阶约 1.618（超线性），需要两个初始点。</p>',
      actions: []
    },
    {
      id: 'compare', tags: ['对比', '比较', '哪个好', '收敛速度', '效率'],
      title: '三种一维导数法对比',
      html: '<p>同一函数、同一初始点下：牛顿法迭代次数最少但每步代价高且需二阶导；割线法介于两者之间；梯度下降每步最便宜，但收敛最慢。</p>' +
        '<p>实验页下方的「梯度范数下降」图把三种方法的 |f′| 画在同一坐标系，「三法对比」表列出各自的迭代次数。</p>',
      actions: []
    },
    /* ---------- 多维无约束优化 ---------- */
    {
      id: 'unc2d-frame', tags: ['二维', '无约束', '多维', '框架', '下降方向', '迭代格式', '梯度向量', '方向与步长'],
      title: '多维无约束优化的基本框架',
      html: '<p>多维无约束问题 min f(x)（本平台以 n = 2 演示）的每一种迭代都只有两步：<b>定方向 d<sub>k</sub></b>，再<b>定步长 α<sub>k</sub></b>，然后令 x<sub>k+1</sub> = x<sub>k</sub> + α<sub>k</sub>d<sub>k</sub>。</p>' +
        '<p>方向由梯度（或它的历史信息、海森信息）决定：最速下降用 −g，共轭梯度用 −g + βd<sub>k−1</sub>，BFGS 用 −Hg，牛顿法用 −(∇²f)<sup>−1</sup>g。</p>' +
        '<p>本平台的梯度用中心差分近似，海森矩阵用二阶差分近似，因此不需要手写偏导数。四种方法可在同一函数、同一起点下直接对比迭代次数。</p>',
      actions: [{ label: '定位算法选择', sel: '[data-help="unc2d-method"]' }]
    },
    /* ---------- 线性规划 ---------- */
    {
      id: 'lp-form', tags: ['线性规划', '标准形', '约束', '松弛变量', '怎么建模'],
      title: '线性规划建模',
      html: '<p>本实验要求所有变量 x<sub>j</sub> ≥ 0。填写目标系数、约束系数与右端项，并选择 ≤ / ≥ / = 关系。</p>' +
        '<p>系统自动标准化：≤ 加松弛变量 s，≥ 减剩余变量 e 再加人工变量 a，= 直接加人工变量。右端项为负时先两边同乘 −1 并翻转不等号。</p>',
      actions: []
    },
    {
      id: 'sigma', tags: ['检验数', 'sigma', 'σ', '最优性', '入基', '出基', '单纯形表'],
      title: '如何读单纯形表',
      html: '<p>检验数 σ<sub>j</sub> = c<sub>j</sub> − Σ c<sub>B</sub>a<sub>ij</sub>，反映变量 x<sub>j</sub> 增加 1 单位时目标函数的净变化。</p>' +
        '<p><b>最大化</b>：σ<sub>j</sub> &gt; 0 可改进 → 选最大者入基，全部 ≤ 0 时最优；<br>' +
        '<b>最小化</b>：σ<sub>j</sub> &lt; 0 可改进 → 选最小者入基，全部 ≥ 0 时最优。</p>' +
        '<p>入基列中取 b<sub>i</sub>/a<sub>ij</sub> 最小的正比值确定出基行（θ 规则），交叉元素即主元。</p>',
      actions: [{ label: '定位单纯形表', sel: '[data-help="lp-table"]' }]
    },
    {
      id: 'two-phase', tags: ['两阶段', '人工变量', '第一阶段', 'w', '可行解'],
      title: '两阶段法',
      html: '<p>第一阶段：构造新目标 min w = Σ 人工变量，用单纯形法求解。若最优值 w &gt; 0，原问题<b>无可行解</b>；若 w = 0，说明找到了原问题的一个基本可行解。</p>' +
        '<p>第二阶段：去掉人工变量列，换回原目标函数继续迭代。本页单纯形表的标题会标明当前处于第一阶段还是第二阶段。</p>',
      actions: [{ label: '定位两阶段法', sel: '[data-help="lp-tab-twophase"]' }]
    },
    {
      id: 'unbounded', tags: ['无界', '无可行解', '不可行', '退化', '循环'],
      title: '线性规划的特殊情形',
      html: '<p><b>无界</b>：入基列所有系数 ≤ 0，比值测试无正比值，目标可无限改进。<br>' +
        '<b>无可行解</b>：第一阶段 w &gt; 0。<br>' +
        '<b>退化</b>：存在 b<sub>i</sub>=0 导致 θ=0，可能出现循环（本系统会检测基重复）。</p>',
      actions: []
    },
    /* ---------- SVM ---------- */
    {
      id: 'svm', tags: ['svm', '支持向量机', '超平面', '间隔', 'margin'],
      title: '支持向量机的基本想法',
      html: '<p>寻找超平面 wᵀx + b = 0，使两类样本的<b>几何间隔</b> 2/‖w‖ 最大：</p>' +
        '<p>min ½‖w‖² &nbsp; s.t. &nbsp; y<sub>i</sub>(wᵀx<sub>i</sub>+b) ≥ 1</p>' +
        '<p>只有落在间隔边界上的样本（α<sub>i</sub> &gt; 0）才影响超平面，它们就是<b>支持向量</b>。</p>',
      actions: []
    },
    {
      id: 'smo', tags: ['smo', '乘子', 'alpha', '对偶', 'kkt'],
      title: 'SMO 算法在做什么',
      html: '<p>SMO 每次只挑<b>两个</b>乘子 α<sub>i</sub>、α<sub>j</sub> 做优化，其余固定，从而把二次规划化成有解析解的二维子问题。</p>' +
        '<p>步骤：① 选违反 KKT 条件最严重的 α<sub>i</sub>；② 选使 |E<sub>i</sub>−E<sub>j</sub>| 最大的 α<sub>j</sub>；' +
        '③ 沿约束方向更新并裁剪到 [0,C]；④ 更新 b。直到所有乘子满足 KKT。</p>',
      actions: [{ label: '定位参数 C', sel: '[data-help="svm-C"]' }]
    },
    {
      id: 'kernel', tags: ['核', 'kernel', '核技巧', 'rbf', '升维', '三维'],
      title: '核技巧：升维后线性可分',
      html: '<p>二维中线性不可分的数据，映射到高维 φ(x) 后往往线性可分。核函数 K(x,z)=φ(x)ᵀφ(z) 让我们<b>不必显式计算 φ</b>。</p>' +
        '<p>本页「核技巧」视图取 φ(x)=(x₁, x₂, x₁²+x₂²)，把平面点抬到三维抛物面上，再用一个平面切开——切回二维就是一个圆。</p>',
      actions: [{ label: '定位核技巧入口', sel: '[data-help="svm-tab-kernel"]' }]
    },
    {
      id: 'svmc', tags: ['惩罚', 'c值', '软间隔', '容错'],
      title: '惩罚参数 C 的作用',
      html: '<p>C 控制对误分类的容忍度：C 越大 → 越不允许错分，间隔变窄，容易过拟合；C 越小 → 允许更多样本落在间隔内，间隔更宽，泛化性更好。</p>' +
        '<p>建议在 0.1、1、10、100 之间对比决策边界的变化。</p>',
      actions: []
    },
    /* ---------- 神经网络 ---------- */
    {
      id: 'nn', tags: ['神经网络', '反向传播', 'bp', '训练', '损失'],
      title: '神经网络优化实验',
      html: '<p>网络为全连接结构，输入 x、输出 f(x)，隐藏层使用 tanh/ReLU 等激活函数。训练即最小化损失：</p>' +
        '<p>L = (1/n)Σ(ŷ<sub>i</sub> − y<sub>i</sub>)²</p>' +
        '<p>反向传播按链式法则求 ∂L/∂w，再由优化器更新参数。本页可对比 SGD / Momentum / RMSprop / Adam 的收敛曲线。</p>',
      actions: []
    },
    {
      id: 'adam', tags: ['adam', 'momentum', 'rmsprop', '优化器', '动量'],
      title: '四种优化器的区别',
      html: '<p><b>SGD</b>：θ ← θ − ηg，简单但在峡谷形区域震荡；<br>' +
        '<b>Momentum</b>：累积历史梯度 v ← βv − ηg，抑制震荡、加速通过平坦区；<br>' +
        '<b>RMSprop</b>：按梯度平方的滑动平均缩放步长，适应不同参数尺度；<br>' +
        '<b>Adam</b>：动量 + 自适应步长 + 偏差修正，通常最快最稳。</p>',
      actions: []
    },
    {
      id: 'unimodal', tags: ['单峰', '多峰', '局部极小', '全局', '适用条件', '唯一'],
      title: '单峰性：区间消去法的前提',
      html: '<p>黄金分割法与斐波那契法只比较函数值，前提是 f 在 [a, b] 上<b>单峰</b>（只有一个极小点，两侧单调）。</p>' +
        '<p>若区间内有多个极值，算法仍会收敛，但收敛到的是<b>某个局部极小</b>，而且不同试探点可能导致不同结果。二分法的要求更强：f′ 需在区间内变号。</p>' +
        '<p>实验页会用数值导数粗略检测区间内的极值点个数，多于一个时在结果区给出提示；这时应先缩小区间，或改画图确认。</p>',
      actions: [{ label: '打开区间消去原理页', href: '#/lab/range/intro' }]
    },
    {
      id: 'golden-vs-bisect', tags: ['区别', '哪个好', '二分法', '黄金分割', '取舍', '导数'],
      title: '黄金分割法与二分法怎么选',
      html: '<p>二分法每步把区间减半（收缩率 0.5），比黄金分割的 0.618 快，但每步要算一次 <b>f′</b>。</p>' +
        '<p>如果导数难求或只能靠数值微分（本平台用中心差分），二分法的"每步代价"并不低，而且在不可导点附近会失真。此时黄金分割更稳。</p>' +
        '<p>实验页的「方法对比」表会列出同一函数、同一精度下三种方法的迭代次数与末区间长度，可直接对照。</p>',
      actions: [{ label: '定位方法选择', sel: '[data-seg="method"]' }]
    },
    {
      id: 'pricing', tags: ['定价', '利润', '价格', '需求', '最小二乘', '拟合', '应用实践', '成本'],
      title: '应用实践：定价与利润最大化',
      html: '<p>一维搜索最直接的落地场景是定价：先由历史销量估计线性需求 q(p) = a + b·p，再写利润函数</p>' +
        '<p>π(p) = (p − c)·(a + b·p)，c 为单位成本。π 是开口向下的抛物线，最优价有解析解 p* = −(a − b·c) / (2b)。</p>' +
        '<p>平台用黄金分割法在价格区间上直接搜索 −π(p) 的极小点，并把结果与解析解并列，便于校验算法。</p>',
      actions: [{ label: '打开应用实践', href: '#/lab/pricing' }]
    },
    {
      id: 'kkt', tags: ['kkt 条件', '收敛', '未收敛', '违反', '停止'],
      title: 'SMO 什么时候停',
      html: '<p>SMO 在所有样本满足 KKT 条件时停止：对任意 i，α<sub>i</sub> = 0 ⇒ y<sub>i</sub>f(x<sub>i</sub>) ≥ 1；0 < α<sub>i</sub> &lt; C ⇒ y<sub>i</sub>f(x<sub>i</sub>) = 1；α<sub>i</sub> = C ⇒ y<sub>i</sub>f(x<sub>i</sub>) ≤ 1。</p>' +
        '<p>实现上用容差 tol 判断"是否违反"，并设有最大更新次数。达到上限仍未满足时，页面会显示<b>未收敛</b>与违反样本数，此时可增大最大更新次数或调整 C。</p>',
      actions: [{ label: '定位最大更新次数', sel: '[data-help="svm-max"]' }]
    },
    {
      id: 'intro', tags: ['原理', '推导', '证明', '定义', '教材', '知识点', '理论'],
      title: '原理页在哪里',
      html: '<p>每个工作台都有独立的原理页：定义、公式、适用条件、计算步骤与常见误区，可从工作台右上角的「原理」按钮或课程中心进入。</p>' +
        '<p>原理页：区间消去法、导数法、多维无约束优化、线性规划（单纯形法与两阶段法）、约束优化（罚函数与 KKT）、支持向量机与 SMO、启发式算法、神经网络与优化器。</p>',
      actions: [
        { label: '区间消去', href: '#/lab/range/intro' }, { label: '导数法', href: '#/lab/point/intro' },
        { label: '线性规划', href: '#/lab/lp/intro' }, { label: 'SVM', href: '#/lab/svm/intro' }, { label: '神经网络', href: '#/lab/nn/intro' }
      ]
    },
    {
      id: 'csv', tags: ['上传', 'csv', '自定义数据', '数据集', '文件', '导入数据'],
      title: '用自己的数据训练 SVM',
      html: '<p>SMO 工作台的"数据集"区提供「上传 CSV」：每行 <code>x,y,label</code>，label 取 +1 或 −1，可带表头。</p>' +
        '<p>要求至少 6 个点、两类都要出现、坐标为数值。上传后会显示点数与两类比例，格式不符时逐条提示错误所在行。</p>' +
        '<p>训练完成后可像内置数据集一样保存记录，记录参数中会写入 sampleCount 与 source=custom。</p>',
      actions: [{ label: '定位上传入口', sel: '[data-help="svm-upload"]' }]
    },
    {
      id: 'lr', tags: ['学习率', 'lr', '步长', '调度', 'scheduler'],
      title: '学习率与调度策略',
      html: '<p>学习率过大 → 损失震荡甚至爆炸；过小 → 收敛缓慢。学习率调度让 η 随训练衰减：</p>' +
        '<p>Step（阶梯下降）、Exponential（指数衰减）、Cosine（余弦退火，前期大后期小，常用于精细收敛）。</p>',
      actions: [{ label: '定位学习率', sel: '[data-help="nn-lr"]' }]
    },
    /* ---------- 课程扩展：一维搜索与无约束优化 ---------- */
    {
      id: 'line-search', tags: ['线搜索', '步长准则', 'armijo', 'wolfe', '回溯', '步长选择'],
      title: '一维线搜索：该走多远',
      html: '<p>确定下降方向 d 之后还要确定沿该方向走多远，这个步长 α 由一维线搜索给出。</p>' +
        '<p><b>精确线搜索</b>求 φ(α) = f(x + αd) 的极小点，代价高；<b>非精确线搜索</b>只要求「下降足够多、步长别太小」：' +
        'Armijo 条件 f(x + αd) ≤ f(x) + c₁α∇f(x)ᵀd（c₁ 常取 1e-4），Wolfe 再补一个曲率条件。</p>' +
        '<p>回溯法最简单：从 α = 1 开始，不满足 Armijo 就令 α ← ρα（ρ 常取 0.5）。</p>',
      actions: [{ label: '定位「学习率 α」', sel: '[data-help="point-alpha"]' }]
    },
    {
      id: 'steepest', tags: ['最速下降', '锯齿', '条件数', '梯度法', '病态'],
      title: '最速下降法为什么走「之」字',
      html: '<p>负梯度方向是当前点下降最快的方向，但前后两步的搜索方向互相正交，在狭长谷底就会来回横跳，形成锯齿。</p>' +
        '<p>收敛速度由 Hessian 的条件数 κ = λ<sub>max</sub>/λ<sub>min</sub> 决定：对二次函数，误差大约按 ((κ−1)/(κ+1))<sup>k</sup> 衰减，κ 越大越慢。' +
        '改善的办法是换方向或做预处理：共轭梯度、拟牛顿，或先把变量标准化。</p>',
      actions: [
        { label: '定位「学习率 α」', sel: '[data-help="point-alpha"]' },
        { label: '打开导数法原理页', href: '#/lab/point/intro' }
      ]
    },
    {
      id: 'order', tags: ['收敛阶', '收敛速度', '线性收敛', '二次收敛', '超线性'],
      title: '线性、超线性与二次收敛',
      html: '<p>设第 k 步误差为 e<sub>k</sub>：</p>' +
        '<p><b>线性收敛</b> e<sub>k+1</sub> ≤ c·e<sub>k</sub>（0&lt;c&lt;1），如梯度下降、二分法（0.5）、黄金分割（0.618）；</p>' +
        '<p><b>超线性收敛</b>比值趋于 0，如割线法（约 1.618 阶）与拟牛顿法；</p>' +
        '<p><b>二次收敛</b> e<sub>k+1</sub> ≈ C·e<sub>k</sub><sup>2</sup>，如牛顿法，误差有效位数近似翻倍。</p>' +
        '<p>收敛阶高不等于总耗时短：牛顿法每步还要算二阶导或解线性方程组。</p>',
      actions: [{ label: '定位方法选择', sel: '[data-seg="method"]' }]
    },
    {
      id: 'cg', tags: ['共轭', '共轭梯度', '共轭方向', 'cg', 'fr', 'prp'],
      title: '共轭方向法与共轭梯度法',
      html: '<p>对正定二次函数 f(x) = ½xᵀAx − bᵀx，若一组方向满足 d<sub>i</sub>ᵀA d<sub>j</sub> = 0（A-共轭），' +
        '则沿每个方向各做一次精确线搜索，n 步内就能到达最优解。</p>' +
        '<p>共轭梯度法只用梯度逐步构造共轭方向：d<sub>k+1</sub> = −g<sub>k+1</sub> + β<sub>k</sub>d<sub>k</sub>，β 取 FR 或 PRP 公式。' +
        '它不需要 Hessian、也不存矩阵，效率接近二阶方法，适合大规模问题。</p>',
      actions: [{ label: '打开导数法原理页', href: '#/lab/point/intro' }]
    },
    {
      id: 'quasi-newton', tags: ['拟牛顿', 'bfgs', 'dfp', '割线方程', 'hessian'],
      title: '拟牛顿法：不存 Hessian 也有二阶效果',
      html: '<p>牛顿法需要 Hessian 且要求正定。拟牛顿法用只含梯度的矩阵 B<sub>k</sub> 近似它，并要求满足割线方程 ' +
        'B<sub>k+1</sub>s<sub>k</sub> = y<sub>k</sub>，其中 s<sub>k</sub> = x<sub>k+1</sub> − x<sub>k</sub>，y<sub>k</sub> = g<sub>k+1</sub> − g<sub>k</sub>。</p>' +
        '<p>DFP 直接更新逆近似 H；BFGS 用另一组公式更新，保持正定、数值更稳，是目前最常用的一类。' +
        '两者都是超线性收敛，每步代价与梯度法同阶。</p>',
      actions: [{ label: '打开导数法原理页', href: '#/lab/point/intro' }]
    },
    {
      id: 'convex', tags: ['凸', '凸函数', '凸集', '最优性条件', '全局最优', '局部最优'],
      title: '凸性：局部最优即全局最优',
      html: '<p>若可行域是凸集、目标函数是凸函数（f(θx + (1−θ)y) ≤ θf(x) + (1−θ)f(y)），' +
        '则任何局部极小点都是全局极小点，搜到的解可以放心使用。</p>' +
        '<p><b>一阶条件</b>：∇f(x*) = 0；对凸函数它既是必要条件也是充分条件。' +
        '<b>二阶条件</b>：∇f(x*) = 0 且 ∇²f(x*) 半正定。</p>' +
        '<p>非凸问题上算法通常只能保证收敛到驻点，结果依赖初始点。</p>',
      actions: [{ label: '打开导数法原理页', href: '#/lab/point/intro' }]
    },
    /* ---------- 课程扩展：约束优化 ---------- */
    {
      id: 'kkt-general', priority: 2, tags: ['kkt条件', '拉格朗日', '乘子', '互补松弛', '约束优化', 'lagrange'], aliases: ['kkt'],
      title: '拉格朗日乘子与 KKT 条件',
      html: '<p>带约束的问题 min f(x)，s.t. g<sub>i</sub>(x) ≤ 0，h<sub>j</sub>(x) = 0，其拉格朗日函数为 ' +
        'L = f + Σμ<sub>i</sub>g<sub>i</sub> + Σλ<sub>j</sub>h<sub>j</sub>。</p>' +
        '<p>KKT 条件包含：∇L = 0；g<sub>i</sub> ≤ 0（可行性）；μ<sub>i</sub> ≥ 0（乘子非负）；' +
        'μ<sub>i</sub>g<sub>i</sub> = 0（互补松弛）；h<sub>j</sub> = 0。</p>' +
        '<p>μ<sub>i</sub> &gt; 0 表示该约束在最优解处「卡住」了，μ<sub>i</sub> = 0 时该约束也可能恰好取等号。' +
        '线性规划的检验数、对偶变量与 SVM 的 α<sub>i</sub> 本质上都是乘子；本平台 SMO 的停止判据就是 KKT 条件的特例。</p>',
      actions: [
        { label: 'SVM 原理页', href: '#/lab/svm/intro' },
        { label: '线性规划原理页', href: '#/lab/lp/intro' }
      ]
    },
    {
      id: 'dual', tags: ['对偶', '强对偶', '弱对偶', '影子价格', '灵敏度', '对偶问题'],
      title: '对偶问题与影子价格',
      html: '<p>每个线性规划都有一个对偶问题：原问题 max cᵀx，Ax ≤ b，x ≥ 0 的对偶是 min bᵀy，Aᵀy ≥ c，y ≥ 0。</p>' +
        '<p><b>弱对偶</b>：任意可行的 x、y 都满足 cᵀx ≤ bᵀy；<b>强对偶</b>：两者的最优值相等。</p>' +
        '<p>对偶变量 y<sub>i</sub> 是第 i 个约束右端项的<b>影子价格</b>——b<sub>i</sub> 增加一个单位时最优值的改变量，' +
        '也是灵敏度分析的入口。SVM 的对偶把「求 w」变成「求 α」，才引出核技巧。</p>',
      actions: [{ label: '打开线性规划原理页', href: '#/lab/lp/intro' }]
    },
    {
      id: 'penalty', tags: ['罚函数', '增广拉格朗日', '障碍函数', '内点', '外点', '约束转化'],
      title: '把约束变成罚项',
      html: '<p>外点罚函数把约束并入目标：P(x) = f(x) + M·Σ(max(0, g<sub>i</sub>(x)))²，' +
        'M 逐步增大，迭代点从可行域外逼近最优解；缺点是 M 很大时数值病态。</p>' +
        '<p>障碍函数（内点法）在可行域内部加 −1/g<sub>i</sub>(x)，使迭代点不越界。' +
        '增广拉格朗日把乘子也一起迭代，只需有限大的罚参数，工程上更稳。</p>' +
        '<p>约束优化工作台把每一次外层迭代（μ 放大、内层重新极小化）都存成快照，可以单步观察违反量与 KKT 残差同时下降。</p>',
      actions: [
        { label: '打开约束优化工作台', href: '#/lab/constr' },
        { label: '约束优化原理页', href: '#/lab/constr/intro' }
      ]
    },
    {
      id: 'sa', tags: ['模拟退火', '退火', 'sa', 'metropolis', '温度', '接受劣解'],
      title: '模拟退火：以概率接受劣解',
      html: '<p>模拟退火是一种单点随机搜索：从当前解出发随机产生邻域候选解，' +
        '若变好就接受，若变差 Δ &gt; 0 则以概率 exp(−Δ/T) 接受。</p>' +
        '<p>温度 T 从 T₀ 开始按 T ← αT 逐层下降，每层做固定步数（马尔可夫链长度）。' +
        'T 大时几乎什么都接受，算法在大范围游走；T 小时只接受改进，退化为局部搜索。</p>' +
        '<p>因此它比梯度法更容易跳出局部极小，但函数求值次数多得多；降温过快会“淬火”失败，' +
        '过慢则把求值浪费在高温阶段。结果与随机种子有关，记录时应写明种子。</p>',
      actions: [{ label: '打开启发式工作台', href: '#/lab/heur' }]
    },
    {
      id: 'ga', tags: ['遗传算法', 'ga', '种群', '交叉', '变异', '锦标赛', '精英'],
      title: '遗传算法：选择、交叉与变异',
      html: '<p>遗传算法维护一个<b>种群</b>而不是单个点：每代按适应度做锦标赛选择，' +
        '被选中的两个个体按交叉概率 p<sub>c</sub> 交换信息（实数编码常用算术交叉），' +
        '子代再按变异概率 p<sub>m</sub> 叠加高斯扰动。</p>' +
        '<p><b>精英保留</b>把当代最优个体直接复制到下一代，因此最优值单调不增，不会被随机操作破坏。</p>' +
        '<p>种群规模太小容易早熟收敛，太大则每代求值成本高；多样性（个体分散程度）下降说明种群聚拢，' +
        '此时主要靠变异提供新的方向。</p>',
      actions: [{ label: '打开启发式工作台', href: '#/lab/heur' }]
    },
    {
      id: 'heur-scope', tags: ['启发式', '全局优化', '多峰', '局部极小', '随机搜索', '什么时候用'],
      title: '启发式算法适合什么问题',
      html: '<p>启发式算法不使用梯度，只要求能计算目标函数值，' +
        '所以适合多峰、不可导、甚至没有解析表达的问题；搜索范围必须是有界盒约束。</p>' +
        '<p>代价是收敛速度：同样精度下，函数求值次数通常比梯度法多一到两个数量级。' +
        '工程上的常用做法是先用启发式算法找大致区域，再用梯度法精细求解。</p>' +
        '<p>它们只保证概率意义下接近全局最优：多次换种子运行、比较结果的分布，' +
        '比只看一次运行更能说明算法是否可靠。</p>',
      actions: [{ label: '打开启发式工作台', href: '#/lab/heur' }]
    },
    /* ---------- 课程扩展：数据与泛化 ---------- */
    {
      id: 'ls-regular', tags: ['最小二乘', '正规方程', '病态', '岭回归', '正则化', '条件数'],
      title: '最小二乘：正规方程与正则化',
      html: '<p>min‖Ax − b‖² 的最优解满足正规方程 AᵀAx = Aᵀb，当 A 列满秩时，x = (AᵀA)<sup>−1</sup>Aᵀb。</p>' +
        '<p>AᵀA 的条件数是 A 的条件数的平方，数据共线时会严重病态，解对扰动极敏感。' +
        '岭回归加一个惩罚项：x = (AᵀA + λI)<sup>−1</sup>Aᵀb，用少量偏差换取稳定。</p>' +
        '<p>本平台的定价实验只做一元线性拟合 q = a + b·p，R² 高只说明样本内拟合好，样本少时斜率不宜外推。</p>',
      actions: [{ label: '打开应用实践', href: '#/lab/pricing' }]
    },
    {
      id: 'overfit', tags: ['过拟合', '欠拟合', '验证集', '早停', '泛化', '训练误差'], aliases: ['正则化', 'dropout', '权重衰减'],
      title: '过拟合：训练损失低不等于模型好',
      html: '<p>训练损失继续下降、验证损失反而回升，就是过拟合。判断要看<b>训练与验证两条曲线的分离</b>，而不是只看最后一个损失值。</p>' +
        '<p>常见对策：增加样本、减小模型容量、L2 正则（权重衰减）、Dropout、早停（在验证损失最小处停下）。</p>' +
        '<p>本页神经网络实验用于比较优化器，训练轮数固定时「损失最低」只说明优化更充分，不代表泛化更好。</p>',
      actions: [{ label: '定位训练按钮', sel: '[data-help="nn-train"]' }]
    },
    {
      id: 'vanish', tags: ['梯度消失', '梯度爆炸', '激活函数', 'relu', 'tanh', '批归一化', '初始化'],
      title: '梯度消失与梯度爆炸',
      html: '<p>反向传播是逐层雅可比矩阵连乘：谱半径小于 1 时梯度指数衰减（消失），大于 1 时指数放大（爆炸）。</p>' +
        '<p>Sigmoid / Tanh 在饱和区导数接近 0，层数一多梯度就传不回去；ReLU 正区间导数为 1，能缓解消失，' +
        '但学习率过大会让部分神经元「死亡」。</p>' +
        '<p>对策：合适初始化（Xavier / He）、批归一化、残差连接、梯度裁剪，以及按任务更换激活函数。</p>',
      actions: [{ label: '定位优化器与激活函数', sel: '[data-help="nn-opt"]' }]
    }
  ];

  var LAB_HINT = {
    range: ['黄金分割法', '精度 ε 与停止条件', '区间消去法的基本思想', '单峰性：区间消去法的前提'],
    point: ['梯度下降法', '牛顿法', '三种一维导数法对比', '一维线搜索：该走多远', '拟牛顿法：不存 Hessian 也有二阶效果'],
    unc2d: ['多维无约束优化的基本框架', '共轭方向法与共轭梯度法', '拟牛顿法：不存 Hessian 也有二阶效果', '一维线搜索：该走多远', '最速下降法为什么走「之」字'],
    constr: ['把约束变成罚项', '拉格朗日乘子与 KKT 条件', '凸性：局部最优即全局最优', '对偶问题与影子价格'],
    heur: ['模拟退火：以概率接受劣解', '遗传算法：选择、交叉与变异', '启发式算法适合什么问题', '凸性：局部最优即全局最优'],
    lp: ['如何读单纯形表', '两阶段法', '线性规划的特殊情形', '对偶问题与影子价格'],
    svm: ['SMO 算法在做什么', '核技巧：升维后线性可分', '惩罚参数 C 的作用', 'SMO 什么时候停'],
    nn: ['四种优化器的区别', '学习率与调度策略', '神经网络优化实验', '过拟合：训练损失低不等于模型好'],
    pricing: ['应用实践：定价与利润最大化', '黄金分割法', '单峰性：区间消去法的前提', '最小二乘：正规方程与正则化']
  };

  var context = { lab: null, name: '', params: null };

  /**
   * 登记当前实验上下文。
   * @param {string} lab 实验标识；非实验页传 null
   * @param {string} name 显示名
   * @param {Function} [paramsFn] 返回当前参数摘要对象的函数（页面感知用）
   */
  function setContext(lab, name, paramsFn) {
    context.lab = lab;
    context.name = name || '';
    context.params = typeof paramsFn === 'function' ? paramsFn : null;
  }

  function currentParams() {
    if (!context.params) return null;
    try { return context.params(); } catch (e) { return null; }
  }

  function fmtParam(v) {
    if (Array.isArray(v)) return v.map(fmtParam).join(', ');
    if (typeof v === 'number') return Math.abs(v) >= 1e-4 && Math.abs(v) < 1e5 ? String(+v.toPrecision(5)) : v.toExponential(2);
    return String(v);
  }

  /** 把参数摘要拼成一句话，并按条目 id 给出针对性提示 */
  function paramHint(id, params) {
    if (!params) return '';
    var keys = Object.keys(params);
    if (!keys.length) return '';
    var line = keys.map(function (k) { return k + ' = ' + fmtParam(params[k]); }).join('，');
    var advice = '';
    try {
      if (id === 'eps' && params['ε'] && params['区间长 L₀']) {
        var k = Math.ceil(Math.log(params['ε'] / params['区间长 L₀']) / Math.log(0.618));
        advice = '按黄金分割法估计约需 ' + k + ' 次迭代；若当前用的是二分法，约为 ' +
          Math.ceil(Math.log(params['区间长 L₀'] / params['ε']) / Math.log(2)) + ' 次。';
      } else if (id === 'lr' && params['学习率 η']) {
        advice = '你当前的学习率是 ' + params['学习率 η'] + '。若损失曲线震荡，先减半再试；若下降过慢，可放大 2～5 倍。';
      } else if (id === 'svmc' && params['惩罚参数 C']) {
        advice = '你当前 C = ' + params['惩罚参数 C'] + '。可在 0.1、1、10 三档间来回切换，观察支持向量个数与边界宽度的变化。';
      } else if (id === 'gd' && params['学习率 α']) {
        advice = '你当前 α = ' + params['学习率 α'] + '；对 f(x) = (x−2)² 这类二次函数，稳定条件是 α < 2/f″。';
      } else if (id === 'two-phase' && params['约束关系']) {
        advice = '当前约束关系：' + params['约束关系'] + '，' + (/≥|=/.test(params['约束关系']) ? '含 ≥ 或 = 约束，求解会自动进入第一阶段。' : '全部为 ≤，直接用单纯形法，无需第一阶段。');
      }
    } catch (e) { advice = ''; }
    return '<p class="ai-hint">当前实验参数：' + U.esc(line) + (advice ? '。' + U.esc(advice) : '') + '</p>';
  }

  function suggestions() {
    var ids = LAB_HINT[context.lab] || ['三步开始一次实验', '实验记录与笔记', '目标函数写法'];
    return ids.concat(['怎么保存实验记录']).slice(0, 4);
  }

  function score(entry, q) {
    var sum = 0, best = 0;
    // 标签与别名同权：命中的词越长越可信，单字标签只作微弱补充
    (entry.tags || []).concat(entry.aliases || []).forEach(function (w) {
      var t = normalize(w);
      if (!t || q.indexOf(t) < 0) return;
      var weight = t.length >= 2 ? Math.min(6, t.length) : 0.5;
      sum += weight;
      if (weight > best) best = weight;
    });
    // 问句只是标题的一部分（用户打了关键词）时加分；反向包含不加分，
    // 否则「拟牛顿法」会因为字面上含有「牛顿法」而错误命中牛顿法
    var title = normalize(entry.title);
    if (q.length >= 2 && title.indexOf(q) >= 0) sum += 4;
    return { sum: sum, best: best };
  }

  /** 归一化：去掉空白（含全角空格），使「C 值」与标签「c值」能够对上 */
  function normalize(text) {
    return String(text === undefined || text === null ? '' : text).toLowerCase().replace(/[\s\u3000]+/g, '');
  }

  /** 排序依据：总分 → 最长命中词长度 → 条目显式优先级；仍相同则保持知识库书写顺序 */
  function rank(a, b) {
    if (b.score.sum !== a.score.sum) return b.score.sum - a.score.sum;
    if (b.score.best !== a.score.best) return b.score.best - a.score.best;
    return (b.e.priority || 0) - (a.e.priority || 0);
  }

  var LAB_NAME = {
    range: '区间消去', point: '导数法', unc2d: '无约束优化', constr: '约束优化',
    lp: '线性规划', svm: 'SVM', heur: '启发式', nn: '神经网络'
  };

  /** 从控件选择器推断所属工作台：'[data-help="nn-train"]' → 'nn'；无法推断时返回 null */
  function selModule(sel) {
    var m = /^\[data-(?:help|seg)="([a-z0-9]+)-/.exec(String(sel || ''));
    return m && LAB_NAME[m[1]] ? m[1] : null;
  }

  /**
   * 按当前页面改写条目动作：控件定位只在所属工作台有效，
   * 当前不在此页面时改为「打开某工作台」的跳转，避免点了只弹“当前页面没有该控件”。
   */
  function actionsOf(entry) {
    var lab = context.lab;
    var out = [];
    (entry.actions || []).forEach(function (a) {
      if (!a.sel) { out.push(a); return; }
      var mod = selModule(a.sel);
      if (mod && mod !== lab) {
        out.push({ label: '打开' + LAB_NAME[mod] + '工作台', href: '#/lab/' + mod });
        return;
      }
      if (!mod && !lab) return;   // 无法判断归属且不在实验页，宁可不展示
      out.push(a);
    });
    return out;
  }

  function byTitle(title) {
    return KB.filter(function (e) { return e.title === title; })[0];
  }

  /**
   * 本地应答
   * @returns {{html:string, actions:Array, title:string}}
   */
  var U = root.OptLab.util;

  /**
   * 本地应答
   * @param {string} text 用户问题
   * @param {Object} [params] 当前实验参数摘要（由工作台登记），用于生成针对性提示
   * @returns {{title:string, html:string, actions:Array}}
   */
  function respond(text, params) {
    var q = normalize(text);
    if (!q) {
      return { title: '请描述你的问题', html: '<p>可以问我算法原理、参数含义或操作步骤。</p>', actions: [] };
    }

    // 直接命中标题
    var exact = byTitle(String(text || '').trim());
    if (exact) {
      return { title: exact.title, html: exact.html + paramHint(exact.id, params), actions: actionsOf(exact) };
    }

    var scored = KB.map(function (e) { return { e: e, score: score(e, q) }; })
      .filter(function (x) { return x.score.sum > 0; });
    scored.sort(rank);

    // 当前实验相关条目加权
    if (context.lab) {
      var hints = LAB_HINT[context.lab] || [];
      scored.forEach(function (x) {
        if (hints.indexOf(x.e.title) >= 0) x.score.sum += 1.5;
      });
      scored.sort(rank);
    }

    if (!scored.length) {
      return {
        title: '我还不确定',
        html: '<p>没有匹配到合适的知识点。可以换个说法，或从下面的常见问题里选一个；五个原理专题可从工作台进入（工作台右上角「原理」按钮）。</p>' +
          '<p class="ai-hint">试试：「黄金分割法和二分法的区别」「C 值有什么用」「怎么保存记录」「单峰性是什么」</p>',
        actions: suggestions().map(function (t) { return { label: t, ask: t }; })
      };
    }

    var top = scored[0].e;
    var related = scored.slice(1, 3).map(function (x) { return x.e.title; });
    var html = top.html + paramHint(top.id, params);
    if (related.length) {
      html += '<p class="ai-related">相关：' + related.map(function (t) {
        return '<a href="#" data-ask="' + t.replace(/"/g, '&quot;') + '">' + t + '</a>';
      }).join(' · ') + '</p>';
    }
    return { title: top.title, html: html, actions: actionsOf(top) };
  }

  /* ---------------- 可选：调用 OpenAI 兼容接口 ---------------- */
  function systemPrompt() {
    return '你是「OptLab 最优化实验室」的助教，面向本科生讲解最优化算法。' +
      '回答要简洁（不超过 200 字），可用少量 LaTeX 风格的数学符号（用文字表示即可），' +
      '优先结合当前实验页面给出可操作的步骤。' +
      (context.lab ? '当前实验模块：' + (context.name || context.lab) + '。' : '');
  }

  /** 大模型请求的超时时间：超时后抛错，由调用方回退到本地知识库 */
  var LLM_TIMEOUT_MS = 8000;

  function askLLM(text, settings, history) {
    if (!settings || !settings.llmEnabled || !settings.llmKey) {
      return Promise.reject(new Error('未启用大模型'));
    }
    var base = (settings.llmBase || '').replace(/\/$/, '');
    var body = {
      model: settings.llmModel || 'deepseek-chat',
      messages: [{ role: 'system', content: systemPrompt() }]
        .concat((history || []).slice(-6))
        .concat([{ role: 'user', content: text }]),
      temperature: 0.4,
      max_tokens: 600
    };
    // 接口挂起时不能一直停在「正在思考…」：超时即中断，让上层回退本地知识库
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, LLM_TIMEOUT_MS) : null;
    function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }
    return fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + settings.llmKey },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('接口返回 ' + r.status);
      return r.json();
    }).then(function (data) {
      clearTimer();
      var c = data.choices && data.choices[0] && data.choices[0].message;
      if (!c || typeof c.content !== 'string' || !c.content.trim()) throw new Error('返回格式异常');
      return c.content;
    }).catch(function (e) {
      clearTimer();
      if (e && e.name === 'AbortError') throw new Error('接口超时（' + (LLM_TIMEOUT_MS / 1000) + ' 秒）');
      throw e;
    });
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.assistant = {
    setContext: setContext,
    respond: respond,
    suggestions: suggestions,
    askLLM: askLLM,
    kb: KB,
    currentParams: currentParams,
    context: function () { return context; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
