// The two verdict examples use the same correct answer and wrong pick.
import { findSampleService } from './sample-selection.mjs';

const ANSWER = 'ebs';
const PICK = 'efs';
export const PICKED_RIGHT = 'right';
export const PICKED_WRONG = 'wrong';

export function prepareVerdictSpecimens() {
  const answer = findSampleService(ANSWER), pick = findSampleService(PICK);
  return { answer, pick, balloon: { wrong: [[answer, 'answer'], [pick, PICKED_WRONG]], right: [[answer, PICKED_RIGHT]] } };
}
