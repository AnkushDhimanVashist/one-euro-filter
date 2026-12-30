// Builds src twice: ES modules in dist/esm, CommonJS in dist/cjs.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const tsc = (...args) =>
  execFileSync('npx', ['tsc', ...args], { stdio: 'inherit' });

rmSync('dist', { recursive: true, force: true });
tsc('-p', 'tsconfig.json');

// NodeNext picks the module format from the nearest package.json, so the
// CommonJS build compiles a copy of src that sits next to a "commonjs" one.
const tmp = '.build-cjs';
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp);
cpSync('src', `${tmp}/src`, { recursive: true });
writeFileSync(`${tmp}/package.json`, '{ "type": "commonjs" }\n');
writeFileSync(
  `${tmp}/tsconfig.json`,
  JSON.stringify({
    extends: '../tsconfig.json',
    compilerOptions: { rootDir: 'src', outDir: '../dist/cjs' },
    include: ['src'],
  })
);
try {
  tsc('-p', `${tmp}/tsconfig.json`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
writeFileSync('dist/cjs/package.json', '{ "type": "commonjs" }\n');
