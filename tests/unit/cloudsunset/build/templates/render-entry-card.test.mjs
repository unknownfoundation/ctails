import assert from "node:assert/strict";
import test from "node:test";
import { renderEntryCard } from "../../../../../src/cloudsunset/build/templates/render-entry-card.mjs";

test("gives an undated rename its new-name note without duplicating dates", () => {
	const html = renderEntryCard(
		{
			kind: "rename",
			ref: "register#rename",
			record: {
				old_name: "Old",
				new_name: "New",
				summary: null,
				category: null,
			},
			keyDay: { day: null, kind: null },
			oldNameNowNames: { name: "Other", field: "register#other" },
		},
		"renamed",
	);
	assert.match(html, /data-label="card.oldNameNowNames"/);
	assert.doesNotMatch(html, /class="card-days"/);
});
