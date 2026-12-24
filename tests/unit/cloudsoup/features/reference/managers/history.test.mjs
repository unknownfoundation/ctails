import assert from "node:assert/strict";
import { it } from "node:test";
import { bindHistory } from "../../../../../../src/cloudsoup/features/reference/managers/history.mjs";

function setup({
	isCard = false,
	inSide = false,
	isCurrent = false,
	hash = "",
	href = "#section",
	onAddressChange = () => undefined,
} = {}) {
	const target = {};
	const link = {};
	const actions = [];
	let click;
	let change;
	const layout = {
		isCard: () => isCard,
		bindReadingPosition: () => actions.push("restore"),
		onClick: (handler) => {
			click = handler;
		},
		onHashChange: (handler) => {
			change = handler;
		},
		readLink: () => link,
		isSkipLink: () => false,
		readHref: () => href,
		isInSide: () => inSide,
		isCurrentPageLink: () => isCurrent,
		resolveViewFragment: (id) => (id === "#section" ? target : null),
		readHeading: () => target,
		isFromResults: () => false,
		isRow: () => false,
		pushFragment: (fragment) => actions.push(["push", fragment]),
		focusTargetHeading: (element) => actions.push(["focus", element]),
		readHash: () => hash,
	};
	const rows = {
		showPageTarget: (...args) => actions.push(["reveal", ...args]),
	};
	bindHistory({
		layout,
		presentation: {
			rows,
			applyCurrentPanel: () => actions.push("panel"),
			stopOpeningLayout: () => actions.push("finish opening"),
		},
		onLocalTarget: (isFromResults) => actions.push(["local", isFromResults()]),
		onAddressChange: () => onAddressChange(actions),
	});
	return {
		target,
		actions,
		click: (details = {}) =>
			click({
				target: link,
				button: 0,
				preventDefault: () => actions.push("prevent"),
				...details,
			}),
		change: () => change(),
	};
}

it("reports an unmodified link to a local target", () => {
	const { actions, click } = setup();
	click();
	assert.deepEqual(actions, [["local", false]]);
});

it("leaves an unmatched link to native navigation", () => {
	const { actions, click } = setup({ href: "#missing" });
	click();
	assert.deepEqual(actions, []);
});

it("leaves modified clicks and prevented clicks to native navigation", () => {
	const { actions, click } = setup();
	for (const gesture of [
		{ metaKey: true },
		{ ctrlKey: true },
		{ shiftKey: true },
		{ altKey: true },
		{ button: 1 },
		{ defaultPrevented: true },
	]) {
		click(gesture);
	}
	assert.deepEqual(actions, []);
});

it("finishes opening before a selected sidebar fragment pushes history and comes into focus", () => {
	const { actions, target, click } = setup({ inSide: true });
	click();
	assert.deepEqual(actions, [
		["local", false],
		"prevent",
		"finish opening",
		["push", "#section"],
		["reveal", target, { behavior: "smooth" }],
		["focus", target],
		"panel",
	]);
});

it("binds scroll restoration only on a card", () => {
	assert.deepEqual(setup({ isCard: true }).actions, ["restore"]);
	assert.deepEqual(setup().actions, []);
});

it("clears the fragment when the current area link is followed in the side column", () => {
	const { actions, target, click } = setup({
		inSide: true,
		isCurrent: true,
		href: "index.html",
	});
	click();
	assert.deepEqual(actions.slice(3), [
		["push", ""],
		["reveal", target, { behavior: "smooth" }],
		["focus", target],
		"panel",
	]);
});

it("leaves an aria-current page link outside the side column to the browser", () => {
	const { actions, click } = setup({ isCurrent: true, href: "index.html" });
	click();
	assert.deepEqual(actions, []);
});

it("reveals the reading target when the selected fragment is followed again", () => {
	const { actions, target, click } = setup({ hash: "#section" });
	click();
	assert.deepEqual(actions, [
		["local", false],
		["reveal", target],
		["focus", target],
		"panel",
	]);
});

it("reveals and focuses a changed fragment without treating it as a click", () => {
	const { actions, target, change } = setup({ hash: "#section" });
	change();
	assert.deepEqual(actions, [["reveal", target], ["focus", target], "panel"]);
});

it("closes the open windows before it moves to the address a change names", () => {
	const { actions, target, change } = setup({
		hash: "#section",
		onAddressChange: (log) => log.push("close windows"),
	});
	change();
	assert.deepEqual(actions, [
		"close windows",
		["reveal", target],
		["focus", target],
		"panel",
	]);
});
