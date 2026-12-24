import assert from "node:assert/strict";
import { it } from "node:test";
import { bindScrollbarRoom } from "../../../../src/shared/windows/bind-scrollbar-room.mjs";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

it("recomputes the scrolling marker on a window transition and clears it when the page fits", (test) => {
	const root = {
		scrollHeight: 120,
		clientHeight: 100,
		attributes: new Map(),
		toggleAttribute(name, on) {
			if (on) this.attributes.set(name, "");
			else this.attributes.delete(name);
		},
	};
	const body = {};
	let observed;
	let refresh;
	class MutationObserver {
		constructor(callback) {
			refresh = callback;
		}
		observe(target, options) {
			observed = { target, options };
		}
	}
	installBrowserGlobals(test, {
		document: { documentElement: root, body },
		MutationObserver,
	});
	bindScrollbarRoom();
	assert.deepEqual(observed, {
		target: body,
		options: {
			attributes: true,
			attributeFilter: ["data-window-open", "open"],
			subtree: true,
		},
	});
	const marker = "data-page-scrolls";
	assert.equal(root.attributes.has(marker), true);

	root.scrollHeight = root.clientHeight;
	refresh();
	assert.equal(root.attributes.has(marker), false);
	root.scrollHeight++;
	refresh();
	assert.equal(root.attributes.has(marker), true);
});
