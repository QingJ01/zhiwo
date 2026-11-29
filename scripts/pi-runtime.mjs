import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { promisify } from 'node:util';
import { build, version as esbuildVersion } from 'esbuild';
import { rollup, VERSION as rollupVersion } from 'rollup';
import { dts } from 'rollup-plugin-dts';
import ts from 'typescript';

const root = join(import.meta.dirname, '..');
const packageDir = join(root, 'packages', 'pi-runtime');
const outputDir = join(packageDir, 'runtime');
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const upstream = await readJson(join(packageDir, 'upstream.json'));
const scope = '@earendil-works';
const packageNames = Object.keys(upstream.packages);
const publishedPackages = new Set(packageNames.map((name) => `${scope}/${name}`));
const externalImports = ['node:fs/promises', 'node:os', 'node:path', 'node:sqlite'];
const artifactNames = ['index.mjs', 'index.d.mts', 'THIRD_PARTY_NOTICES.txt'];
const banner = `// Generated from Pi ${upstream.version} by scripts/pi-runtime.mjs. See THIRD_PARTY_NOTICES.txt.\n`;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const unpack = promisify(execFile);

async function fetchVerified(url, integrity) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error(`Cannot download ${url} (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(`sha512-${createHash('sha512').update(bytes).digest('base64')}`, integrity, url);
  return bytes;
}

async function extractPackage(workDir, name) {
  const scoped = `${scope}/${name}`;
  const file = `${name}-${upstream.version}.tgz`;
  const bytes = await fetchVerified(`https://registry.npmjs.org/${scoped}/-/${file}`, upstream.packages[name]);
  const archive = join(workDir, file);
  const destination = join(workDir, 'node_modules', scoped);
  await mkdir(destination, { recursive: true });
  await writeFile(archive, bytes);
  await unpack('tar', ['-xzf', archive, '--strip-components', '1', '-C', destination]);
  const manifest = await readJson(join(destination, 'package.json'));
  assert.equal(manifest.name, scoped);
  assert.equal(manifest.version, upstream.version);
  assert.equal(manifest.license, 'MIT');
}

async function replaceExact(file, before, after) {
  const source = await readFile(file, 'utf8');
  assert.equal(source.split(before).length, 2, `Expected one occurrence in ${file}: ${before}`);
  await writeFile(file, source.replace(before, after));
}

async function narrowTransport(workDir) {
  const ai = join(workDir, 'node_modules', scope, 'pi-ai', 'dist');
  // Keep the exact two built-in auth-helper imports visible to esbuild and the generated artifact audit.
  const context = join(ai, 'auth', 'context.js');
  for (const builtin of ['node:fs/promises', 'node:os']) {
    await replaceExact(context, `importNodeModule("${builtin}")`, `import("${builtin}")`);
  }
  // The private transport takes generic stream options. Ignore vendor-specific option types in the declaration.
  await replaceExact(join(ai, 'types.d.ts'),
    'TApi extends keyof ApiOptionsMap ? ApiOptionsMap[TApi] : StreamOptions & Record<string, unknown>;',
    'StreamOptions & Record<string, unknown>;');
}

const allowPinnedPackages = {
  name: 'pinned-pi-packages',
  setup(bundler) {
    bundler.onResolve({ filter: /^[^./]/ }, ({ path }) => {
      const name = path.split('/').slice(0, path.startsWith('@') ? 2 : 1).join('/');
      if (!publishedPackages.has(name)) return { path, external: true };
    });
  },
};

function contributingPackage(file) {
  const [modules, owner, name, directory] = file.split('/');
  assert.equal(modules, 'node_modules', file);
  assert.equal(owner, scope, file);
  assert.ok(publishedPackages.has(`${owner}/${name}`), file);
  assert.equal(directory, 'dist', file);
  return name;
}

