import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { readFirstDefinition } from "../../../engine/read-first-definition.mjs";

const isText = (value) => typeof value === "string";

const isSearchCard = (card) =>
	isText(card?.names) && isText(card.definition) && isText(card.html);

const isSearchArea = (area) =>
	isText(area?.id) &&
	isText(area.headingId) &&
	isText(area.name?.text) &&
	isText(area.name.ref) &&
	area.cycle !== undefined &&
	Array.isArray(area.cards) &&
	area.cards.every(isSearchCard);

const isUncoveredEntry = (entry) => isText(entry?.name) && isText(entry.html);

// A delivered part passes its checksum with any content, while the page reads every one of these fields.
export const isSearchIndex = (content) =>
	Array.isArray(content?.areas) &&
	content.areas.every(isSearchArea) &&
	Array.isArray(content.uncovered) &&
	content.uncovered.every(isUncoveredEntry);

export const buildPreparedSearchIndex = (
	searchAreas,
	uncovered,
	{ resolveAreaCycle },
) => {
	const areas = searchAreas.map((area) => ({
		headingId: buildDomId(`results-${area.id}`),
		name: { text: area.name.text, ref: area.name.ref },
		cycle: resolveAreaCycle(area.id),
		area,
		cards: area.services.map((card) => ({
			names: [
				card.name.text,
				card.shortName.text,
				...card.formerNames.map((name) => name.text),
			]
				.join(" ")
				.toLowerCase(),
			definition: readFirstDefinition(card)?.claim,
			card,
		})),
	}));
	return { areas, uncovered };
};
