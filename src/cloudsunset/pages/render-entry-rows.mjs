// Read the date and replacement of each entry before drawing the row and its open card.
import {
	prepareReplacement,
	prepareRowDate,
	prepareRowIdentity,
} from "../engine/entry-details.mjs";
import { renderEntryRow } from "../features/register/views/entry-row.mjs";
import { resolveSoonStep } from "./register-model.mjs";
import { renderEntryCard } from "./render-entry-card.mjs";

export function renderRows(items, { checkedOn, icons, deferArtwork }) {
	const rows = items.map((item) => {
		const identity = prepareRowIdentity(item, checkedOn);
		return renderEntryRow(item, {
			identity,
			date: prepareRowDate(item, identity.state, checkedOn),
			replacement: prepareReplacement(item),
			soon: identity.end ? resolveSoonStep(checkedOn, identity.end) : null,
			icon: icons.get(item.id) ?? null,
			deferArtwork,
			renderCard: () => renderEntryCard(item, identity.state),
		});
	});
	return '<ol class="rows">' + rows.join("") + "</ol>";
}
