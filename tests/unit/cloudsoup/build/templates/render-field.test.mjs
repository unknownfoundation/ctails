import assert from "node:assert/strict";
import { it } from "node:test";
import { renderField } from "../../../../../src/cloudsoup/build/templates/render-field.mjs";

it("escapes both untrusted field text and its original provenance", () => {
	assert.equal(
		renderField({ text: "A < B & C", ref: 'a"b' }, { tag: "h2" }),
		'<h2 data-field="a&quot;b">A &lt; B &amp; C</h2>',
	);
});
