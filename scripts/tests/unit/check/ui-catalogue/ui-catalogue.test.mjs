import assert from "node:assert/strict";
import { it } from "node:test";
import { checkUiCatalogue } from "../../../../check/ui-catalogue/ui-catalogue.mjs";
it("compares committed bytes and keeps the inventory finding", () => {
	const html = "<html>Example</html>";
	assert.deepEqual(checkUiCatalogue({ html, findings: [] }, html), []);
	assert.deepEqual(checkUiCatalogue({ html, findings: [] }, html + "\n"), [
		"docs/ui/index.html: stale or missing catalogue; run npm run build:ui-catalogue",
	]);
	assert.deepEqual(checkUiCatalogue({ findings: ["missing row"] }, html), [
		"missing row",
	]);
});
