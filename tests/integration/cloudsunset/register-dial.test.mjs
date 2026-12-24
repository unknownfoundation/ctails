// The built register opens its groups from an address and moves entries between groups as the day dial turns.
import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent as textOfNode,
} from "../../../src/shared/build/html.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";

import {
	APP,
	BUILT_PAGE,
	BUILT_STYLES,
	CHECKED_ON,
	NOON,
	built,
	daysFrom,
	makeBrowser,
	openBuiltRegister,
} from "../../fixtures/cloudsunset/built-page-fixture.mjs";

const EVEN_LINK_PATTERN = /even.*link/i;
const LIST_GAP_VAR_SPACE_PATTERN = /--list-gap:\s*var\(--space-2\);/;
const EVEN_TILE_PATTERN = /even.*tile/i;
const SET_ATTRIBUTE_PATTERN = /setAttribute/;
const HEAD_SPACING_PATTERN = /head spacing/i;

const marchEnds = [
	"rds-custom-oracle",
	"workmail",
	"workspaces-thin-client",
	"service-management-connector",
];

async function marchDeadline() {
	const { document, words, flush } = await openBuiltRegister("?at=2027-03-30");
	const dial = document.getElementById("when");
	const ids = (scope) =>
		document.querySelectorAll(`${scope} .row`).map((row) => row.id);
	const quarter = document.getElementById(marchEnds[0]).closest(".entry-group");
	return {
		dial,
		flush,
		ids,
		quarter,
		dayIndex: (day) => String(daysFrom(words.start, day)),
	};
}

const { states } = readSourceRecord(built(join(APP, "page-registry.mjs")));

for (const [description, read] of [
	[
		"group membership",
		(page) =>
			page
				.querySelectorAll("main .entry-group, .gone-by")
				.map((group) => [
					group.id,
					group.querySelectorAll(".row").map((row) => row.id),
				]),
	],
	[
		"visible Next to go order",
		(page) =>
			page
				.querySelectorAll(".next-list li:not([hidden]) a")
				.map((link) => link.getAttribute("href")),
	],
	[
		"period tile counts",
		(page) =>
			page.querySelectorAll(".cell-count").map((count) => count.textContent),
	],
]) {
	it(`initializing the dial preserves the checked day's ${description}`, async () => {
		const staticPage = builtDocument(built(BUILT_PAGE));
		const { document } = await openBuiltRegister("");
		const expected = read(staticPage);
		assert.ok(expected.length > 0);
		assert.deepEqual(read(document), expected);
	});
}

it("opens an encoded public alias at startup and on hash change", async () => {
	const browser = await openBuiltRegister("#%73agemaker-ai-rename");
	const { document, changeHash } = browser;
	assert.equal(
		document
			.querySelector("#sagemaker-rename .row-knob")
			.getAttribute("aria-expanded"),
		"true",
	);
	changeHash("#%73nowball-edge");
	assert.equal(
		document
			.querySelector("#snowball-edge .row-knob")
			.getAttribute("aria-expanded"),
		"true",
	);
});

it("opens at a malformed hash and recovers through subsequent hash changes", async () => {
	const { document, changeHash } = await openBuiltRegister("#%");
	const context = document.getElementById("entry-context");
	assert.ok(document.documentElement.classList.contains("is-live"));
	assert.ok(context.hidden);
	for (const hash of [
		"#%E2%82",
		"#",
		"#unknown",
		"#a+b",
		"#caf%C3%A9",
		"#%25",
		"#%2525",
	]) {
		changeHash(hash);
		assert.ok(context.hidden, hash);
	}
	changeHash("#%71ldb");
	assert.equal(
		document.querySelector("#qldb .row-knob").getAttribute("aria-expanded"),
		"true",
	);
	assert.ok(!context.hidden);
});

it("holding the dial at the deadline leaves entries and versions in their current groups", async () => {
	const { dial, flush, ids, quarter, dayIndex } = await marchDeadline();
	assert.deepEqual(ids(`#${quarter.id}`), marchEnds);
	assert.equal(ids("#versions-ahead")[0], "lambda-ruby3-3");
	dial.value = dayIndex("2027-03-31");
	await dial.fire("input");
	flush();
	assert.deepEqual(ids(`#${quarter.id}`), marchEnds);
	assert.equal(ids("#versions-ahead")[0], "lambda-ruby3-3");
});

it("releasing the dial moves the tied deadlines to Ended by in name order", async () => {
	const { dial, ids, quarter, dayIndex } = await marchDeadline();
	dial.value = dayIndex("2027-03-31");
	await dial.fire("change");
	assert.deepEqual(ids(".gone-by").slice(-marchEnds.length), marchEnds);
	assert.deepEqual(ids(`#${quarter.id}`), []);
	assert.ok(quarter.hasAttribute("data-no-time"));
});

