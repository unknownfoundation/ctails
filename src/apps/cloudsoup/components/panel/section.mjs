// Section addresses keep deep links to a service card.
// A lone entry starts in the first track. Tables span the section, and nested entries stay in their parent's track.
function sectionColumns(kind, count) {
  return kind === 'table' || kind === 'nested' || count < 2 ? 1 : 2;
}

function detailSection({ id, title, body, heading = 'h3', attrs = ' class="sec"', aliases = [], afterBody = '' }) {
  const headId = id + '--h';
  const targets = aliases.map(alias => `<span id="${alias}" class="section-alias"></span>`).join('');
  return `<section${attrs} id="${id}" aria-labelledby="${headId}">${targets}<div class="sec-head"><${heading} id="${headId}" tabindex="-1">${title}</${heading}></div>${body}${afterBody}</section>`;
}

export { detailSection, sectionColumns };
