// The public Setup entry supplies the two publisher-controlled steps.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { readSetupMarkup } from "../../../../../src/cloudforest/build/templates/markup-inputs.mjs";
import { renderTableSetup } from "../../../../../src/cloudforest/features/setup/setup.mjs";

it("retains the player's Start control in the returned Setup markup", () => {
	readPageInputs();
	const html = renderTableSetup(readSetupMarkup());
	assert.ok(html.includes('id="start"'));
});
