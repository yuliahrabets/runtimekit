import typescript from 'rollup-plugin-typescript2';
import prettier from 'rollup-plugin-prettier';
import pkg from './package.json';

export default {
  input: {
    index: 'src/index.ts',
  },
  output: [
    {
      dir: 'lib/',
      entryFileNames: '[name].mjs',
      chunkFileNames: 'chunk-[hash].mjs',
      format: 'es',
    },
    {
      dir: 'lib/',
      entryFileNames: '[name].cjs',
      chunkFileNames: 'chunk-[hash].cjs',
      format: 'cjs',
      exports: 'named',
    },
  ],
  external: [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.peerDependencies || {})],
  plugins: [
    typescript({
      typescript: require('typescript'),
    }),
    prettier({
      tabWidth: 2,
      singleQuote: false,
      parser: 'babel',
    }),
  ],
};
