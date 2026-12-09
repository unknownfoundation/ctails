// Keep the ending's animal drawings available to its SVG figures.
import { endingFigures } from '../../../../../cloudforest/build/ending-figures.mjs';

export default () => `<svg width="0" height="0" class="sprite" id="whole-animals" aria-hidden="true" focusable="false">
  <defs>
${endingFigures()}
  </defs>
</svg>

`;
