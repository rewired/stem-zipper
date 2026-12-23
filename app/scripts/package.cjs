#!/usr/bin/env node
const { spawnSync } = require('node:child_process');

const platformScriptMap = {
  win32: 'package:win',
  linux: 'package:linux',
  darwin: 'package:mac',
};

const targetScript = platformScriptMap[process.platform];

if (!targetScript) {
  console.error(
    `Unsupported platform "${process.platform}". Use pnpm run package:win, pnpm run package:linux, or pnpm run package:mac instead.`
  );
  process.exit(1);
}

const pnpmExecutable = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const result = spawnSync(pnpmExecutable, ['run', targetScript], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (result.error) {
  console.error(result.error.message);
}

process.exit(result.status ?? 1);
