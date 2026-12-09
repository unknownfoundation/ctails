// A lone entry starts in the first track. Tables span the section, and nested entries stay in their parent's track.
export function resolveSectionColumns(kind, count) {
  return kind === 'table' || kind === 'nested' || count < 2 ? 1 : 2;
}
