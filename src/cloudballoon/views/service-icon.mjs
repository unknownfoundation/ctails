// The small mark several screens draw: a service's AWS icon on its tile (from the family's icons; nothing for a thing
// that is no service with an icon).
import { ICONS } from '../build/paths.mjs';
import { E } from '../../apps/cloudballoon/build/html.mjs';
import { SERVICES } from '../../apps/cloudballoon/build/content.mjs';

// the icons' own size, in px, as the family's files draw them
const ICON_SIZE = 64;

const serviceIcon = (id) => (SERVICES[id]?.icon
  ? `<span class="svc-icon"><img src="${ICONS}aws/${E(SERVICES[id].icon)}" width="${ICON_SIZE}" height="${ICON_SIZE}" alt=""></span>`
  : '');

export { serviceIcon };
