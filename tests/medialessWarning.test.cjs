// mediless-occupied-v1 (Nov 2026): the server's `meetingTimeRemaining` may carry `reason: "mediless-occupied"` (people
// in the room, nobody sharing audio or video). mediasfu-shared 1.6.1+ shows "This room ends in 5:00 unless someone
// shares audio or video." in every event type; this checks that every room component passes the reason through.
// Run: node tests/medialessWarning.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const files = [
  'src/components/mediasfuComponents/MediasfuGeneric.vue',
];
const wrapper = null;

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('ok - ' + name); } catch (error) { failed++; console.error('not ok - ' + name + '\n', error.message); }
};

for (const f of files) {
  check(f, () => {
    const src = fs.readFileSync(path.resolve(root, f), 'utf8');
    const at = Math.max(src.indexOf("'meetingTimeRemaining'"), src.indexOf('"meetingTimeRemaining",'));
    assert.ok(at > 0);
    const block = src.slice(at, at + 400);
    assert.ok(block.includes('async ({ timeRemaining, reason }'), 'handler reads reason');
    assert.match(block, /timeRemaining,\s+reason,/, 'handler passes reason');
  });
}

if (wrapper) {
  check('the wrapper forwards reason to mediasfu-shared', () => {
    const src = fs.readFileSync(path.resolve(root, wrapper), 'utf8');
    assert.ok(src.includes('reason?: string;'));
    assert.match(src, /sharedMeetingTimeRemaining\(\{[^}]*reason[^}]*\}\)/s);
  });
}

check('mediasfu-shared range has the reason (1.6.1+)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(root, 'package.json'), 'utf8'));
  const range = (pkg.dependencies || {})['mediasfu-shared'] || (pkg.peerDependencies || {})['mediasfu-shared'] || '';
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(range);
  assert.ok(m, range);
  const [maj, min, pat] = m.slice(1).map(Number);
  assert.ok(maj > 1 || (maj === 1 && (min > 6 || (min === 6 && pat >= 1))), range);
});

console.log(failed ? failed + ' failed' : 'all passed');
process.exitCode = failed ? 1 : 0;
