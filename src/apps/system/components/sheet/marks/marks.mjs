// The small marks the parts carry, each used from the sprite: yes and no, the mark of leaving and the arrow onward, a
// kind's shape, a badge's shape; and the four kinds in the family's order.
import { renderDrawing } from '../../../build/drawings.mjs';
import { renderWord } from '../../../build/locales.mjs';

const KINDS = ['what', 'when', 'which', 'how'];
const SIGN_OF = { what: 'sg-what', when: 'sg-when', which: 'sg-which', how: 'sg-how' };

const renderYesMark = () => renderDrawing('mark', { symbol: 'mk-yes' });
const renderNoMark = () => renderDrawing('mark', { symbol: 'mk-no' });
const renderLeavingMark = () => renderDrawing('link-mark', { symbol: 'mk-out' });
const renderOnwardMark = () => renderDrawing('link-mark', { symbol: 'mk-to' });
const renderSign = (kind) => renderDrawing('sign', { kind: 's-' + kind, symbol: SIGN_OF[kind] });
const renderBadgeSign = (symbol) => renderDrawing('badge-sign', { symbol });
// the four kinds, each its shape beside its words
const renderKindShapes = () => KINDS.map((kind) => `<li>${renderSign(kind)}${renderWord('kind.' + kind)}</li>`).join('');

export { renderYesMark, renderNoMark, renderLeavingMark, renderOnwardMark, renderSign, renderBadgeSign, renderKindShapes };
