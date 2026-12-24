// The full name and short name share a label when a reader would hear the same words twice.
import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { AREA_FORM_BRIEF } from "../../../engine/area-services.mjs";
import {
	LINE_KIND_DEFINITION,
	LINE_KIND_PURPOSE,
} from "../consts/record-kinds.mjs";

export function buildCardHeading(card, area) {
	const hasIdenticalName = card.shortName.text === card.name.text;
	return {
		hasIdenticalName,
		marksShortName: hasIdenticalName && area.form !== AREA_FORM_BRIEF,
		hasExpansion: Boolean(card.unfold),
		shortId: buildDomId(card.id, "short-name"),
		definitions: card.definitions.map((record) => ({
			record,
			kind:
				record.kind === LINE_KIND_DEFINITION ? "definition" : LINE_KIND_PURPOSE,
		})),
	};
}
