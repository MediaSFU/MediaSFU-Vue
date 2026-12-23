// Owner's rule: every README shows sign language near the top, now and in every later version. And it promises only
// what MediaSFU offers today.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const lines = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8').split(/\r?\n/);
const at = lines.findIndex((line) => line === '## Sign language in every conversation');
assert(at >= 0 && at < 100, 'README: the section "Sign language in every conversation" belongs near the top');
const section = lines.slice(at, lines.findIndex((line, i) => i > at && line.startsWith('## '))).join('\n');
for (const part of ['(ASL)', '(BSL)', '(beta)', 'signAssist', 'On your server', 'https://mediasfu.com/sign-language', 'https://mediasfu.com/support']) {
  assert(section.includes(part), `README, sign language: "${part}" is missing`);
}
const promised = lines.findIndex((line) => /personal sign assist|"?Sign for me"?|continuous sign|replaces? an interpreter/i.test(line));
assert(promised < 0, `README line ${promised + 1} promises something MediaSFU does not offer yet`);
console.log('README sign language: ok');
