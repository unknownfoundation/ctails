// Pack the area IDs the quiz loads before starting a sitting.
import { createHash } from 'node:crypto';
import { constants, gzipSync } from 'node:zlib';
import { pool } from '../../apps/cloudballoon/build/content.mjs';

export function packedAreaIds() {
  const areas = Object.fromEntries(pool.areas.map(area => [area.id, area.ids]));
  return gzipSync(JSON.stringify(areas), { level: constants.Z_BEST_COMPRESSION }).toString('base64');
}

export const fingerprint=createHash('sha256').update(JSON.stringify(pool.parts)).digest('hex');
