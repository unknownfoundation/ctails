// The interface and world examples use the same tempo boundaries and token readings.
import { renderWord } from './locales.mjs';
import { readTokenMilliseconds, readTokenCount } from './tokens.mjs';
import { MOTIONS } from './content.mjs';
import { findMotion } from './sample-selection.mjs';

const UI = 'ui';
const WORLD = 'world';
const GHOST = 'ghost';
const FOREST = 'cloudforest';
const PILE_TURN = '--open-tilt';
const UI_FROM = '--d-1';
const UI_TO = '--d-3';
const WORLD_FROM = '--d-4';
const WORLD_TO = '--d-7';

export function prepareInterfaceMotions() {
  return { tempo: UI, ids: MOTIONS.filter(motion => motion.tempo === UI).map(motion => motion.id),
    bounds: { uiFrom: readTokenMilliseconds(UI_FROM), uiTo: readTokenMilliseconds(UI_TO),
      worldFrom: readTokenMilliseconds(WORLD_FROM), worldTo: readTokenMilliseconds(WORLD_TO) } };
}

export function prepareMotionSpecimen(id) {
  const motion = findMotion(id);
  const turn = readTokenCount(PILE_TURN, FOREST);
  return { motion, hasGhost: motion.tempo === WORLD && motion.stage.includes(GHOST),
    turn, durationMs: readTokenMilliseconds(motion.duration),
    turnReading: turn < 0 ? renderWord('number.negative', { value: -turn }) : turn };
}
