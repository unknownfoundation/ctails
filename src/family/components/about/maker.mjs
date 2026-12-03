// The named Foundation link in every product's About.
export const MAKER_PART = 'maker';

export function maker(address, label, outLink) {
  return `<p>${outLink(address, label('common.maker'))}</p>`;
}
