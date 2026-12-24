import assert from "node:assert/strict";
import { it } from "node:test";
import { createStatementLines } from "../../../../../../src/cloudsoup/features/reference/views/statement-lines.mjs";

it("keeps a local target as field text and a different card as a link", () => {
	const view = createStatementLines({
		buildDomId: (part) => part,
		buildCardPagePath: (area, service) => area + "/" + service,
		buildRelativeAddress: (_at, to) => to,
		renderField: ({ text }) => text,
	});
	assert.equal(
		view.renderTargetLink({ part: "part", name: { text: "Part" } }, "current"),
		" Part",
	);
	assert.equal(
		view.renderTargetLink(
			{ area: "compute", service: "lambda", name: { text: "Lambda" } },
			"current",
		),
		' <a class="to" href="compute/lambda">Lambda</a>',
	);
});
