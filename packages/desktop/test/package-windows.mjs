import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'win32' || !process.argv[2]) throw new Error('On Windows, provide a new destination directory.');
const output = resolve(process.argv[2]);
if (existsSync(output)) throw new Error('Destination already exists');
const root = fileURLToPath(new URL('../../..', import.meta.url));
const require = createRequire(import.meta.url);
const executable = process.env.ZHIWO_ELECTRON_EXE || require('electron');
const data = execFileSync(process.execPath, [process.env.npm_execpath || require.resolve('npm/bin/npm-cli.js'),
  'ls', '--all', '--omit=dev', '--parseable'], { cwd: root, encoding: 'utf8' });
const app = join(output, 'resources', 'app');
cpSync(dirname(executable), output, { recursive: true });
renameSync(join(output, 'electron.exe'), join(output, 'Zhiwo.exe'));
mkdirSync(app, { recursive: true });
const copy = (src, dest) => {
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest, { recursive: true });
};
const workspaces = {
  '@zhiwo/app-api': 'app-api', '@zhiwo/core': 'core', '@zhiwo/desktop': 'desktop',
  '@zhiwo/dsh-plugin': 'dsh-plugin', '@zhiwo/server': 'server', zhiwo: 'cli',
};
for (const name of Object.values(workspaces)) {
  for (const file of ['dist', 'package.json']) copy(join(root, 'packages', name, file), join(app, 'packages', name, file));
}
for (const path of new Set(data.trim().split(/\r?\n/))) {
  const rel = relative(root, path);
  if (!rel || rel.startsWith('..') || !rel.split(sep).includes('node_modules')) continue;
  const pkgJson = join(path, 'package.json');
  if (!existsSync(pkgJson)) continue;
  const { name } = JSON.parse(readFileSync(pkgJson, 'utf8'));
  if (name === '@zhiwo/desktop' || name.startsWith('@fontsource-variable/')) continue; // Vite bundles CSS subsets and licenses.
  if (Object.hasOwn(workspaces, name)) {
    copy(join(app, 'packages', workspaces[name]), join(app, rel));
  } else {
    cpSync(path, join(app, rel), { recursive: true, filter: (file) => !relative(path, file).split(sep).includes('node_modules') });
  }
}
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'zhiwo', productName: 'Zhiwo', version: '0.1.0', main: 'packages/desktop/dist/main/entry.js' }));
copy(join(root, 'LICENSE'), join(app, 'LICENSE-Zhiwo.txt'));
console.log(join(output, 'Zhiwo.exe'));
