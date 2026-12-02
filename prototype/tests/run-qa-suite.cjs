#!/usr/bin/env node
/**
 * EC WorkOrder Unified Tiered QA Runner (v1.2.2)
 *
 * Usage:
 *   /Applications/ChatGPT.app/Contents/Resources/node prototype/tests/run-qa-suite.cjs --tier=smoke --url=http://127.0.0.1:18865
 *   /Applications/ChatGPT.app/Contents/Resources/node prototype/tests/run-qa-suite.cjs --tier=full  --url=http://127.0.0.1:18865 --out=.codex/verification/2026-12-02-qa-v122-suite/qa-run-report.md
 */
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const NODE_BIN = process.execPath;
const ROOT = path.resolve(__dirname, '../..');
const MOBILE_TESTS = path.join(ROOT, 'prototype/mobile/tests');
const PLAYWRIGHT_PATH = '/Users/xiaoxiangruanjian/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright';

function parseArgs(argv) {
  const opts = {
    tier: 'smoke',
    url: 'http://127.0.0.1:18865',
    out: path.join(ROOT, '.codex/verification/2026-12-02-qa-v122-suite/qa-run-report.md'),
  };
  for (const arg of argv) {
    if (arg.startsWith('--tier=')) opts.tier = arg.slice(7);
    else if (arg.startsWith('--url=')) opts.url = arg.slice(6).replace(/\/$/, '');
    else if (arg.startsWith('--out=')) opts.out = path.resolve(ROOT, arg.slice(6));
  }
  return opts;
}

function runReplay(label, replayCase, baseUrl) {
  const start = Date.now();
  let script = execFileSync('python3', [path.join(MOBILE_TESTS, 'parity-prior.py'), replayCase], {
    cwd: path.join(ROOT, 'prototype'),
    encoding: 'utf8',
  });
  // Point all hardcoded 18889 URLs to target baseUrl
  script = script.replace(/http:\/\/127\.0\.0\.1:18889/g, baseUrl);
  const res = spawnSync(NODE_BIN, ['-'], {
    cwd: path.join(ROOT, 'prototype'),
    input: script,
    encoding: 'utf8',
    env: { ...process.env, EC_PARITY_BASE: baseUrl },
    maxBuffer: 16 * 1024 * 1024,
  });
  return {
    label,
    tier: ['p', 'wave1', 'wave2'].includes(replayCase) ? 'Tier 1 (核心7主流程)' : 'Tier 2 (模块全量回归)',
    ok: res.status === 0,
    durationSec: ((Date.now() - start) / 1000).toFixed(1),
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
  };
}

function runNodeScript(label, tier, scriptPath, baseUrl) {
  const start = Date.now();
  const res = spawnSync(NODE_BIN, [scriptPath], {
    cwd: path.join(ROOT, 'prototype'),
    encoding: 'utf8',
    env: { ...process.env, EC_PARITY_BASE: baseUrl },
    maxBuffer: 16 * 1024 * 1024,
  });
  return {
    label,
    tier,
    ok: res.status === 0,
    durationSec: ((Date.now() - start) / 1000).toFixed(1),
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
  };
}