it("releasing the dial at a version deadline moves it to the ended year", async () => {
	const { dial, ids, dayIndex } = await marchDeadline();
	dial.value = dayIndex("2027-03-31");
	await dial.fire("change");
	assert.deepEqual(ids("#versions-gone-2027"), ["lambda-ruby3-3"]);
	assert.equal(ids("#versions-ahead")[0], "lambda-nodejs22-x");
});

it("rewinding the dial restores the checked order and version membership", async () => {
	const { dial, ids, quarter, dayIndex } = await marchDeadline();
	dial.value = dayIndex("2027-03-31");
	await dial.fire("change");
	dial.value = dayIndex("2027-03-30");
	await dial.fire("change");
	assert.deepEqual(ids(`#${quarter.id}`), marchEnds);
	assert.equal(ids("#versions-ahead")[0], "lambda-ruby3-3");
	assert.deepEqual(ids("#versions-gone-2027"), []);
});

it("leaves the dial on the checked day for impossible at and walk dates", async () => {
	for (const state of [
		"?at=2026-13-01",
		"?at=2026-02-30",
		"?walk=2026-13-01",
		"?walk=2026-02-29",
	]) {
		const { document, words } = await openBuiltRegister(state);
		assert.equal(
			document.getElementById("when").value,
			String(daysFrom(words.start, CHECKED_ON)),
			state,
		);
	}
});

it("keeps the addressed row and its Back control in the current group under a search", async () => {
	const { document, words, landings, location } = await openBuiltRegister(
		"?at=2026-12-06&q=composer#infrastructure-composer",
	);
	const row = document.getElementById("infrastructure-composer");
	const context = document.getElementById("entry-context");
	const back = context.querySelector(".entry-context-back");
	const dial = document.getElementById("when");
	const listItem = row.parentElement;
	const remove = listItem.remove.bind(listItem);
	listItem.remove = () => {
		if (listItem.contains(document.activeElement))
			document.activeElement = document.body;
		remove();
	};
	back.focus();
	for (const [day, section] of [
		["2026-12-07", "shut-down"],
		["2026-12-06", "end-date-set"],
		["2026-12-08", "shut-down"],
	]) {
		dial.value = String(daysFrom(words.start, day));
		await dial.fire("change");
		const group = document.getElementById(section);
		assert.equal(row.closest(".section"), group);
		assert.equal(
			context.querySelector(".entry-context-title").textContent,
			group.querySelector(".section-head h2").textContent.trim(),
		);
		assert.equal(
			context.querySelector(".entry-context-meaning").textContent,
			group.querySelector(".section-meaning").textContent.trim(),
		);
		assert.equal(document.activeElement, back);
		assert.ok(row.contains(back));
		assert.ok(!row.parentElement.hidden);
	}
	await back.click();
	assert.deepEqual(landings.at(-1), { id: "shut-down", block: "start" });
	assert.equal(location.hash, "");
	assert.equal(location.searchParams.get("q"), "composer");
});

it("renders the named links in Snowball Edge’s source column", () => {
	const nodes = [...listMarkupNodes(parseHtml(built(BUILT_PAGE)))];
	const entry = nodes.find((node) => node.attributes?.id === "snowball-edge");
	assert.ok(entry);
	const links = [...listMarkupNodes(entry)].find(
		(node) => node.attributes?.class === "source-links",
	);
	assert.ok(links);
	const anchors = [...listMarkupNodes(links)].filter(
		(node) => node.name === "a",
	);
	assert.deepEqual(anchors.map(textOfNode), [
		"AWS page",
		"Migration guide",
		"Further reading",
		"Search the web",
	]);
	assert.ok(anchors.every((node) => node.attributes.class === "source-link"));
	const css = built(BUILT_STYLES);
	const gapsOf = (selector) =>
		[
			...css.matchAll(
				new RegExp(`\\.${selector}\\s*\\{[^}]*?\\bgap:\\s*([^;]+);`, "g"),
			),
		].map((match) => match[1]);
	assert.deepEqual(gapsOf("rows"), ["var(--list-gap)"]);
	assert.match(
		css,
		LIST_GAP_VAR_SPACE_PATTERN,
		"the list role resolves to the step the period tiles use",
	);
	assert.deepEqual(gapsOf("ends-bar"), ["var(--list-gap)"]);
});

it("registers the states that exercise entry, period and link spacing", () => {
	assert.match(
		states.find((state) => state.state === "").shows,
		EVEN_TILE_PATTERN,
	);
	assert.match(
		states.find((state) => state.state === "#qldb").shows,
		HEAD_SPACING_PATTERN,
	);
	assert.match(
		states.find((state) => state.state === "#snowball-edge").shows,
		EVEN_LINK_PATTERN,
	);
});

