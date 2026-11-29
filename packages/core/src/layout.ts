import { createHash } from 'node:crypto';
import { join } from 'node:path';

/**
 * Where Zhiwo keeps everything that is not the user's Markdown: indexes,
 * caches, logs, locks, config. The directory name is decided here and nowhere
 * else; what each file in it is, and which module owns it, is listed in
 * docs/architecture.md ("状态归谁管").
 */
export const STATE_DIR = '.zhiwo';

/** Path of a state file or directory: `statePath(root, 'index.sqlite')`, `statePath(root, 'queue', 'failed')`. */
export function statePath(root: string, ...parts: string[]): string {
  return join(root, STATE_DIR, ...parts);
}

/** Where the DeepSeek Harness plugin leaves the turns it sees, one JSONL file per session, until they are ingested. */
export function dshTranscriptsPath(root: string): string {
  return statePath(root, 'transcripts', 'dsh');
}

/** The file one dsh session's turns go to. */
export function dshTranscriptFile(root: string, sessionId: string): string {
  return join(dshTranscriptsPath(root), `${sessionId.replace(/[^A-Za-z0-9._-]/g, '-')}.jsonl`);
}

/** The lock every mutation of the vault holds (see lock.ts). One path, so every writer contends on the same file. */
export function writeLockPath(root: string): string {
  return statePath(root, 'write.lock');
}

interface AppExtractionIdentity {
  sourceId: string;
  sourceGeneration: number;
  turnId: string;
  digest: string;
}

/** Archive work belongs to an exact version of a locally accepted app turn. */
export function appExtractionOperationId(turn: AppExtractionIdentity): string {
  return createHash('sha256').update(JSON.stringify([
    turn.sourceId, turn.sourceGeneration, turn.turnId, turn.digest,
  ])).digest('hex');
}

export function appExtractionPlanDirectory(root: string): string {
  return statePath(root, 'app-extract');
}

export const APP_EXTRACTION_SLOTS = 20;

/** Addresses a candidate's record and recovery effects independently of the operation manifest. */
export function appExtractionSlot(operationId: string, index: number): { key: string; id: string } {
  const key = createHash('sha256').update(JSON.stringify([operationId, index])).digest('hex');
  return { key, id: `archive-${key.slice(0, 32)}` };
}

export function appExtractionPlanPath(root: string, turn: AppExtractionIdentity): string {
  return join(appExtractionPlanDirectory(root), `${appExtractionOperationId(turn)}.md`);
}
