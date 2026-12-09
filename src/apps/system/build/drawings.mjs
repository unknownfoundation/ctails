// Select only the animal groups referenced by this page so unrelated artwork does not enter its sprite.
import { selectFigures } from '../../../../scripts/generate/design-system/figure-groups.mjs';
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { drawingsIn } from '../../../../scripts/build/drawings.mjs';
import { SOURCE_ROOT, APP, FAMILY_SRC } from './paths.mjs';

const FIGURES = join(FAMILY_SRC, 'assets', 'animals', 'figures.svg');
const { drawing: renderDrawing } = drawingsIn(join(APP, 'assets', 'drawings'), SOURCE_ROOT);

function readAnimalFigureGroups(markup) {
  return selectFigures(markup, openSourceFiles().read(FIGURES, 'utf8'));
}

export { renderDrawing, readAnimalFigureGroups };
