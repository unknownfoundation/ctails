// The public Setup entry supplies the two publisher-controlled steps.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderTableSetup } from "../../../../../src/cloudforest/features/setup/setup.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { readSetupMarkup } from "../../../../../src/cloudforest/build/templates/markup-inputs.mjs";

it("retains the player's Start control in the returned Setup markup", () => {
	startPageInputs();
	const html = renderTableSetup(readSetupMarkup());
	assert.ok(html.includes('id="start"'));
});
