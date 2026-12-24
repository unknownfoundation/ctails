// Read the date and replacement of each entry before drawing the row and its open card.
import {
	buildReplacement,
	buildRowDate,
	buildRowIdentity,
	renderEntryRow,
} from "../../features/register/register.mjs";
import { resolveEntryEndUrgency } from "../content/register-model.mjs";
import { registerRenderers } from "../content/register-presentation.mjs";
import { renderEntryCard } from "./render-entry-card.mjs";

export function renderRows(
	registerEntries,
	{ checkedOn, icons, deferArtwork },
) {
	const rows = registerEntries.map((registerEntry) => {
		const identity = buildRowIdentity(registerEntry, checkedOn);
		return renderEntryRow(
			registerEntry,
			{
				identity,
				date: buildRowDate(registerEntry, identity.state, checkedOn),
				replacement: buildReplacement(registerEntry),
				soon: identity.end
					? resolveEntryEndUrgency(checkedOn, identity.end)
					: null,
				icon: icons.get(registerEntry.id) ?? null,
				deferArtwork,
				renderCard: () => renderEntryCard(registerEntry, identity.state),
			},
			registerRenderers,
		);
	});
	return '<ol class="rows">' + rows.join("") + "</ol>";
}
