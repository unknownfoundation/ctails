// A short marked word keeps the real build's button lengths and byte budgets meaningful. Slots stay outside
// the marks so that filling one can never grant a literal from code the provenance of a locale word.
const TOKEN = /\{\w+\}|[\p{L}\p{N}\p{M}]+|[^\s]/gu;
const SLOT = /\{\w+\}/g;
const POINTER = /^@[a-z]+:[\w.-]+$/;

export function markFormat(value, form = '', reorder = true) {
  const slots = value.match(SLOT) ?? [];
  if (reorder && slots.length > 1) slots.push(slots.shift());
  let next = 0;
  let marked = false;
  const text = value.replace(TOKEN, token => {
    if (/^\{\w+\}$/.test(token)) return slots[next++];
    marked = true;
    const initial = token.match(/\p{L}/u)?.[0] ?? 'x';
    return `⟦${initial}${form}⟧`;
  });
  // Adjacent words and punctuation share delimiters. A slot between them always keeps its own boundary.
  return form && !marked ? text + `⟦${form}⟧` : text.replaceAll('⟧⟦', '');
}

export function pseudoLocale(value, file, reorder = true, site) {
  function visit(node, path, form = '') {
    if (typeof node === 'string') {
      // System resolves these references through the product or family locale after reading its own.
      if (file.startsWith('src/apps/system/') && POINTER.test(node)) return node;
      // The products link to this address. System also prints it as a locale word on the design sheet.
      if (site !== 'system' && file === 'src/family/locales/about.json' && path.join('.') === 'foot.makerAddress') return node;
      return markFormat(node, form, reorder);
    }
    if (Array.isArray(node)) return node.map((item, index) => visit(item, [...path, index]));
    if (node === null || typeof node !== 'object') return node;
    const plural = typeof node.one === 'string' && typeof node.many === 'string';
    return Object.fromEntries(Object.entries(node).map(([key, child]) => {
      // about.order addresses the keys of about.parts. The displayed array about.foot.lines is translated.
      if (key.startsWith('_') || (!path.length && key === 'order' && file === 'src/family/locales/about.json')) return [key, child];
      const suffix = plural && key === 'one' ? 'One' : plural && key === 'many' ? 'Many' : '';
      return [key, visit(child, [...path, key], suffix)];
    }));
  }
  return visit(value, []);
}
