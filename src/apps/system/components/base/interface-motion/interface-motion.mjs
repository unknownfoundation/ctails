// The interface's motions, the three every part of the base uses (content/motions.json, tempo "ui"), with the span of
// the interface's tempo and of a world's, read from the family's scale.
import { T } from '../../../build/locales.mjs';
import { ms } from '../../../build/tokens.mjs';
import { MOTIONS } from '../../../build/content.mjs';
import { motionList } from '../../sheet/motion-demo/motion-demo.mjs';
import { sub } from '../../sheet/sections/sections.mjs';

const UI = 'ui';
// the steps of the scale where each tempo starts and ends
const UI_FROM = '--d-1';
const UI_TO = '--d-3';
const WORLD_FROM = '--d-4';
const WORLD_TO = '--d-7';

function motionPart() {
  const lead = T('motion.lead', { uiFrom: ms(UI_FROM), uiTo: ms(UI_TO), worldFrom: ms(WORLD_FROM), worldTo: ms(WORLD_TO) });
  return sub('b-motion', T('motion.heading'), lead, motionList(MOTIONS.filter((m) => m.tempo === UI).map((m) => m.id), UI));
}

export { motionPart };
