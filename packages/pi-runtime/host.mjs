import process from 'node:process';

/** Check the worker's Node version before loading Pi or opening its storage. */
export function supportsPiRuntime(nodeVersion = process.versions.node) {
  const version = /^(\d+)\.(\d+)\.\d+$/.exec(nodeVersion);
  if (!version) return false;
  const major = Number(version[1]);
  const minor = Number(version[2]);
  if (major < 22 || (major === 22 && minor < 19)) return false;
  return typeof process.getBuiltinModule('node:sqlite')?.DatabaseSync === 'function';
}
