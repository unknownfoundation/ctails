import assert from "node:assert/strict";
import { it } from "node:test";
import { bindSiteBar } from "../../../../src/shared/navigation/bind-site-bar.mjs";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

it("characterizes how the bar is held while a custom window is open and released on close", (test) => {
	const bar = { inert: false };
	const body = {};
	let visibleWindow = null;
	let changed;
	const document = {
		body,
		querySelector: (selector) =>
			({
				".fam > ul": bar,
				"[data-window-open], dialog[open]:not(:modal,.dialog-sheet-reading)":
					visibleWindow,
			})[selector] ?? null,
	};

	class WindowObserver {
		constructor(callback) {
			this.callback = callback;
		}
		observe(target, options) {
			if (
				target === body &&
				options.subtree &&
				options.attributes &&
				options.attributeFilter.includes("data-window-open") &&
				options.attributeFilter.includes("open")
			)
				changed = this.callback;
		}
	}
	installBrowserGlobals(test, { document, MutationObserver: WindowObserver });
	bindSiteBar();
	changed();
	assert.equal(bar.inert, false);

	visibleWindow = {};
	changed();
	assert.equal(bar.inert, true);

	visibleWindow = null;
	changed();
	assert.equal(bar.inert, false);
});
