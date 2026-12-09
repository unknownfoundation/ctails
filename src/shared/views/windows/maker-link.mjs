// The named Foundation link in every product's About.
export function maker(address, label, outLink) {
  return `<p>${outLink(address, label('common.maker'))}</p>`;
}
