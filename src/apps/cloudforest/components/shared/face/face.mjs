// Portraits and source links for the rules and end report.
import { PORTRAITS } from '../../../build/paths.mjs';
import { CONFIG } from '../../../build/config.mjs';
import { service } from '../../../build/content.mjs';

const OUT_TAB = ' target="_blank" rel="noopener"';
const PORTRAIT = 72;

const portrait = (animal, attrs = '') => `<img${attrs} src="${PORTRAITS}${animal}.svg" alt="" width="${PORTRAIT}" height="${PORTRAIT}">`;
const soupHref = (serviceId, section) => {
  const card = service(serviceId).soupCard;
  return `../cloudsoup/${CONFIG.soupArea}/${card}/index.html` + (section ? '#' + card + '--' + section : '');
};

export { OUT_TAB, portrait, soupHref };
