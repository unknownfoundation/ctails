// The sheet's words for Cloud Balloon's question timer say what the quiz does: three times to choose from, the one a new
// visit starts with, and no control that adds time during a question.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { page } from '../../../src/apps/system/components/sheet/page/page.mjs';

describe('The sheet\'s words for the question timer of Cloud Balloon', () => {
  it('offer 1 min, 2 min and 3 min, name 1 min as the time a new visit starts with, and mention no control that adds time', () => {
    const sheet = page();
    assert.ok(sheet.includes('Choose 1 min, 2 min or 3 min per question. The default is 1 min.'));
    assert.doesNotMatch(sheet, /as often as needed/);
  });
});
