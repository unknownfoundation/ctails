// A page's <head>: its title, description, the icon, the faces and the one stylesheet; the game's page also runs the
// one early line (the styles for a page with its script) and loads its sound and its script.
import { T } from '../../../build/locales.mjs';
import { FAMILY, LOGO } from '../../../build/paths.mjs';
import { CONFIG,TABLE_LAYOUT } from '../../../build/config.mjs';
import { EARLY,SCREEN_CLASS_SCRIPT } from '../../../build/table-opening.mjs';

const {plateBar,cardTilt,cardHeightShare,creatures,turnLight}=TABLE_LAYOUT;
export const TABLE_DIMENSIONS_STYLE=`--laid-tilt:${cardTilt.turn}deg;--card-height-share:${cardHeightShare};--light-pool-share:${turnLight.poolHeightShare};--lantern-foot-share:${TABLE_LAYOUT.centre.lanternFootShare};--owl-speech-width:${creatures.owl.speech.width}px;--owl-speech-gap:${creatures.owl.speech.gap}px;--plate-bar-offset:${plateBar.offset}px;--rung-bar-offset:${plateBar.rungOffset}px;--bar-icon:${plateBar.icon}px;--bar-mark:${plateBar.mark}px;--bar-mark-gap:${plateBar.markGap}px`;

function documentHead({ title, description, game }) {
  return `<!DOCTYPE html>
<html style="${TABLE_DIMENSIONS_STYLE}" lang="en" class="no-js" data-product="cloudforest">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T('site.tabTitle', {title, site:T('site.name')})}</title>
<meta name="description" content="${description}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${LOGO}">
<script>${SCREEN_CLASS_SCRIPT}</script>
${game ? `<script>${EARLY}</script>\n` : ''}<link rel="stylesheet" href="${FAMILY}fonts/fonts.css">
<link rel="stylesheet" href="cloudforest.css">
<link rel="stylesheet" href="components.css">
${game ? '' : '<link rel="stylesheet" href="table.css">\n'}<link rel="stylesheet" href="screens.css">
${game ? '<script id="table-style-end" src="sound.js" defer></script>\n<script src="board.js" defer></script>\n' : ''}</head>
`;
}

const tableHead = () => documentHead({ title: T('site.title', { game: T('game.' + CONFIG.firstGame) }), description: T('site.description'), game: true });
// a game's rules page is named for its game
const rulesHead = game => documentHead({ title: T('deck.title', { game: T('game.' + game) }), description: T('site.rulesDescription') });

export { documentHead, tableHead, rulesHead };
