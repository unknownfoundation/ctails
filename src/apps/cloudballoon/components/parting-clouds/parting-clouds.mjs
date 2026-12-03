// The entrance's clouds, two pairs: a phone's, two whole family clouds in the sky's band that part to their sides (the
// left one mirrored, so both show round lobes along the opening, their straight cuts beyond the window's edge); and a
// desktop's, two clouds in the sky beside the panel and behind it, the taller going right, the lower sinking.
import { drawing } from '../../build/drawings.mjs';

const partingClouds = () => `  <div class="parting" aria-hidden="true">
    ${drawing('cloud-mirrored', { class: 'part part-l' })}
    ${drawing('cloud', { class: 'part part-r' })}
  </div>
  <div class="parting parting-b" aria-hidden="true">
    ${drawing('cloud', { class: 'part2 part2-l' })}
    ${drawing('cloud', { class: 'part2 part2-r' })}
  </div>`;

export { partingClouds };
