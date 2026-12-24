import assert from "node:assert/strict";
import { it } from "node:test";
import { renderDetailSection } from "../../../../../../src/cloudsoup/features/reference/views/section.mjs";

it("draws its own accessible heading, aliases and neighbours in order", () => {
	assert.equal(
		renderDetailSection({
			id: "cost",
			aliases: ["pricing"],
			heading: "h2",
			title: "Cost",
			body: "<p>Usage</p>",
			afterBody: "<a>Source</a>",
		}),
		'<section class="section" id="cost" aria-labelledby="cost--h"><span id="pricing" class="section-alias"></span><div class="section-head"><h2 id="cost--h" tabindex="-1">Cost</h2></div><p>Usage</p><a>Source</a></section>',
	);
});
