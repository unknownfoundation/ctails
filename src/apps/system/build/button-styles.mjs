// The controls sit in isolated frames because each product's selectors and root tokens own its appearance.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { builtOf, PAGE_DIR } from './paths.mjs';
import { specimens } from './button-specimens.mjs';
import { specimenStyles } from '../../../../scripts/generate/design-system/specimen-styles.mjs';

export const buttonStylesheet = product => product + '-buttons.css';

export function writeButtonStyles() {
  for (const [product, { screenStyles = [] }] of Object.entries(specimens)) {
    const css = [product + '.css', ...screenStyles]
      .map(file => readFileSync(join(builtOf(product), file), 'utf8')).join('\n');
    writeFileSync(join(PAGE_DIR, buttonStylesheet(product)), specimenStyles(css));
  }
}
