// The page's drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (scripts/build/drawings.mjs).
import { drawingsIn } from '../../../../scripts/build/drawings.mjs';
import { DRAWINGS } from './paths.mjs';

const { drawing } = drawingsIn(DRAWINGS);

export { drawing };
