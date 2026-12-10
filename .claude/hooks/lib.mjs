// Shared helpers for Claude Code hooks.
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** Reads the JSON that Claude Code passes to the hook via stdin. */
export function readInput() {
  try {
    const raw = readFileSync(0, 'utf8').replace(/^\uFEFF/, ''); // BOM from PowerShell
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Project root. */
export function projectRoot(input = {}) {
  return path.resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
}

/** Path relative to the project root, with forward slashes. null if the file is outside the project. */
export function relPath(root, filePath) {
  if (!filePath) return null;
  const abs = path.resolve(root, filePath);
  const rel = path.relative(root, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return rel.split(path.sep).join('/');
}

/** All new text the tool is about to write (Write / Edit / MultiEdit). */
export function incomingText(toolInput = {}) {
  const parts = [];
  if (typeof toolInput.content === 'string') parts.push(toolInput.content);
  if (typeof toolInput.new_string === 'string') parts.push(toolInput.new_string);
  if (Array.isArray(toolInput.edits)) {
    for (const e of toolInput.edits) if (typeof e?.new_string === 'string') parts.push(e.new_string);
  }
  return parts.join('\n');
}

/** End the hook with a message for Claude (exit 2 = block / feedback). */
export function fail(message) {
  process.stderr.write(message.endsWith('\n') ? message : message + '\n');
  process.exit(2);
}
