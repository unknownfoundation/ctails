// The built Balloon page carries eligible question IDs in order and offers the areas that meet the minimum.
// An empty reconciliation cannot show that the browser received a catalogue.
//   node scripts/check/balloon-catalogue.mjs [cloudballoon] [--root=<folder>]
import { join } from 'node:path';
import { APPS, ROOT, only, report } from './lib.mjs';
import { checkBalloonCatalogue } from '../lib/balloon-catalogue.mjs';

const findings = [];
let areas = 0, questions = 0;
if (only && (only !== 'cloudballoon' || !APPS.includes(only))) {
  findings.push(`unknown product ${JSON.stringify(only)}; choose cloudballoon`);
} else {
  const app = join(ROOT, 'src/cloudballoon');
  try {
    ({ areas, questions } = checkBalloonCatalogue(app, join(ROOT, 'src/apps/cloudballoon/dist/cloudballoon/index.html')));
    if (!areas) findings.push('read no areas: the inline catalogue names no area');
    else if (!questions) findings.push('read no question IDs: the inline catalogue names no question');
  } catch (error) {
    findings.push(error.message.replace(ROOT + '/', ''));
  }
}
report('balloon-catalogue', findings, [[areas, 'areas'], [questions, 'question IDs']]);
