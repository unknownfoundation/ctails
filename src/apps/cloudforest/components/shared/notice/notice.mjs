// The notices: they lie in the page, under the bar and above the board, so they cover no seat; the board moves down
// until "Got it". One for a browser that keeps nothing, one for a game open in another tab.
import { T } from '../../../build/locales.mjs';

const notice = (id, key) => `<p class="notice" role="status" id="${id}" hidden><span data-label="${key}">${T(key)}</span> <button class="btn btn-quiet" type="button" data-close="notice"><span data-label="notice.ok">${T('notice.ok')}</span></button></p>`;

export default () => `${notice('notice', 'notice.store')}
${notice('notice-settings', 'notice.settings')}
${notice('notice-history', 'notice.history')}
${notice('notice-tabs', 'notice.tabs')}
<dialog id="lost-game" class="family-sheet family-sheet-confirmation" aria-labelledby="lost-game-message"><p id="lost-game-message" data-label="notice.lost">${T('notice.lost')}</p><form class="family-sheet-actions" method="dialog"><button class="btn" autofocus><span data-label="notice.start">${T('notice.start')}</span></button></form></dialog>
<p class="notice" id="part-error" role="alert" hidden><span data-label="notice.part">${T('notice.part')}</span> <button type="button" class="btn btn-quiet"><span data-label="notice.retry">${T('notice.retry')}</span></button></p>

`;
