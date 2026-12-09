// Read the stored envelope at the adapter boundary.
import { compareStoredProgress } from './stored-progress-record.mjs';

export function readStoredProgress({ store, key, ...format }) {
  return compareStoredProgress(store.getItem(key), format);
}
