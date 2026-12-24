// A row says which of three things its replacement is: named, stated by AWS as none, or not recorded.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";
import { renderRows } from "../../../../../src/cloudsunset/build/templates/render-entry-rows.mjs";

const MADE_UP_REPLACEMENT_STATUS_NOT_PATTERN =
	/madeup: replacement_status not-recorded holds a replacement/;
const MADE_UP_REPLACEMENT_STATUS_NAMED_PATTERN =
	/madeup: replacement_status named holds no replacement/;
const MADE_UP_REPLACEMENT_STATUS_MAYBE_PATTERN =
	/madeup: replacement_status maybe/;
const MADE_UP_REPLACEMENT_STATUS_NONE_PATTERN =
	/madeup: replacement_status none-named holds a replacement/;

const CHECKED_ON = "2026-11-22";
const NONE_LINE = "AWS names no replacement";
const NAMED = "Amazon CloudWatch";
const elements = (node) =>
	[...listMarkupNodes(node)].filter((child) => child.type === "element");

// a retirement of the register: only what a test names differs
function entry(fields = {}) {
	const record = {
		name: "Amazon Madeup",
		category: null,
		scope: "service",
		summary: null,
		status: "ending",
		stands_on: "page",
		key_day: "2027-09-29",
		key_day_kind: "ends",
		announced: null,
		closed_to_new: null,
		ends: "2027-09-29",
		replacement: null,
		replacement_status: "not-recorded",
		...fields,
	};
	return {
		id: "madeup",
		ref: "cloudsunset/register.json#retirements[id=madeup]",
		kind: "entry",
		card: null,
		note: null,
		icon: null,
		record,
	};
}

function moveOf(item) {
	const html = renderRows([item], {
		checkedOn: CHECKED_ON,
		icons: new Map(),
		deferArtwork: false,
	});
	const [move] = elements(parseHtml(html)).filter(
		(node) => node.attributes.class === "row-move",
	);
	return move;
}

describe("the replacement of a row", () => {
	it("names the replacement where the register names one, after the arrow and the words Move to", () => {
		const move = moveOf(
			entry({ replacement: NAMED, replacement_status: "named" }),
		);
		assert.equal(
			readTextContent(move).replace(/\s+/g, " ").trim(),
			`→ Move to ${NAMED}`,
		);
		assert.equal(
			elements(move).find((node) =>
				node.attributes["data-field"]?.endsWith(".replacement"),
			).children[0].text,
			NAMED,
		);
	});

	it("says in a plain line that AWS states there is none, with no arrow and no replacement", () => {
		const move = moveOf(entry({ replacement_status: "none-named" }));
		assert.equal(readTextContent(move).trim(), NONE_LINE);
		assert.equal(
			elements(move).some((node) =>
				node.attributes["data-field"]?.endsWith(".replacement"),
			),
			false,
		);
		assert.equal(
			elements(move).some((node) => node.attributes.class === "row-arrow"),
			false,
		);
	});

	it("shows nothing where the replacement is not recorded: no dash, no word none, no arrow", () => {
		const move = moveOf(entry({ replacement_status: "not-recorded" }));
		assert.equal(readTextContent(move), "");
		assert.equal(
			elements(move).length,
			1,
			"the place stays, with nothing inside it",
		);
	});

	it("tells the three states apart on the page", () => {
		const texts = [
			moveOf(entry({ replacement: NAMED, replacement_status: "named" })),
			moveOf(entry({ replacement_status: "none-named" })),
			moveOf(entry({ replacement_status: "not-recorded" })),
		].map((move) => readTextContent(move).replace(/\s+/g, " ").trim());
		assert.equal(new Set(texts).size, 3);
	});

	it("refuses a replacement the register names under a status that says it names none", () => {
		assert.throws(
			() =>
				moveOf(entry({ replacement: NAMED, replacement_status: "none-named" })),
			new RegExp(MADE_UP_REPLACEMENT_STATUS_NONE_PATTERN),
		);
		assert.throws(
			() =>
				moveOf(
					entry({ replacement: NAMED, replacement_status: "not-recorded" }),
				),
			new RegExp(MADE_UP_REPLACEMENT_STATUS_NOT_PATTERN),
		);
	});

	it("refuses a status named without a replacement, and a status the register does not hold", () => {
		assert.throws(
			() => moveOf(entry({ replacement: null, replacement_status: "named" })),
			new RegExp(MADE_UP_REPLACEMENT_STATUS_NAMED_PATTERN),
		);
		assert.throws(
			() => moveOf(entry({ replacement_status: "maybe" })),
			new RegExp(MADE_UP_REPLACEMENT_STATUS_MAYBE_PATTERN),
		);
	});
});
