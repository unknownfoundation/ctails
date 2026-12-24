// The setup captures separate player labels and portraits in the order of the seats.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderTableSetup } from "../../../../../../src/cloudforest/features/setup/views/table-setup.mjs";
import { initializePageInputs } from "../../../../../../src/cloudforest/pages/page-inputs.mjs";
import { readSetupMarkup } from "../../../../../../src/cloudforest/pages/markup-inputs.mjs";

it("gives the first seat a labeled name field before the second", () => {
	initializePageInputs();
	const html = renderTableSetup(readSetupMarkup());
	const first = html.indexOf('for="pn-1"');
	assert.ok(first >= 0);
	assert.ok(html.indexOf('for="pn-2"') > first);
});
