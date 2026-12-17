// Focus restoration follows the last input and loses its marker on blur.
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(
	resolveSourceUrl("src/shared/keyboard/focus-ring.mjs"),
	"utf8",
).replace(/^export /gm, "");

describe("focus ring", () => {
	it("N108 only the pointer restores quiet focus between two keyboard restorations", () => {
		const document = new EventTarget();
		const restore = runInNewContext(
			source + "\nbindFocusRing();\napplyFocusReturn",
			{
				document,
			},
		);
		const opener = Object.assign(new EventTarget(), {
			isConnected: true,
			attributes: new Set(),
			toggleAttribute(name, on) {
				if (on) this.attributes.add(name);
				else this.attributes.delete(name);
			},
			removeAttribute(name) {
				this.attributes.delete(name);
			},
			focus(options) {
				this.preventScroll = options.preventScroll;
			},
		});
		const marker = "data-quiet-focus";
		for (const [input, quiet] of [
			["keydown", false],
			["pointerdown", true],
			["keydown", false],
		]) {
			document.dispatchEvent(new Event(input));
			restore(opener);
			assert.equal(
				opener.attributes.has(marker),
				quiet,
				input + " restoration",
			);
			assert.equal(opener.preventScroll, true);
			opener.dispatchEvent(new Event("blur"));
			assert.equal(opener.attributes.has(marker), false, input + " after blur");
		}
	});
});
