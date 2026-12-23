// The built package must load background blur only when it is used. A static import of
// @mediapipe/selfie_segmentation (a script with no exports) stops a new Vite 8 app from building.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const esm = fs.readFileSync(path.join(root, pkg.module), 'utf8');
const name = '@mediapipe/selfie_segmentation';

assert.ok(pkg.dependencies?.[name], `${name} must be a dependency, so a plain install works`);
assert.ok(!pkg.peerDependencies?.[name], `${name} must not also be a peer dependency`);
assert.ok(!new RegExp(`(from|import)\\s*["']${name}["']`).test(esm), `${pkg.module} imports ${name} at load time`);
assert.ok(new RegExp(`import\\(\\s*["']${name}["']\\s*\\)`).test(esm), `${pkg.module} never loads ${name}`);
console.log('backgroundBlurPackage.test: all checks passed');
