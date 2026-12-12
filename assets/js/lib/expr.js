/* ============================================================
 * OptLab 教学版 —— 数学表达式解析与数值微分
 * 纯手写，无第三方依赖，支持隐式乘法与中心差分数值求导
 * 支持：+ - * / ^ ( ) 一元正负号、隐式乘法、常用函数与常数
 * 变量：x（一维）、y（二维），scope 以对象传入
 * ============================================================ */
(function (root) {
  'use strict';

  var FUNCS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    exp: Math.exp, ln: Math.log, log: Math.log10, lg: Math.log10,
    sqrt: Math.sqrt, abs: Math.abs, sign: Math.sign,
    floor: Math.floor, ceil: Math.ceil, round: Math.round,
    max: Math.max, min: Math.min, pow: Math.pow
  };

  var CONSTS = { pi: Math.PI, e: Math.E, PI: Math.PI, E: Math.E };

  var cache = Object.create(null);

  /* ---------------- 词法分析 ---------------- */
  function tokenize(src) {
    if (typeof src !== 'string' || !src.trim()) throw new Error('表达式为空');
    var s = src.replace(/π/g, 'pi').replace(/×/g, '*').replace(/÷/g, '/')
               .replace(/（/g, '(').replace(/）/g, ')')
               .replace(/－/g, '-').replace(/＋/g, '+')
               .replace(/\s+/g, '');
    var tokens = [];
    var i = 0;
    var prev = null;

    function pushImplicitMulIfNeeded(kind) {
      // 隐式乘法：2x、3(x+1)、x sin(x)、(x+1)(x-1)、2pi
      var need = false;
      if (!prev) need = false;
      else if (prev.type === 'num' || prev.type === 'ident' || prev.type === 'rparen') {
        if (kind === 'num' || kind === 'ident' || kind === 'lparen') need = true;
      }
      if (need) tokens.push({ type: 'op', value: '*' });
    }

    while (i < s.length) {
      var ch = s[i];
      if (/[0-9.]/.test(ch)) {
        var j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        if (j < s.length && /[eE]/.test(s[j]) && /[0-9+\-]/.test(s[j + 1] || '')) {
          j++;
          if (/[+\-]/.test(s[j])) j++;
          while (j < s.length && /[0-9]/.test(s[j])) j++;
        }
        var numText = s.slice(i, j);
        var val = Number(numText);
        if (!isFinite(val)) throw new Error('无法识别的数字：' + numText);
        pushImplicitMulIfNeeded('num');
        tokens.push({ type: 'num', value: val });
        prev = tokens[tokens.length - 1];
        i = j;
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        var k = i;
        while (k < s.length && /[A-Za-z0-9_]/.test(s[k])) k++;
        var name = s.slice(i, k);
        pushImplicitMulIfNeeded('ident');
        tokens.push({ type: 'ident', value: name });
        prev = tokens[tokens.length - 1];
        i = k;
        continue;
      }
      if ('+-*/^'.indexOf(ch) >= 0) {
        var last = tokens[tokens.length - 1];
        var isUnary = (ch === '-' || ch === '+') &&
          (!last || (last.type === 'op' && last.value !== ')') || last.type === 'lparen' || last.type === 'comma');
        tokens.push({ type: isUnary ? 'unary' : 'op', value: ch });
        prev = tokens[tokens.length - 1];
        i++;
        continue;
      }
      if (ch === '(') {
        // 函数名后的括号是调用，不是隐式乘法
        if (!(prev && prev.type === 'ident' && FUNCS[prev.value])) {
          pushImplicitMulIfNeeded('lparen');
        }
        tokens.push({ type: 'lparen', value: '(' });
        prev = tokens[tokens.length - 1];
        i++;
        continue;
      }
      if (ch === ')') {
        tokens.push({ type: 'rparen', value: ')' });
        prev = tokens[tokens.length - 1];
        i++;
        continue;
      }
      if (ch === ',') {
        tokens.push({ type: 'comma', value: ',' });
        prev = tokens[tokens.length - 1];
        i++;
        continue;
      }
      throw new Error('无法识别的字符：' + ch);
    }
    return tokens;
  }

  /* ---------------- 语法分析（优先级爬升） ---------------- */
  function parse(tokens) {
    var pos = 0;

    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }

    function parseExpression(minPrec) {
      var left = parseUnary();
      while (true) {
        var t = peek();
        if (!t || t.type !== 'op') break;
        var prec = (t.value === '+' || t.value === '-') ? 1 : (t.value === '*' || t.value === '/') ? 2 : 0;
        if (prec === 0 || prec < minPrec) break;
        next();
        var right = parseExpression(prec + 1);
        left = { type: 'binary', op: t.value, left: left, right: right };
      }
      return left;
    }

    function parseUnary() {
      var t = peek();
      if (t && t.type === 'unary') {
        next();
        var operand = parseUnary();
        return t.value === '-' ? { type: 'neg', arg: operand } : operand;
      }
      return parsePower();
    }

    function parsePower() {
      var base = parsePrimary();
      var t = peek();
      if (t && t.type === 'op' && t.value === '^') {
        next();
        var exp = parseUnary(); // 右结合，且允许 2^-1
        return { type: 'binary', op: '^', left: base, right: exp };
      }
      return base;
    }

    function parsePrimary() {
      var t = next();
      if (!t) throw new Error('表达式不完整');
      if (t.type === 'num') return { type: 'num', value: t.value };
      if (t.type === 'lparen') {
        var inner = parseExpression(1);
        var close = next();
        if (!close || close.type !== 'rparen') throw new Error('括号不匹配');
        return inner;
      }
      if (t.type === 'ident') {
        var name = t.value;
        var nt = peek();
        if (nt && nt.type === 'lparen' && FUNCS[name]) {
          next();
          var args = [];
          if (peek() && peek().type !== 'rparen') {
            args.push(parseExpression(1));
            while (peek() && peek().type === 'comma') {
              next();
              args.push(parseExpression(1));
            }
          }
          var end = next();
          if (!end || end.type !== 'rparen') throw new Error('函数括号不匹配');
          return { type: 'call', name: name, args: args };
        }
        return { type: 'var', name: name };
      }
      throw new Error('语法错误：意外的符号 ' + (t.value !== undefined ? t.value : t.type));
    }

    var ast = parseExpression(1);
    if (pos !== tokens.length) throw new Error('语法错误：多余的内容');
    return ast;
  }

  /* ---------------- 求值 ---------------- */
  function evaluate(ast, scope) {
    switch (ast.type) {
      case 'num': return ast.value;
      case 'var':
        if (ast.name in scope) return scope[ast.name];
        if (ast.name in CONSTS) return CONSTS[ast.name];
        throw new Error('未知变量：' + ast.name);
      case 'neg': return -evaluate(ast.arg, scope);
      case 'binary':
        var a = evaluate(ast.left, scope);
        var b = evaluate(ast.right, scope);
        switch (ast.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': return a / b;
          case '^': return Math.pow(a, b);
        }
        break;
      case 'call':
        var fn = FUNCS[ast.name];
        if (!fn) throw new Error('未知函数：' + ast.name);
        var args = ast.args.map(function (x) { return evaluate(x, scope); });
        if (ast.name === 'log' && args.length === 1) return Math.log10(args[0]);
        return fn.apply(null, args);
    }
    throw new Error('无法求值');
  }

  /**
   * 编译表达式为函数 (scope) => number
   * @param {string} src 表达式文本
   * @returns {Function}
   */
  function compile(src) {
    var key = String(src);
    if (!cache[key]) {
      var ast = parse(tokenize(key));
      cache[key] = function (scope) { return evaluate(ast, scope || {}); };
      cache[key].ast = ast;
    }
    return cache[key];
  }

  /**
   * 编译一元函数 f(x)
   */
  function compileUnary(src) {
    var fn = compile(src);
    return function (x) { return fn({ x: x }); };
  }

  /**
   * 数值一阶导数（中心差分）
   */
  function deriv(f, x) {
    var h = 1e-5 * Math.max(1, Math.abs(x));
    return (f(x + h) - f(x - h)) / (2 * h);
  }

  /**
   * 数值二阶导数（二阶中心差分）
   */
  function deriv2(f, x) {
    var h = 1e-4 * Math.max(1, Math.abs(x));
    return (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
  }

  /**
   * 在 [lo, hi] 上采样，用于绘图
   */
  function sample(f, lo, hi, n) {
    var pts = [];
    for (var i = 0; i <= n; i++) {
      var x = lo + (hi - lo) * i / n;
      var y = f(x);
      pts.push({ x: x, y: isFinite(y) ? y : null });
    }
    return pts;
  }

  /**
   * 自动估计合适的绘图纵轴范围（去掉极端值）
   */
  function autoRange(f, lo, hi, n) {
    var vals = [];
    for (var i = 0; i <= n; i++) {
      var x = lo + (hi - lo) * i / n;
      var y = f(x);
      if (isFinite(y)) vals.push(y);
    }
    if (!vals.length) return [-1, 1];
    vals.sort(function (a, b) { return a - b; });
    var loV = vals[Math.floor(vals.length * 0.02)];
    var hiV = vals[Math.floor(vals.length * 0.98)];
    if (!isFinite(loV) || !isFinite(hiV)) { loV = vals[0]; hiV = vals[vals.length - 1]; }
    if (hiV - loV < 1e-9) { hiV += 1; loV -= 1; }
    var pad = (hiV - loV) * 0.12;
    return [loV - pad, hiV + pad];
  }

  root.OptLab = root.OptLab || {};
  root.OptLab.expr = {
    compile: compile,
    compileUnary: compileUnary,
    deriv: deriv,
    deriv2: deriv2,
    sample: sample,
    autoRange: autoRange,
    tokenize: tokenize,
    parse: parse
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = root.OptLab.expr;
})(typeof window !== 'undefined' ? window : globalThis);
