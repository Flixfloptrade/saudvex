// Minimal, zero-dependency .env loader.
// Reads KEY=VALUE pairs from a .env file in the project root into process.env.
// Values already present in the environment are never overwritten, so real
// deployment variables always win. If .env is absent this module is a no-op.

import fs from 'node:fs';
import path from 'node:path';

export function loadEnv(file = path.join(process.cwd(), '.env')) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    return false; // no .env — rely on defaults / real environment variables
  }

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;

    const key = trimmed.slice(0, eq).trim();
    if (!key) continue;

    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) process.env[key] = value;
  }

  return true;
}

loadEnv();

export default loadEnv;
