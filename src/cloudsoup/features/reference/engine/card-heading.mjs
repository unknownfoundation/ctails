// The full name and short name share a label when a reader would hear the same words twice.
import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { AREA_FORM_BRIEF } from "../../../consts/area-forms.mjs";
import { resolvePartLineClass } from "./statement-labels.mjs";

export const buildCardHeading = (card, area) => {
	const hasIdenticalName = card.shortName.text === card.name.text;
	return {
		hasName: Boolean(card.name.text.trim()),
		hasIdenticalName,
		marksShortName: hasIdenticalName && area.form !== AREA_FORM_BRIEF,
		hasExpansion: Boolean(card.unfold),
		shortId: buildDomId(card.id, "short-name"),
		definitions: card.definitions.map((record) => ({
			record,
			kind: resolvePartLineClass(record),
		})),
	};
};
