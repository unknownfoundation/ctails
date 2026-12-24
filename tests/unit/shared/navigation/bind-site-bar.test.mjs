import assert from "node:assert/strict";
import { it } from "node:test";
import { bindSiteBar } from "../../../../src/shared/navigation/bind-site-bar.mjs";
import { bindNotices } from "../../../../src/shared/windows/bind-notices.mjs";
import { openNoticePanel } from "../../../fixtures/shared/notice-panel.mjs";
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

it("a displayed information notice leaves the bar's controls usable", (test) => {
	const { document, plate } = openNoticePanel();
	const bar = { inert: false };
	let changed;
	document.querySelector = (selector) => {
		if (selector === ".fam > ul") return bar;
		if (selector.includes(":popover-open") && plate.matches(":popover-open"))
			return plate;
		return null;
	};
	class WindowObserver {
		constructor(callback) {
			changed = callback;
		}
		observe = () => undefined;
	}
	installBrowserGlobals(test, { document, MutationObserver: WindowObserver });
	const notices = bindNotices(document);
	bindSiteBar();
	notices.show({ owner: "table", words: "First turn" });
	changed();
	assert.equal(plate.matches(":popover-open"), true);
	assert.equal(bar.inert, false);
});
