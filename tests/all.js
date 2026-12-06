// Zero-dependency unified test runner for Type Game.
// Runs tests/words.js and all offline Chrome CDP suites, prints a summary table,
// and exits non-zero if any suite fails.
// Usage: node tests/all.js [--fast] [filter...]
//   --fast    Skip the full-run bot (run-cdp.js)
//   filter    Optional substring(s) to run only matching suite names
const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SUITES = [
  { name: 'words',         args: ['tests/words.js'] },
  { name: 'menu-cdp',      args: ['tests/menu-cdp.js'] },
  { name: 'parry-cdp',     args: ['tests/parry-cdp.js'] },
  { name: 'features-cdp',  args: ['tests/features-cdp.js'] },
  { name: 'enemy-art-cdp', args: ['tests/enemy-art-cdp.js'] },
  { name: 'mobile-cdp',    args: ['tests/mobile-cdp.js'] },
  { name: 'run-cdp',       args: ['tests/run-cdp.js', 'th', '1'], slow: true },
];

const argv = process.argv.slice(2);
const fast = argv.includes('--fast');
const filters = argv.filter(a => a !== '--fast');

const selected = SUITES.filter(s => {
  if (fast && s.slow) return false;
  if (filters.length && !filters.some(f => s.name.includes(f))) return false;
  return true;
});

if (!selected.length) {
  console.error('No test suites matched:', filters.join(', '));
  process.exit(1);
}

const fmtSec = ms => (ms / 1000).toFixed(1) + 's';
const results = [];
const tAll = Date.now();

console.log(`Running ${selected.length} test suite(s)...\n`);

for (const suite of selected) {
  const t0 = Date.now();
  const res = spawnSync(process.execPath, suite.args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    timeout: 180000,
  });
  const ms = Date.now() - t0;
  const ok = res.status === 0 && !res.error;
  results.push({ name: suite.name, ok, ms, status: res.status, error: res.error, stdout: res.stdout || '', stderr: res.stderr || '' });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${suite.name.padEnd(16)} (${fmtSec(ms)})`);
  if (!ok) {
    if (res.error) console.error('  error:', res.error.message);
    const lines = (res.stdout + '\n' + res.stderr).trim().split(/\r?\n/).filter(Boolean);
    const failLines = lines.filter(l => /\bFAIL\b|Error|errors \[.+|TypeError|SyntaxError/i.test(l));
    const shown = failLines.length ? failLines.slice(0, 12) : lines.slice(-12);
    for (const l of shown) console.error('  | ' + l);
  }
}

const totalMs = Date.now() - tAll;
const passed = results.filter(r => r.ok).length;
const failed = results.length - passed;

console.log('\n' + '-'.repeat(42));
console.log(`${'Suite'.padEnd(18)} ${'Status'.padEnd(8)} Duration`);
console.log('-'.repeat(42));
for (const r of results) {
  console.log(`${r.name.padEnd(18)} ${(r.ok ? 'PASS' : 'FAIL').padEnd(8)} ${fmtSec(r.ms)}`);
}
console.log('-'.repeat(42));
console.log(`Total: ${passed}/${results.length} passed, ${failed} failed (${fmtSec(totalMs)})`);

process.exit(failed ? 1 : 0);
