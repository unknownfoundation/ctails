// The small marks the parts carry, each used from the sprite: yes and no, the mark of leaving and the arrow onward, a
// kind's shape, a badge's shape; and the four kinds in the family's order.
import { drawing } from '../../../build/drawings.mjs';
import { T } from '../../../build/locales.mjs';

const KINDS = ['what', 'when', 'which', 'how'];
const SIGN_OF = { what: 'sg-what', when: 'sg-when', which: 'sg-which', how: 'sg-how' };

const yes = () => drawing('mark', { symbol: 'mk-yes' });
const no = () => drawing('mark', { symbol: 'mk-no' });
const out = () => drawing('link-mark', { symbol: 'mk-out' });
const onward = () => drawing('link-mark', { symbol: 'mk-to' });
const sign = (kind) => drawing('sign', { kind: 's-' + kind, symbol: SIGN_OF[kind] });
const badgeSign = (symbol) => drawing('badge-sign', { symbol });
// the four kinds, each its shape beside its words
const kinds = () => KINDS.map((k) => `<li>${sign(k)}${T('kind.' + k)}</li>`).join('');

export { yes, no, out, onward, sign, badgeSign, kinds };
