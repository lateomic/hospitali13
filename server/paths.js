import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function fromRoot(...parts) {
  return path.join(rootDir, ...parts);
}

export function resolveDataPath(value, fallback) {
  const configured = value || fallback;
  return path.isAbsolute(configured) ? configured : path.join(rootDir, configured);
}
