// Runs Vitest from the folder's real path. Windows terminals (VS Code's included)
// often start in "d:\..." while Node resolves files to "D:\..."; Vitest then
// loads itself twice and reports "failed to find the current suite".
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import path from 'node:path';

const root = realpathSync.native(path.join(import.meta.dirname, '..'));
const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');
const args = process.argv.length > 2 ? process.argv.slice(2) : ['run'];
const { status } = spawnSync(process.execPath, [vitest, ...args], { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
