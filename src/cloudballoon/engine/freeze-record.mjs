// Rules and the sitting draw remain read-only after preparation.
export function freezeRecord(value) {
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) freezeRecord(item);
    Object.freeze(value);
  }
  return value;
}
