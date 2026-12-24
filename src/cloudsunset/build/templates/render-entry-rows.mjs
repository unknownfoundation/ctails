import {
	ROWS_CLASS,
	renderEntryCardView,
	renderEntryRow,
} from "../../features/register/register.mjs";
import { registerRenderers } from "../content/register-presentation.mjs";

export const renderRows = (rows) => {
	return `<ol class="${ROWS_CLASS}">${rows
		.map(({ registerEntry, card, ...row }) =>
			renderEntryRow(
				registerEntry,
				{
					...row,
					renderCard: () =>
						renderEntryCardView({ ...card, words: registerRenderers }),
				},
				registerRenderers,
			),
		)
		.join("")}</ol>`;
};
