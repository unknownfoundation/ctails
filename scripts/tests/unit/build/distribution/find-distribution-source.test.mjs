import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { distributionValues } from "./fixtures/distribution-values.mjs";

it("a source-backed deferred manifest publishes its listed resource", () => {
	const sheet = "demo/list.json";
	const image = "demo/image.svg";
	const listed = '["demo/image.svg"]';
	for (const held of [{}, { ["dist/" + sheet]: "stale" }]) {
		const values = distributionValues(
			{
				"dist/demo/index.html": "<title>Demo</title>",
				["src/" + sheet]: listed,
				["src/" + image]: "<svg></svg>",
				...held,
			},
			{ settings: { dist: { files: [sheet], deferredFiles: "list.json" } } },
		);

		assert.equal(values.source(sheet), join(values.root, "src", sheet));
		assert.equal(values.source(image), join(values.root, "src", image));
		assert.equal(values.run().code, 0);
		assert.equal(values.read("dist/" + sheet), listed);
		assert.equal(values.read("dist/" + image), "<svg></svg>");
	}
});
