// A retirement's status on the day shown and the group that holds that status.
import { FIELD_ENDS, STATE_AHEAD, STATE_GONE, STATE_UNDATED } from '../../../cloudsunset/chronology/register-vocabulary.mjs';

const ENDED = 'ended', ENDING = 'ending';
const GROUP_OF = Object.freeze({ [ENDING]: STATE_AHEAD, [ENDED]: STATE_GONE, 'closed-to-new': STATE_UNDATED, announced: STATE_UNDATED });

export function groupOf(state) {
  if (!Object.hasOwn(GROUP_OF, state)) throw new Error(`Retirement status ${state} has no group on the page`);
  return GROUP_OF[state];
}

export function stateOn(retirement, day) {
  const ends = retirement[FIELD_ENDS];
  if (ends === null) return retirement.status;
  return ends <= day ? ENDED : ENDING;
}
