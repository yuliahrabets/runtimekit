import { writeFileSync, readFileSync, rmSync, readdirSync } from 'fs';
import { parse } from '@babel/parser';

const __dirname = import.meta.dirname;

function getExports(filename) {
  const ast = parse(readFileSync(`${__dirname}/../${filename}`, `utf8`), {
    plugins: [`typescript`],
    sourceType: 'module',
    sourceFilename: filename,
  });
  const exports = { value: [], type: [] };
  for (const statement of ast.program.body) {
    switch (statement.type) {
      case 'ExpressionStatement':
      case 'ImportDeclaration':
        break;
      case 'ExportNamedDeclaration':
        for (const specifier of statement.specifiers) {
          const exportKind =
            specifier.exportKind === 'type' ? 'type' : (statement.exportKind ?? 'value');
          exports[exportKind].push(specifier.exported.name);
        }
        break;
      default:
        console.log(statement);
        process.exit(1);
    }
  }
  return {
    value: [...new Set(exports.value)].sort(),
    all: [...new Set([...exports.value, ...exports.type])].sort(),
  };
}

const EXPORTS_TO_RENAME = new Set([`Array`, `Object`, `Partial`, `Record`, `Tuple`]);

const baseModule = getExports(`src/index.ts`);

function buildReadonlyEsm() {
  const lines = [
    `import {`,
    ...baseModule.value.filter(v => !EXPORTS_TO_RENAME.has(v)).map(v => `  ${v},`),
    `} from "./index.mjs";`,
    `export {`,
  ];
  for (const exportName of baseModule.value) {
    if (EXPORTS_TO_RENAME.has(exportName)) {
      lines.push(`  Readonly${exportName} as ${exportName},`);
    } else {
      lines.push(`  ${exportName},`);
    }
  }
  lines.push(`};`, ``);
  return lines.join(`\n`);
}

function buildReadonlyCjs() {
  const lines = [
    `const {`,
    ...baseModule.value.filter(v => !EXPORTS_TO_RENAME.has(v)).map(v => `  ${v},`),
    `} = require("./index.cjs");`,
    `module.exports = {`,
  ];
  for (const exportName of baseModule.value) {
    if (EXPORTS_TO_RENAME.has(exportName)) {
      lines.push(`  ${exportName}: Readonly${exportName},`);
    } else {
      lines.push(`  ${exportName},`);
    }
  }
  lines.push(`};`, ``);
  return lines.join(`\n`);
}

const types = [`export {`];
for (const exportName of baseModule.all) {
  if (EXPORTS_TO_RENAME.has(exportName)) {
    types.push(`  Readonly${exportName} as ${exportName},`);
  } else {
    types.push(`  ${exportName},`);
  }
}
types.push(`} from "./index.js";`, ``);

writeFileSync(`lib/readonly.mjs`, buildReadonlyEsm());
writeFileSync(`lib/readonly.cjs`, buildReadonlyCjs());
writeFileSync(`lib/readonly.d.ts`, types.join(`\n`));

const typesSrc = readFileSync(`dist/index.d.ts`, `utf8`).replace(/\r\n/g, '\n').split('\n');
const aliasedTypes = new Set();
for (const line of typesSrc) {
  const match = /^export *\{ *([A-Za-z0-9_]+)(?: +as +[A-Za-z0-9_]+)? *\}$/.exec(line);
  if (match) {
    aliasedTypes.add(match[1]);
  }
}
const internalTypePrefix = [
  `/**`,
  ` * This is an internal type that should not be referenced directly from outside of the runtimekit package.`,
  ` * @internal`,
  ` */`,
];
writeFileSync(
  `lib/index.d.ts`,
  typesSrc
    .map(line => {
      const match = /^declare (?:(?:type)|(?:interface)) ([A-Za-z0-9_]+)[ <]/.exec(line);
      if (match && !aliasedTypes.has(match[1])) {
        console.warn(`🚨 Internal type exposed: ${match[1]}`);
        return `${internalTypePrefix.join(`\n`)}\nexport ${line}`;
      }
      return line;
    })
    .join('\n'),
);

rmSync(`dist`, { recursive: true, force: true });

const ALLOWED_FILES = new Set(
  JSON.parse(readFileSync(`package.json`, `utf8`))
    .files.filter(f => f.startsWith('lib/'))
    .map(f => f.substring('lib/'.length)),
);

const replacements = {
  _placeholder: 'a',
  _unwrap: 'b',
  _cycle: 'c',
  _deep: 'd',
  _keysFromIntersect: 'e',
  _parse: 'p',
  _test: 't',
  _serialize: 's',
  _underlyingType: 'u',
  _fields: 'f',
  _showType: 'v',
  _asMutable: 'm',
  _asReadonly: 'r',
  _pick: 'y',
  _omit: 'x',
  _partial: 'z',
};
if (Object.values(replacements).length !== new Set(Object.values(replacements)).size) {
  throw new Error(`Replacements contain duplicates`);
}
readdirSync(`lib`).forEach(f => {
  if (!ALLOWED_FILES.has(f)) {
    rmSync(`lib/${f}`, { recursive: true, force: true });
  } else if (f.endsWith('.mjs') || f.endsWith('.cjs')) {
    writeFileSync(
      `lib/${f}`,
      readFileSync(`lib/${f}`, `utf8`).replace(
        new RegExp(
          Object.keys(replacements)
            .map(r => `\\b${r}\\b`)
            .join(`|`),
          `g`,
        ),
        matched => replacements[matched],
      ),
    );
  }
});
