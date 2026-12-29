// The built register opens its groups from an address and moves entries between groups as the day dial turns.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent as textOfNode,
} from "../../../src/shared/build/html.mjs";
import {
	BUILT_PAGE,
	BUILT_STYLES,
	built,
	CHECKED_ON,
	daysFrom,
	openBuiltRegister,
} from "../../fixtures/cloudsunset/built-page-fixture.mjs";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";

const LIST_GAP_VAR_SPACE_PATTERN = /--list-gap:\s*var\(--space-2\);/;

const marchEnds = [
	"rds-custom-oracle",
	"workmail",
	"workspaces-thin-client",
	"service-management-connector",
];

const marchDeadline = async () => {
	const { document, words, flush } = await openBuiltRegister("?day=2027-03-30");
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
};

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
	for (const hash of ["#%E2%82", "#", "#unknown"]) {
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
		"?day=2026-13-01",
		"?day=2026-02-30",
		"?day-moves-to=2026-13-01",
		"?day-moves-to=2026-02-29",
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
		"?day=2026-12-06&search=composer#infrastructure-composer",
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
	assert.equal(location.searchParams.get("search"), "composer");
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

for (const state of [
	"",
	"?day=2027-03",
	"?day=2025-06",
	"?search=glacier",
	"?search=zzzz",
	"?dialog=about",
	"#infrastructure-composer",
	"#pinpoint",
	"#fsx-file-gateway",
	"#lambda-nodejs22-x",
	"#data-pipeline",
	"#sdk-java-v1",
	"#chatbot-rename",
	"#sagemaker-ai-rename",
	"?day-moves-to=2027-06",
]) {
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
		const query = location.searchParams.get("search");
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
			location.searchParams.get("day") ??
			location.searchParams.get("day-moves-to") ??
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

it("keeps a matching version visible in its destination after the day moves both ways", async () => {
	const { document, words, flush } = await openBuiltRegister(
		"?search=SDK%20for%20Java%201.x",
	);
	const row = document.getElementById("sdk-java-v1");
	const ahead = document.getElementById("versions-ahead");
	const past = document.getElementById("versions-gone-2025");
	const dial = document.getElementById("when");
	for (const [action, expected] of [
		[null, ["versions-gone-2025", false, true, false]],
		[
			async () => {
				dial.value = String(daysFrom(words.start, "2025-06-01"));
				await dial.fire("input");
				flush();
				await dial.fire("change");
			},
			["versions-ahead", false, false, true],
		],
		[
			() => document.getElementById("back").click(),
			["versions-gone-2025", false, true, false],
		],
	]) {
		if (action) await action();
		flush();
		assert.deepEqual(
			[
				row.closest(".entry-group").id,
				row.parentElement.hidden,
				ahead.hasAttribute("data-not-found"),
				past.hasAttribute("data-not-found"),
			],
			expected,
		);
	}
});

it("the search counts one and two matching entries", async () => {
	const { document, flush } = await openBuiltRegister("");
	const field = document.getElementById("find-input");
	for (const [query, words, entries] of [
		["glacier select", "1 entry", ["s3-glacier-select"]],
		["glacier", "2 entries", ["s3-glacier-select", "s3-glacier-direct"]],
	]) {
		field.value = query;
		await field.fire("input");
		flush();
		assert.equal(document.querySelector(".find-status").textContent, words);
		assert.deepEqual(
			document
				.querySelectorAll("main .row")
				.filter((row) => !row.parentElement.hidden)
				.map((row) => row.id),
			entries,
		);
	}
});

it("an address opens and lands a previously hidden row after clearing the search", async () => {
	const { document, changeHash, flush, landings } = await openBuiltRegister("");
	const field = document.getElementById("find-input");
	field.value = "glacier";
	await field.fire("input");
	flush();
	const hidden = document.getElementById("qldb");
	assert.equal(hidden.parentElement.hidden, true);
	changeHash("#qldb");
	assert.equal(field.value, "");
	assert.equal(hidden.parentElement.hidden, false);
	assert.equal(
		hidden.querySelector(".row-knob").getAttribute("aria-expanded"),
		"true",
	);
	assert.deepEqual(landings, [{ id: "qldb", block: "start" }]);
});
