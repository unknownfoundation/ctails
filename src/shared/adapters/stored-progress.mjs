// Both products compare the envelope before a product decides what it can recover.
export function compareStoredProgress(raw, { version, previousVersion, fingerprint, valid }) {
  if (raw === null) return { state: 'missing' };
  let record;
  try { record = JSON.parse(raw); }
  catch (error) {
    if (error instanceof SyntaxError) return { state: 'corrupt' };
    throw error;
  }
  if (!record || typeof record !== 'object' || Array.isArray(record)) return { state: 'corrupt' };
  if (previousVersion !== undefined && record.v === previousVersion) {
    return valid(record) ? { state: 'changed', record } : { state: 'corrupt' };
  }
  if (record.v !== version) return { state: 'format' };
  if (fingerprint !== undefined && (typeof record.fingerprint !== 'string' || !record.fingerprint) || !valid(record)) {
    return { state: 'corrupt' };
  }
  return { state: fingerprint === undefined || record.fingerprint === fingerprint ? 'current' : 'changed', record };
}

export function readStoredProgress({ store, key, ...format }) {
  return compareStoredProgress(store.getItem(key), format);
}
