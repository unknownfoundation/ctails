// The masthead, large on an area's page, where it is the page's h1, with Cloud Soup's own gesture (the name alone on
// the page's yellow plate); the same drawing on a card's page, there a link to the card's area and not the h1. The
// page's script sets it at the head of the side column (a desktop) or of the page (a phone). A hidden thing: a press on
// an area's masthead's bowl, and the first short names of the area's services rise out of the soup and sink back.
import { E } from '../../build/html.mjs';
import { L } from '../../build/locales.mjs';
import { LOGO, addressFrom, areaPage } from '../../build/paths.mjs';

const LOGO_SIZE = 72;

const logo = (at, animated = false) => `<img class="mh-logo"${animated ? ' data-animated-press' : ''} src="${E(addressFrom(at, LOGO))}" alt="" width="${LOGO_SIZE}" height="${LOGO_SIZE}">`;
const mhName = () => `<span class="mh-name">${L('masthead.cloud', { attrs: ' class="mh-cloud"' })} ${L('bar.products.cloudsoup', { attrs: ' class="mh-word"' })}</span>`;

// an area's page: the h1, the bowl raising `bowlNames` (none raises nothing)
const areaMasthead = (at, bowlNames) => `<div class="mast" id="mast"><header class="mh mh-large mh-home" data-soup="${E(bowlNames.join(' '))}"><h1 class="mh-in">${logo(at,true)}${mhName()}</h1></header></div>`;

// a card's page: a link to its area's page
const cardMasthead = (at, area) => `<div class="mast" id="mast"><div class="mh mh-large mh-card"><a class="mh-in" href="${E(addressFrom(at, areaPage(area.id)))}">${logo(at)}${mhName()}</a></div></div>`;

export { areaMasthead, cardMasthead };