async function bundleRuntime(workDir) {
  const generated = await build({
    absWorkingDir: workDir,
    entryPoints: ['entry.ts'],
    outfile: 'index.mjs',
    format: 'esm',
    platform: 'node',
    target: 'node22.19',
    bundle: true,
    treeShaking: true,
    legalComments: 'eof',
    metafile: true,
    write: false,
    plugins: [allowPinnedPackages],
  });
  const metadata = generated.metafile.outputs['index.mjs'];
  assert.deepEqual([...new Set(metadata.imports.map(({ path }) => path))].sort(), externalImports);
  const sources = {};
  for (const file of Object.keys(metadata.inputs).sort()) {
    const { bytesInOutput } = metadata.inputs[file];
    if (file === 'entry.ts' || bytesInOutput === 0) continue;
    sources[file] = bytesInOutput;
  }
  return { text: banner + generated.outputFiles[0].text, sources };
}

async function bundleTypes(workDir) {
  const bundle = await rollup({
    input: join(workDir, 'entry.d.ts'),
    external: (id) => /^[a-z@]/.test(id) && !id.startsWith(`${scope}/`),
    plugins: [dts({
      respectExternal: true,
      compilerOptions: { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext },
    })],
    onwarn(warning) { throw new Error(warning.message); },
  });
  try {
    const { output: [chunk] } = await bundle.generate({ format: 'es' });
    assert.deepEqual(chunk.imports, []);
    const sources = Object.keys(chunk.modules)
      .map((file) => relative(workDir, file).split(sep).join('/'))
      .filter((file) => file !== 'entry.d.ts')
      .sort();
    return { text: banner + chunk.code, sources };
  } finally {
    await bundle.close();
  }
}

