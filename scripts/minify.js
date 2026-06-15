import { readFileSync, writeFileSync } from 'fs';
import { minify } from 'terser';
import { format } from 'prettier';

async function minifyFile(path, module) {
  const source = readFileSync(path, 'utf8');
  const result = await minify(source, {
    module,
    ecma: 2020,
    keep_classnames: true,
    keep_fnames: true,
    compress: {
      passes: 20,
      inline: 0,
      pure_getters: true,
      hoist_funs: true,
      unsafe_arrows: true,
      unsafe_comps: true,
      unsafe_math: true,
      unsafe_methods: true,
    },
    mangle: true,
  });

  if (!result.code) {
    throw new Error(`Terser failed to minify ${path}`);
  }

  writeFileSync(
    path,
    await format(result.code, { parser: 'babel', tabWidth: 2, singleQuote: false }),
  );
}

await minifyFile('lib/index.mjs', true);
await minifyFile('lib/index.cjs', false);