it("opens the addressed entry behind About when the address asks for both", async () => {
	const { document } = await openBuiltRegister("?dialog=about#qldb");
	assert.ok(document.getElementById("about").open);
	assert.equal(
		document
			.querySelector("#qldb button.row-knob")
			?.getAttribute("aria-expanded"),
		"true",
	);
});

it("the shipped register rejects a missing entry button", async () => {
	const withoutKnobs = built(BUILT_PAGE).replaceAll(
		'class="row-knob"',
		'class="missing-knob"',
	);
	await assert.rejects(
		openBuiltRegister("#qldb", withoutKnobs),
		new RegExp(SET_ATTRIBUTE_PATTERN),
	);
});

for (const { state } of states) {
	it(`the built register opens ${state || "the plain address"}`, async () => {
		const { document, location, words, landings } =
			await openBuiltRegister(state);
		const hash = location.hash.slice(1);
		if (hash) {
			const row = document.getElementById(words.anchors[hash] ?? hash);
			assert.ok(row?.classList.contains("is-open"));
			assert.deepEqual(landings, [{ id: row.id, block: "start" }]);
			const knob = row.querySelector("button.row-knob");
			assert.equal(knob.getAttribute("aria-expanded"), "true");
			const card = document.getElementById(knob.getAttribute("aria-controls"));
			assert.ok(row.contains(card) && card.querySelector("a[href]"));
			await knob.click();
			assert.equal(knob.getAttribute("aria-expanded"), "false");
			await knob.click();
			assert.equal(knob.getAttribute("aria-expanded"), "true");
		}
		const query = location.searchParams.get("q");
		if (query) {
			assert.equal(document.getElementById("find-input").value, query);
			assert.deepEqual(landings, [{ id: "finder", block: "start" }]);
			const shown = document
				.querySelectorAll("main .row")
				.filter((row) => !row.parentElement.hidden);
			assert.deepEqual(
				shown.map((row) => row.id).sort(),
				query === "zzzz" ? [] : ["s3-glacier-direct", "s3-glacier-select"],
			);
			const shelf = document.getElementById("find-empty");
			assert.equal(shelf.hidden, shown.length > 0);
			if (!shown.length) {
				const normalize = (text) => text.replace(/\s+/g, " ").trim();
				const status = normalize(
					document.querySelector(".find-status").textContent,
				);
				assert.ok(status);
				assert.ok(
					!normalize(shelf.textContent).includes(status),
					"the shelf repeats the search status",
				);
			}
		}
		const about = document.getElementById("about");
		assert.equal(about.open, location.searchParams.get("dialog") === "about");
		if (about.open)
			assert.equal(
				document.activeElement,
				document.getElementById(about.getAttribute("aria-labelledby")),
			);
		const date =
			location.searchParams.get("at") ??
			location.searchParams.get("walk") ??
			CHECKED_ON;
		const dial = document.getElementById("when");
		assert.equal(
			dial.value,
			String(
				daysFrom(
					words.start,
					date.length === "YYYY-MM".length ? `${date}-01` : date,
				),
			),
		);
	});
}

it("keeps a matching version visible in its destination after the day moves both ways", () => {
	const browser = makeBrowser({
		html: built(BUILT_PAGE),
		clock: CHECKED_ON + NOON,
		search: "?q=java",
		arrange({ element, lists }) {
			const row = element({
				id: "sdk-java-v1",
				dataset: { name: "sdk for java", end: "2025-12-31" },
			});
			const li = element({ firstElementChild: row, hidden: false });
			row.parentElement = li;
			let current = "versions-gone-2025";
			function section(id, year) {
				const list = element({
					append(...items) {
						if (items.includes(li)) current = id;
					},
				});
				const sec = element({
					id,
					dataset: { year },
					hiddenBySearch: false,
					querySelectorAll: () => (current === id ? [li] : []),
					querySelector: (s) => {
						if (s === ".rows") {
							return list;
						}
						if (s.includes("[hidden]")) {
							return current === id && !li.hidden;
						}
						return element();
					},
					toggleAttribute(key, value) {
						if (key === "data-not-found") sec.hiddenBySearch = value;
					},
				});
				return sec;
			}
			const ahead = section("versions-ahead"),
				past = section(current, "2025");
			lists["main .row"] = () => [row];
			lists["#version-deadlines .entry-group"] = lists[
				"main .entry-group, main .section, .gone-by"
			] = () => [ahead, past];
			return { ahead, past };
		},
	});
	const { ahead, past } = browser.fixture;
	assert.equal(ahead.hiddenBySearch, true);
	browser.dial.value = String(daysFrom(browser.start, "2025-06-01"));
	browser.press(browser.dial, "change");
	assert.equal(ahead.hiddenBySearch, false);
	assert.equal(past.hiddenBySearch, true);
	browser.press(browser.elementById("back"));
	assert.equal(past.hiddenBySearch, false);
	assert.equal(ahead.hiddenBySearch, true);
});
