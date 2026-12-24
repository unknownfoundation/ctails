import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { readFirstDefinition } from "../../../engine/area-services.mjs";

export const formatLowerSearchText = (text) => text.toLowerCase();

export function buildPreparedSearchIndex(
	searchAreas,
	uncovered,
	{ resolveAreaCycle, compareNames },
) {
	const areas = searchAreas.map((area) => ({
		headingId: buildDomId("results-" + area.id),
		name: { text: area.name.text, ref: area.name.ref },
		cycle: resolveAreaCycle(area.id),
		area,
		cards: [...area.services]
			.sort((left, right) => compareNames(left.name.text, right.name.text))
			.map((card) => ({
				status: card.notes[0]?.status.value ?? null,
				names: formatLowerSearchText(
					[
						card.name.text,
						card.shortName.text,
						...card.formerNames.map((name) => name.text),
					].join(" "),
				),
				definition: readFirstDefinition(card)?.claim,
				card,
			})),
	}));
	return { areas, uncovered };
}
