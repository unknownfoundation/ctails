// Search follows the area's menu order and uses the same service rows as the overview.
import { areas, uncoveredEntries } from "./read-reference.mjs";
import { buildDomId } from "./field-markup.mjs";
import { resolveAreaCycle } from "./plate-cycles.mjs";
import { HOME_PAGE } from "./paths.mjs";
import { selectFirstDefinition } from "../engine/area-services.mjs";

import { renderServiceRow } from "../features/reference/views/overview.mjs";
import { renderUncoveredService } from "../features/search/views/search.mjs";
export const NAME_COLLATOR = new Intl.Collator("en");

export function buildSearchIndex(
	searchAreas = areas,
	uncovered = uncoveredEntries,
) {
	const groups = searchAreas.map((area) => ({
		id: area.id,
		headingId: buildDomId("results-" + area.id),
		name: { text: area.name.text, ref: area.name.ref },
		cycle: resolveAreaCycle(area.id),
		cards: [...area.services]
			.sort((a, b) => NAME_COLLATOR.compare(a.name.text, b.name.text))
			.map((card) => ({
				status: card.notes[0]?.status.value ?? null,
				names: [
					card.name.text,
					card.shortName.text,
					...card.formerNames.map((name) => name.text),
				]
					.join(" ")
					.toLowerCase(),
				definition: (
					selectFirstDefinition(card)?.claim?.text ?? ""
				).toLowerCase(),
				// Each page resolves these links from the site root so every page depth can use the same search index.
				html: renderServiceRow(card, area, HOME_PAGE, {
					isSearchResult: true,
					definition: selectFirstDefinition(card)?.claim,
				}),
			})),
	}));
	return {
		areas: groups,
		uncovered: uncovered.map((entry) => ({
			name: entry.name.toLowerCase(),
			html: renderUncoveredService(entry),
		})),
	};
}
