#!/usr/bin/env node
/* 命令行测试入口：node tests/run-tests.js */
'use strict';

const path = require('path');
const expr = require(path.join(__dirname, '..', 'assets/js/lib/expr.js'));
const algo = require(path.join(__dirname, '..', 'assets/js/lib/algos.js'));

require(path.join(__dirname, '..', 'assets/js/lib/util.js'));
require(path.join(__dirname, '..', 'assets/js/lib/store.js'));
require(path.join(__dirname, '..', 'assets/js/lib/note.js'));
require(path.join(__dirname, '..', 'assets/js/lib/assistant.js'));
const util = globalThis.OptLab.util;
const suite = require(path.join(__dirname, '..', 'assets/js/lib/test-suite.js'));

const results = suite.run({ expr, algo, util });
const C = process.stdout.isTTY
  ? { b: '\x1b[1m', g: '\x1b[32m', r: '\x1b[31m', d: '\x1b[90m', x: '\x1b[0m' }
  : { b: '', g: '', r: '', d: '', x: '' };

let lastGroup = '';
let pass = 0;
results.forEach((r) => {
  if (r.group !== lastGroup) {
    console.log('\n' + C.b + r.group + C.x);
    lastGroup = r.group;
  }
  const mark = r.pass ? C.g + '✓' + C.x : C.r + '✗' + C.x;
  const detail = r.pass ? C.d + r.detail + C.x : C.r + r.detail + C.x;
  console.log(`  ${mark} ${r.name}  ${detail}`);
  if (r.pass) pass++;
});

const total = results.length;
console.log('\n' + '─'.repeat(52));
console.log(`结果：${pass}/${total} 通过` + (pass === total ? ' ' + C.g + '(全部通过)' + C.x : ' ' + C.r + '(存在失败)' + C.x));
console.log('─'.repeat(52));
process.exit(pass === total ? 0 : 1);