function runServerSpaceHiddenCheck(baseUrl) {
  const start = Date.now();
  const inlineCode = `
const assert = require('node:assert/strict');
const { chromium } = require(${JSON.stringify(PLAYWRIGHT_PATH)});
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(${JSON.stringify(baseUrl + '/')}, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-login-role="ADMIN"]').filter({ visible: true }).first().click();
  await page.locator('[data-login-user]').first().click();
  await page.locator('#navList [data-page="settings"]').click();
  const serverBtnCount = await page.locator('#navList [data-settings-tab="server"]').count();
  assert.equal(serverBtnCount, 0, '服務器空間 should be hidden in Phase 1 sidebar');
  assert.equal(errs.length, 0, 'JS errors: ' + errs.join('; '));
  console.log('PASS Phase 1 側邊欄隱藏「服務器空間」校驗通過（0 JS errors）');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
`;
  const res = spawnSync(NODE_BIN, ['-e', inlineCode], {
    cwd: path.join(ROOT, 'prototype'),
    encoding: 'utf8',
  });
  return {
    label: '一期邊界 · 側邊欄隱藏「服務器空間」',
    tier: 'Tier 2 (模块全量回归)',
    ok: res.status === 0,
    durationSec: ((Date.now() - start) / 1000).toFixed(1),
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const startedAt = new Date().toISOString();
  console.log(`=== EC WorkOrder Unified QA Suite (${opts.tier}) ===`);
  console.log(`Target: ${opts.url}`);

  const results = [];
  // Tier 1: 7 Core Business Flows
  results.push(runReplay('主流程 01 · 普通報價維修（P）', 'p', opts.url));
  results.push(runReplay('主流程 02–05 · 財務分拆 / 保養 M / 緊急維修 CM / 標書 Tender', 'wave1', opts.url));
  results.push(runReplay('主流程 06–07 · M+P 雙支線 / 現場即時維修先修後補', 'wave2', opts.url));

  if (opts.tier === 'full') {
    // Tier 2: Full PC + Mobile Module Regression
    results.push(runReplay('額外專項 · 成交額 / 報價計算 / 分類 / 中標確認 / 急單撞期', 'batch2', opts.url));
    results.push(runReplay('PC 端 9 項批註整改回歸（1440×900）', 'pc', opts.url));
    results.push(runServerSpaceHiddenCheck(opts.url));
    results.push(runReplay('移動端 5 項視覺優化 ＋ 三角色（師傅/主管/CR）回歸（390×844）', 'roles', opts.url));
    results.push(
      runNodeScript(
        '移動端 7 項補齊升級（同彈框/獨立車資報銷/SR 識別/語音/滿意度/8 系統/編輯報告/派工卡片/列印預覽）',
        'Tier 2 (模块全量回归)',
        path.join(MOBILE_TESTS, 'parity-upgrade.cjs'),
        opts.url
      )
    );
  }

  const passed = results.filter(r => r.ok).length;
  const failed = results.length - passed;
  const totalSec = results.reduce((acc, r) => acc + parseFloat(r.durationSec), 0).toFixed(1);

  const lines = [
    `# EC 工單系統自動化分層回歸報告（${opts.tier.toUpperCase()}）`,
    '',
    `- **執行時間**：${startedAt}`,
    `- **測試目標**：${opts.url}`,
    `- **執行結果**：**${passed} / ${results.length} PASS**（失敗 ${failed} 項，總耗時 ${totalSec}s）`,
    '',
    '## 分項實測結果',
    '',
    '| 層級 | 測試套件 | 結果 | 耗時 | 關鍵實測摘要 |',
    '| --- | --- | --- | --- | --- |',
  ];

  for (const r of results) {
    const passLines = r.stdout.split('\n').filter(l => l.startsWith('PASS ')).length;
    const summary = r.ok
      ? `${passLines || 1} 條斷言 PASS，0 報錯`
      : `FAILED: ${(r.stderr || r.stdout).split('\n').slice(-2).join(' | ').slice(0, 140)}`;
    lines.push(`| ${r.tier} | ${r.label} | ${r.ok ? '**PASS**' : '**FAIL**'} | ${r.durationSec}s | ${summary} |`);
    console.log(`[${r.ok ? 'PASS' : 'FAIL'}] (${r.durationSec}s) ${r.label}`);
  }

  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  fs.writeFileSync(opts.out, lines.join('\n') + '\n', 'utf8');
  fs.writeFileSync(opts.out.replace(/\.md$/, '.json'), JSON.stringify({ startedAt, ...opts, passed, failed, totalSec, results }, null, 2) + '\n', 'utf8');
  console.log(`\nReport saved: ${opts.out}`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
