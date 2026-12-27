/** node artefatto/costruisci.mjs: prepara in artefatto/pagina la dimostrazione da pubblicare. */
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), out = path.join(here, 'pagina');
const local = (s) => s.replaceAll('"/fonts/', '"fonts/');
const swap = {
  name: 'dimostrazione',
  setup(b) {
    b.onResolve({ filter: /^(next\/link|next\/navigation|@\/server\/actions\/.*)$/ }, () => ({ path: path.join(here, 'fonti/next.tsx') }));
    b.onLoad({ filter: /components\/menu\/theme\.ts$/ }, async (a) => ({ contents: (await readFile(a.path, 'utf8')).replace('url("/fonts/', 'url("fonts/'), loader: 'ts' }));
    b.onLoad({ filter: /lib\/media\.ts$/ }, async (a) => ({ contents: (await readFile(a.path, 'utf8')).replace('`/media/', '`foto/'), loader: 'ts' }));
  },
};
const common = { bundle: true, format: 'iife', target: 'es2022', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, tsconfig: path.join(root, 'tsconfig.json'), plugins: [swap], legalComments: 'none', logLevel: 'warning' };

await mkdir(out, { recursive: true });
await Promise.all([
  build({ ...common, minify: true, entryPoints: { schermo: path.join(here, 'fonti/schermo.tsx') }, outdir: out }),
  build({ ...common, minify: true, globalName: 'Locale', entryPoints: { locale: path.join(here, 'fonti/locale.ts') }, outdir: out }),
  cp(path.join(root, 'public/fonts'), path.join(out, 'fonts'), { recursive: true }),
]);
const css = await compile(await readFile(path.join(root, 'src/app/globals.css'), 'utf8'), { base: path.join(root, 'src/app'), onDependency() {} });
const scanner = new Scanner({ sources: [{ base: path.join(root, 'src/components'), pattern: '**/*.tsx', negated: false }] });
await writeFile(path.join(out, 'base.css'), local(css.build(scanner.scan())));
for (const [name, title] of [['menu', 'Menù'], ['cucina', 'Cucina'], ['sala', 'Sala']])
  await writeFile(path.join(out, `${name}.html`), `<!DOCTYPE html>
<html lang="it" data-schermo="${name}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title>
<link rel="stylesheet" href="base.css"><link rel="stylesheet" href="schermo.css"></head>
<body class="antialiased"><div id="app"></div><script src="schermo.js"></script></body>
</html>
`);