async function generate() {
  const workDir = await realpath(await mkdtemp(join(tmpdir(), 'zhiwo-pi-runtime-')));
  try {
    const [license] = await Promise.all([
      fetchVerified(upstream.license.url, upstream.license.integrity),
      ...packageNames.map((name) => extractPackage(workDir, name)),
    ]);
    const typeBoxLicense = await readFile(join(workDir, 'node_modules', scope, 'pi-schema', 'THIRD_PARTY_NOTICES', 'typebox-LICENSE'), 'utf8');
    const entry = await readFile(join(packageDir, 'src', 'entry.ts'), 'utf8');
    await Promise.all([
      writeFile(join(workDir, 'package.json'), '{"type":"module"}\n'),
      writeFile(join(workDir, 'entry.ts'), entry),
      writeFile(join(workDir, 'entry.d.ts'), entry),
      narrowTransport(workDir),
    ]);
    const [runtime, types] = await Promise.all([bundleRuntime(workDir), bundleTypes(workDir)]);
    const notices = `${packageNames.map((name) => `${scope}/${name} ${upstream.version}`).join('\n')}\n\n` +
      `Source: https://github.com/earendil-works/pi/tree/v${upstream.version}\n\n${license.toString('utf8').trimEnd()}\n\n` +
      `----- TypeBox code included by pi-schema -----\n\n${typeBoxLicense.trimEnd()}\n`;
    const artifacts = { 'index.mjs': runtime.text, 'index.d.mts': types.text, 'THIRD_PARTY_NOTICES.txt': notices };
    const manifest = {
      upstream,
      tools: { esbuild: esbuildVersion, rollup: rollupVersion, typescript: ts.version },
      externalImports,
      runtimeSources: runtime.sources,
      typeSources: types.sources,
      files: Object.fromEntries(artifactNames.map((name) => [name, sha256(artifacts[name])])),
    };
    return { ...artifacts, 'manifest.json': `${JSON.stringify(manifest, null, 2)}\n` };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

function importedModules(source) {
  const file = ts.createSourceFile('index.mjs', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const imports = new Set();
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      imports.add(node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const [specifier] = node.arguments;
        assert.ok(specifier && ts.isStringLiteralLike(specifier), 'Runtime contains a computed import');
        imports.add(specifier.text);
      }
      assert.ok(!ts.isIdentifier(node.expression) || !['require', '__require', 'createRequire'].includes(node.expression.text),
        'Runtime contains an unchecked require()');
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return [...imports].sort();
}

const forbiddenDependency = /^(?:@earendil-works\/|@anthropic-ai\/|@aws-sdk\/|@google\/(?:genai|generative-ai)$|@smithy\/|openai$)/;

function checkDependencyPath(path) {
  const name = /node_modules\/(?:@[^/]+\/)?[^/]+/g;
  for (const [entry] of path.matchAll(name)) {
    assert.ok(!forbiddenDependency.test(entry.slice('node_modules/'.length)), `Unexpected dependency: ${path}`);
  }
}

async function verify() {
  const manifest = await readJson(join(outputDir, 'manifest.json'));
  assert.deepEqual(manifest.upstream, upstream);
  assert.deepEqual(manifest.externalImports, externalImports);
  const packages = new Set(Object.keys(manifest.runtimeSources).map(contributingPackage));
  assert.deepEqual(packages, new Set(packageNames));
  for (const file of Object.keys(manifest.runtimeSources)) {
    const providerCode = file.startsWith(`node_modules/${scope}/pi-ai/dist/api/`) || file.startsWith(`node_modules/${scope}/pi-ai/dist/providers/`);
    assert.ok(!providerCode || file.endsWith('/pi-ai/dist/api/lazy.js'), `Unexpected Pi provider code: ${file}`);
  }
  manifest.typeSources.forEach(contributingPackage);
  const artifacts = Object.fromEntries(await Promise.all(artifactNames.map(async (name) => {
    const bytes = await readFile(join(outputDir, name));
    assert.equal(sha256(bytes), manifest.files[name], `Incorrect hash for ${name}`);
    return [name, bytes.toString('utf8')];
  })));
  assert.deepEqual(importedModules(artifacts['index.mjs']), externalImports);
  const types = ts.preProcessFile(artifacts['index.d.mts'], true, false);
  assert.deepEqual([...types.importedFiles, ...types.referencedFiles, ...types.typeReferenceDirectives], []);
  assert.match(artifacts['THIRD_PARTY_NOTICES.txt'], /Copyright \(c\) 2026 Earendil Inc\./);
  assert.match(artifacts['THIRD_PARTY_NOTICES.txt'], /Copyright \(c\) 2017-2026 Haydn Paterson/);

  const lock = await readJson(join(root, 'package-lock.json'));
  Object.keys(lock.packages).forEach(checkDependencyPath);
  const distribution = await readJson(join(packageDir, 'package.json'));
  assert.deepEqual({ ...distribution.dependencies, ...distribution.optionalDependencies, ...distribution.peerDependencies }, {});
}

async function verifyAsar(path) {
  const { extractFile, listPackage } = await import('@electron/asar');
  const archiveEntries = listPackage(path).map((name) => name.replaceAll('\\', '/').replace(/^\//, ''));
  archiveEntries.forEach(checkDependencyPath);
  for (const file of [...artifactNames, 'manifest.json']) {
    const entry = `node_modules/@zhiwo/pi-runtime/runtime/${file}`;
    assert.equal(sha256(extractFile(path, entry)), sha256(await readFile(join(outputDir, file))), entry);
  }
  for (const entry of ['dist/worker/chat-worker.js', 'node_modules/zhiwo/dist/bin.js']) {
    assert.ok(archiveEntries.includes(entry), `Missing desktop module: ${entry}`);
  }
  console.log('Packaged desktop ASAR verified');
}

const mode = process.argv[2];
assert.ok(['--verify', '--reproduce', '--update'].includes(mode), 'Use --verify, --reproduce, or --update');
if (mode === '--update') {
  const artifacts = await generate();
  await mkdir(outputDir, { recursive: true });
  for (const [name, contents] of Object.entries(artifacts)) await writeFile(join(outputDir, name), contents);
}
await verify();
if (process.argv[3] === '--asar') await verifyAsar(process.argv[4]);
if (mode === '--reproduce') {
  const generated = await generate();
  for (const [name, contents] of Object.entries(generated)) {
    assert.equal(sha256(await readFile(join(outputDir, name))), sha256(contents), `${name} did not reproduce`);
  }
}
console.log(`Pi Durable ${upstream.version} distribution verified`);
