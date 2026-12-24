import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareNameExpansion } from "../../../../../../src/cloudsoup/features/reference/engine/name-expansion.mjs";

it("preserves the matched initials, intervening text and surrounding words", () => {
	const unfold = {
		lead: "Amazon ",
		words: [
			{ word: "Simple", letter: "SP" },
			{ word: "Storage", letter: null },
		],
		tail: " Service",
	};
	assert.deepEqual(prepareNameExpansion({ unfold }), {
		lead: "Amazon ",
		words: [
			[
				{ kind: "letter", text: "S" },
				{ kind: "remainder", text: "im" },
				{ kind: "letter", text: "p" },
				{ kind: "remainder", text: "le" },
			],
			[{ kind: "plain", text: "Storage" }],
		],
		tail: " Service",
	});
});

it("sets aside an expansion whose letters do not occur in the supplied order", () => {
	assert.equal(
		prepareNameExpansion({
			unfold: { words: [{ word: "Simple", letter: "PS" }] },
		}),
		null,
	);
});
