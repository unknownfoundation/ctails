import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readDeclarations,
	readCssWithoutComments,
} from "../../../../shared/delivery/css-declarations.mjs";

it("reads declarations inside a media condition without interpreting quoted delimiters", () => {
	const sheet =
		'@media (min-width: 1rem) { .button { content: "a;{}"; gap: 1rem; } }';
	assert.deepEqual(readDeclarations(readCssWithoutComments(sheet)), [
		{ selector: ".button", property: "content", value: '"a;{}"' },
		{ selector: ".button", property: "gap", value: "1rem" },
	]);
});
