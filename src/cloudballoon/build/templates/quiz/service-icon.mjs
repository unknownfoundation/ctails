// The small mark several screens draw: a service's AWS icon on its tile (from the shared icons; nothing for a thing
// that is no service with an icon).
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

// the icons' own size, in px, as the shared files draw them
const ICON_SIZE = 64;

const renderServiceIcon = (address) =>
	`<span class="service-icon"><img src="${formatHtmlText(address)}" width="${ICON_SIZE}" height="${ICON_SIZE}" alt=""></span>`;

export { renderServiceIcon };
