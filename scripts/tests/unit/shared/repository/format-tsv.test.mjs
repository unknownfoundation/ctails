import assert from "node:assert/strict";
import { it } from "node:test";
import { formatTsv } from "../../../../shared/repository/format-tsv.mjs";

it("keeps tabs and line breaks inside a field from making false cells or rows", () => {
	assert.equal(
		formatTsv(
			["site", "name"],
			[
				["soup", "a\tb\nc\rd"],
				["forest", undefined],
			],
		),
		"site\tname\nsoup\ta\\tb\\nc\\rd\nforest\t",
	);
});
