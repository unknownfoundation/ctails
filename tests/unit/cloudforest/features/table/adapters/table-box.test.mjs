// observes both table and stump so a changing element can reflow the table.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindTableBox,
	readLayoutCards,
	readLayoutCardId,
	isOpeningDeal,
	readCloudClearance,
	readTableContentWidth,
} from "../../../../../../src/cloudforest/features/table/adapters/table-box.mjs";
import {
	HAND_CARD_ITEM,
	RETIRED_HAND_CARDS,
	OPENING_DEAL,
	TABLE_TITLE,
} from "../../../../../../src/cloudforest/features/table/consts/table-markup.mjs";
import { installBrowserGlobals } from "../../../../../support/shared/install-browser-globals.mjs";

it("takes the width inside the table's gutters even before the board appears", () => {
	for (const [clientWidth, expected] of [
		[360, 328],
		[345, 313],
	]) {
		const table = { clientWidth };
		assert.equal(
			readTableContentWidth(table, (element) => {
				assert.equal(element, table);
				return { paddingInlineStart: "16px", paddingInlineEnd: "16px" };
			}),
			expected,
		);
	}
});

it("observes both table and stump so a changing element can reflow the table", () => {
	const table = {},
		stump = {};
	const targets = [];
	let callback;
	class Observer {
		constructor(receive) {
			callback = receive;
		}
		observe(target) {
			targets.push(target);
		}
	}
	const layout = () => undefined;
	assert.ok(
		bindTableBox({
			table,
			stump,
			onResize: layout,
			observer: Observer,
		}) instanceof Observer,
	);
	assert.equal(callback, layout);
	assert.deepEqual(targets, [table, stump]);
});

it("lays out the hand cards that are still in the hand and reads a card id from its element", () => {
	const seat = {};
	const retired = {
		dataset: { card: "oak-low" },
		matches: (selector) => selector === RETIRED_HAND_CARDS,
	};
	const kept = { dataset: { card: "fir-ace" }, matches: () => false };
	const select = (selector, scope) => {
		assert.equal(selector, HAND_CARD_ITEM);
		assert.equal(scope, seat);
		return [retired, kept];
	};
	assert.deepEqual(readLayoutCards(seat, select), [kept]);
	assert.equal(readLayoutCardId(kept), "fir-ace");
});

it("tells the opening deal by the table's own attribute", () => {
	const asked = [];
	const table = {
		hasAttribute: (name) => {
			asked.push(name);
			return name === OPENING_DEAL;
		},
	};
	assert.equal(isOpeningDeal(table), true);
	assert.deepEqual(asked, [OPENING_DEAL]);
	assert.equal(isOpeningDeal({ hasAttribute: () => false }), false);
});

it("measures the visible words of the table title and the plate of the top seat", (test) => {
	installBrowserGlobals(test, { NodeFilter: { SHOW_TEXT: 4 } });
	const rect = (left) => ({ left, top: 0, width: 10, height: 10 });
	const textNodes = [
		{
			textContent: "   ",
			parentElement: { checkVisibility: () => true },
			rect: rect(1),
		},
		{
			textContent: "hidden",
			parentElement: { checkVisibility: () => false },
			rect: rect(2),
		},
		{
			textContent: "Forest",
			parentElement: { checkVisibility: () => true },
			rect: rect(3),
		},
	];
	const title = {};
	const plateBox = rect(9);
	const asked = [];
	const page = {
		createTreeWalker: (root, filter) => {
			assert.equal(root, title);
			assert.equal(filter, 4);
			let index = -1;
			return {
				nextNode: () => ++index < textNodes.length,
				get currentNode() {
					return textNodes[index];
				},
			};
		},
		createRange: () => {
			const range = {
				selectNodeContents: (node) => {
					const assignedValue = node;
					range.node = assignedValue;
					return assignedValue;
				},
				getBoundingClientRect: () => range.node.rect,
			};
			return range;
		},
	};
	const findElement = (selector) => {
		asked.push(selector);
		return selector === TABLE_TITLE
			? title
			: { getBoundingClientRect: () => plateBox };
	};
	const { words, plate } = readCloudClearance({ page, table: {}, findElement });
	assert.deepEqual(words, [textNodes[2].rect]);
	assert.equal(plate, plateBox);
	assert.equal(asked[0], TABLE_TITLE);
	const none = readCloudClearance({
		page,
		table: {},
		findElement: (selector) => (selector === TABLE_TITLE ? title : null),
	});
	assert.equal(none.plate, undefined);
});
