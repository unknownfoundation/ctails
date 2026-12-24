// The full name and short name share a label when a reader would hear the same words twice.
import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { AREA_BRIEF } from "../../../engine/area-services.mjs";
import { LINE_DEFINITION, LINE_PURPOSE } from "../consts/record-kinds.mjs";

export function prepareCardHeading(card, area) {
	const hasIdenticalName = card.shortName.text === card.name.text;
	return {
		hasIdenticalName,
		marksShortName: hasIdenticalName && area.form !== AREA_BRIEF,
		hasExpansion: Boolean(card.unfold),
		shortId: buildDomId(card.id, "short-name"),
		definitions: card.definitions.map((record) => ({
			record,
			kind: record.kind === LINE_DEFINITION ? "def" : LINE_PURPOSE,
		})),
	};
}
