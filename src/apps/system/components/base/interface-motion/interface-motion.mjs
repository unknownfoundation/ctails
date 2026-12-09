// The interface's motions, the three every part of the base uses (content/motions.json, tempo "ui"), with the span of
// the interface's tempo and of a world's, read from the family's scale.
import { renderWord } from '../../../build/locales.mjs';
import { prepareInterfaceMotions } from '../../../build/motion-specimens.mjs';
import { renderMotionList } from '../../sheet/motion-demo/motion-demo.mjs';
import { renderSubsection } from '../../sheet/sections/sections.mjs';

function renderInterfaceMotionSection() {
  const { bounds, ids, tempo } = prepareInterfaceMotions();
  const lead = renderWord('motion.lead', bounds);
  return renderSubsection('b-motion', renderWord('motion.heading'), lead, renderMotionList(ids, tempo));
}

export { renderInterfaceMotionSection };
