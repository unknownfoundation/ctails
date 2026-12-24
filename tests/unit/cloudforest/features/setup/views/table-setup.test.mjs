// The setup captures separate player labels and portraits in the order of the seats.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { readSetupMarkup } from "../../../../../../src/cloudforest/build/templates/markup-inputs.mjs";
import { renderTableSetup } from "../../../../../../src/cloudforest/features/setup/views/table-setup.mjs";

const ONE_SEAT_RADIO =
	/<label class="set-choice press-control"><input type="radio" name="seats" value="1"/;

it("gives the first seat a labeled name field before the second", () => {
	readPageInputs();
	const html = renderTableSetup(readSetupMarkup());
	const first = html.indexOf('for="player-name-1"');
	assert.ok(first >= 0);
	assert.ok(html.indexOf('for="player-name-2"') > first);
});

it("shows the single-seat radio when the initial game's rule admits one seat", () => {
	readPageInputs();
	const book = {
		...ruleBook,
		games: {
			...ruleBook.games,
			"last-card": { ...ruleBook.games["last-card"], seats: [1, 2, 3, 4] },
		},
	};
	const html = renderTableSetup(readSetupMarkup(book));
	assert.match(html, ONE_SEAT_RADIO);
});
