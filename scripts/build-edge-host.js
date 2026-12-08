'use strict';

const { spawnSync } = require('child_process');
const { mkdirSync } = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'build', 'edge-native');
mkdirSync(output, { recursive: true });
const build = spawnSync('go', [
  'build', '-trimpath', '-ldflags', '-s -w', '-o', path.join(output, 'vdm-edge-host.exe'),
  './scripts/edge-native/main.go',
], {
  cwd: root,
  env: { ...process.env, GOOS: 'windows', GOARCH: 'amd64', CGO_ENABLED: '0' },
  stdio: 'inherit',
});
if (build.error) throw build.error;
process.exitCode = build.status ?? 1;
