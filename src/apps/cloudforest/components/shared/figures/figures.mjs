// Keep the ending's animal drawings available to its SVG figures.
import { readEndingFigures } from '../../../../../cloudforest/build/ending-figures.mjs';

export default () => `<svg width="0" height="0" class="sprite" id="whole-animals" aria-hidden="true" focusable="false">
  <defs>
${readEndingFigures()}
  </defs>
</svg>

`;
