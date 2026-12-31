// Build a static site for GitHub Pages.
//
// GitHub Pages serves files only, so the API routes in app/api are left out of
// this build. The source tree is not changed: everything is copied into a
// staging folder (.pages-build), built there with output: 'export', and the
// static files are copied to out/. The normal `npm run build` keeps app/api for
// server hosting.
import { cpSync, existsSync, rmSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stage = join(root, '.pages-build');
const out = join(root, 'out');
const nodeModules = join(root, 'node_modules');
const nextBin = join(nodeModules, 'next', 'dist', 'bin', 'next');

const FILES = [
  'next.config.ts',
  'postcss.config.mjs',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'next-env.d.ts',
];
const FOLDERS = ['components', 'hooks', 'lib', 'public'];

function clean() {
  rmSync(stage, { recursive: true, force: true });
}

function linkNodeModules() {
  const link = join(stage, 'node_modules');
  symlinkSync(nodeModules, link, process.platform === 'win32' ? 'junction' : 'dir');
}

clean();
try {
  cpSync(join(root, 'app'), join(stage, 'app'), {
    recursive: true,
    filter: (source) => {
      const rel = source.slice(root.length + 1).replace(/\\/g, '/');
      return rel !== 'app/api' && !rel.startsWith('app/api/');
    },
  });
  for (const folder of FOLDERS) {
    const source = join(root, folder);
    if (existsSync(source)) cpSync(source, join(stage, folder), { recursive: true });
  }
  for (const file of FILES) {
    const source = join(root, file);
    if (!existsSync(source)) continue;
    cpSync(source, join(stage, file));
  }
  linkNodeModules();

  const result = spawnSync(process.execPath, [nextBin, 'build'], {
    cwd: stage,
    stdio: 'inherit',
    env: {
      ...process.env,
      GITHUB_PAGES: 'true',
      NEXT_PUBLIC_STATIC_EXPORT: process.env.NEXT_PUBLIC_STATIC_EXPORT || '1',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  });

  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
  } else {
    rmSync(out, { recursive: true, force: true });
    cpSync(join(stage, 'out'), out, { recursive: true });
    console.log('Static site written to out/');
  }
} finally {
  clean();
}
