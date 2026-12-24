import assert from "node:assert/strict";
import test from "node:test";
import { renderCard } from "../../../../fixtures/cloudsunset/entry-link-fixture.mjs";

const DATA_LABEL_CARD_OLD_NAME_NOW_NAMES_PATTERN =
	/data-label="card.oldNameNowNames"/;

const CLASS_CARD_DAYS_PATTERN = /class="card-days"/;

test("gives an undated rename its new-name note without duplicating dates", () => {
	const html = renderCard({
		id: "made-up-rename",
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
	});
	assert.match(html, DATA_LABEL_CARD_OLD_NAME_NOW_NAMES_PATTERN);
	assert.doesNotMatch(html, CLASS_CARD_DAYS_PATTERN);
});
