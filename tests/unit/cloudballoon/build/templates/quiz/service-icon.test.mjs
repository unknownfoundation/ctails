import assert from "node:assert/strict";
import { it } from "node:test";
import { renderServiceIcon } from "../../../../../../src/cloudballoon/build/templates/quiz/service-icon.mjs";

it("draws the supplied icon address and escapes it as an attribute", () => {
	assert.equal(
		renderServiceIcon('icons/service.svg?a=1&b="2"'),
		'<span class="service-icon"><img src="icons/service.svg?a=1&amp;b=&quot;2&quot;" width="64" height="64" alt=""></span>',
	);
});
