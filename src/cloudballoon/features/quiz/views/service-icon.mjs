// The small mark several screens draw: a service's AWS icon on its tile (from the shared icons; nothing for a thing
// that is no service with an icon).
import { ICON_ADDRESS } from "../../../pages/paths.mjs";
import { escapeHtml as E } from "../../../../shared/lib/escape.mjs";
import { SERVICES_BY_CARD_KEY } from "../../../pages/read-catalogue.mjs";

// the icons' own size, in px, as the shared files draw them
const ICON_SIZE = 64;

const renderServiceIcon = (id) =>
	SERVICES_BY_CARD_KEY[id]?.icon
		? `<span class="svc-icon"><img src="${ICON_ADDRESS}aws/${E(SERVICES_BY_CARD_KEY[id].icon)}" width="${ICON_SIZE}" height="${ICON_SIZE}" alt=""></span>`
		: "";

export { renderServiceIcon };
