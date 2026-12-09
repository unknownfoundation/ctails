// The controls sit in isolated frames because each product's selectors and root tokens own its appearance.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { builtOf, FAMILY_SRC, PAGE_DIR } from './paths.mjs';
import { buttonSpecimensByProduct } from './button-specimens.mjs';
import { specimenStyles } from '../../../../scripts/generate/design-system/specimen-styles.mjs';

import { buttonFrames, selectButtonStyles } from './button-frame-styles.mjs';

export const buttonStylesheet = product => product + '-buttons.css';

export function writeButtonStyles(page) {
  const frames = buttonFrames(page);
  const companionStyles = [
    readFileSync(new URL('../components/base/button/specimen-frame.css', import.meta.url), 'utf8'),
    openSourceFiles().read(join(FAMILY_SRC, 'assets/fonts/fonts.css'), 'utf8'),
  ].join('\n');
  for (const [product, { screenStyles = [] }] of Object.entries(buttonSpecimensByProduct)) {
    const frame = frames.get(product);
    if (!frame) throw new Error('Missing button frame for ' + product);
    const css = [product + '.css', ...screenStyles]
      .map(file => readFileSync(join(builtOf(product), file), 'utf8')).join('\n');
    writeFileSync(join(PAGE_DIR, buttonStylesheet(product)), specimenStyles(selectButtonStyles(css, frame, companionStyles)));
  }
}
