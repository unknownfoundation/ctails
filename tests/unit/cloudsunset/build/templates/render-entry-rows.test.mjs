import assert from "node:assert/strict";
import test from "node:test";
import { renderRows } from "../../../../../src/cloudsunset/build/templates/render-entry-rows.mjs";

test("draws the list container even when there are no rows", () => {
	assert.equal(
		renderRows([], { checkedOn: "2027-01-02", icons: new Map() }),
		'<ol class="rows"></ol>',
	);
});
