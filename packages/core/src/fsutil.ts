import { chmodSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Write a file so that a reader never sees half of it and a crash never leaves
 * half of it: write a sibling temp file, then rename over the target. The temp
 * name carries the pid, so two processes writing the same path cannot share one.
 */
export function atomicWrite(path: string, text: string, mode?: number): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, text, { encoding: 'utf8', mode });
  if (mode !== undefined) chmodSync(tmp, mode);
  renameSync(tmp, path);
}
