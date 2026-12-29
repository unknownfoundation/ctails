// Check the page forms, data extremes and registered states that define Cloud Soup's frame sample.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pickSample } from "./soup-sample.mjs";

const NO_RETIRING_PART_NOTICE_PATTERN = /no retiring part notice/;

const page = (path) =>
	["cloudsoup", path, "index.html"].filter(Boolean).join("/");

const card = (id, { panels, ...fields } = {}) => ({
	id,
	name: { text: id },
	panels: { choose: [], cost: [], parts: [], rules: [], ...panels },
	pricingPage: null,
	formerNames: [],
	notes: [],
	partNotes: [],
	...fields,
});

const item = (options = []) => ({ lines: [], options });

const section = (items, columns) => ({
	items,
	table: { columns: Array(columns).fill({}) },
});

const fixture = () => {
	const cards = [
		card("brief"),
		card("price", { pricingPage: { text: "pricing" } }),
		card("tables", {
			panels: { parts: [section([item()], 3), section([item()], 7)] },
		}),
		card("deep", {
			panels: {
				parts: [{ items: [item([{ lines: [{ level: 3 }], options: [] }])] }],
			},
		}),
		card("formerly", { formerNames: [{ text: "Old name" }] }),
		card("retirement", { partNotes: [{ status: { value: "ended" } }] }),
		card("length", { name: { text: "The longest service name" } }),
		card("anchor"),
		card("options", {
			panels: { parts: [{ items: [item([item(), item(), item()])] }] },
		}),
		card("unused"),
	];
	const areas = [
		{
			id: "main",
			form: "full",
			services: cards,
			groups: [],
			terms: [{ name: { text: "ABC" } }],
		},
		{
			id: "short",
			form: "brief",
			services: [],
			groups: [],
			terms: [{ name: { text: "Longer term" } }],
		},
		{ id: "bare", form: "empty", services: [], groups: [], terms: [] },
	];
	const paths = [
		"",
		...areas.map((area) => area.id),
		...cards.map((targetCard) => `main/${targetCard.id}`),
	];
	const registry = {
		pages: Object.fromEntries(paths.map((path) => [page(path), {}])),
		states: [],
	};
	const renderedCards = new Map(
		cards.map(({ id }) => [
			page(`main/${id}`),
			`<article class="soup-service${["price", "tables", "deep", "options"].includes(id) ? "" : " brief"}"></article>`,
		]),
	);
	return {
		areas,
		registry,
		cards,
		readPage: (address) => renderedCards.get(address),
	};
};

const reasonsOf = (sample) =>
	Object.fromEntries(sample.map((row) => [row.page, row.reasons]));

describe("Cloud Soup frame sample", () => {
	it("samples full-area records without requiring a brief or empty area", () => {
		const { areas, registry, readPage } = fixture();
		const selected = reasonsOf(
			pickSample(
				areas.filter((area) => area.form === "full"),
				registry,
				readPage,
			),
		);
		assert.deepEqual(selected[page("main")], ["full area"]);
		assert.ok(!Object.hasOwn(selected, page("short")));
		assert.ok(!Object.hasOwn(selected, page("bare")));
	});

	it("selects each page form and each field maximum, keeping overlapping reasons on one page", () => {
		const { areas, registry, readPage } = fixture();
		const sample = pickSample(areas, registry, readPage);
		const expected = {
			"": ["Home"],
			main: ["full area"],
			short: ["brief area"],
			bare: ["empty area"],
			"main/brief": ["Brief card"],
			"main/price": ["Full card"],
			"main/tables": [
				"Card with comparison tables",
				"Widest table (7 data columns)",
				"Longest Parts panel (2 sections)",
			],
			"main/deep": ["Card with a third-level section"],
			"main/formerly": ["Renamed service"],
			"main/retirement": ["Retiring part notice (ended)"],
			"main/length": ["Longest service name (24 characters)"],
			"main/options": ["Most parts on a card (4, including options)"],
		};
		assert.equal(sample.length, Object.keys(expected).length);
		assert.deepEqual(
			reasonsOf(sample),
			Object.fromEntries(
				Object.entries(expected).map(([path, why]) => [page(path), why]),
			),
		);
	});

	it("reports an absent retiring part even when a whole-service note exists", () => {
		const { areas, registry, cards, readPage } = fixture();
		const retiring = cards.find((targetCard) => targetCard.id === "retirement");
		retiring.notes = retiring.partNotes;
		retiring.partNotes = [];
		assert.throws(
			() => pickSample(areas, registry, readPage),
			new RegExp(NO_RETIRING_PART_NOTICE_PATTERN),
		);
	});

	it("keeps the first equal maximum, then admits a previously unsampled card when it exceeds it", () => {
		const { areas, registry, cards, readPage } = fixture();
		const plant = cards.at(-1);
		plant.name.text = "The longest service name";
		assert.ok(
			!pickSample(areas, registry, readPage).some(
				(row) => row.page === page("main/unused"),
			),
		);
		plant.name.text += "!";
		const selected = reasonsOf(pickSample(areas, registry, readPage));
		assert.deepEqual(selected[page("main/unused")], [
			"Longest service name (25 characters)",
		]);
		assert.ok(!Object.hasOwn(selected, page("main/length")));
	});

	it("follows the widest group table to its first service", () => {
		const { areas, registry, readPage } = fixture();
		areas[0].groups.push({
			table: { rows: [{ type: "brief" }], columns: Array(8).fill({}) },
		});
		const selected = reasonsOf(pickSample(areas, registry, readPage));
		assert.ok(
			selected[page("main/brief")].includes("Widest table (8 data columns)"),
		);
	});

	it("takes one registered search and one anchor per section form as more cards acquire states", () => {
		const { areas, cards, registry, readPage } = fixture();
		const first = cards.find((targetCard) => targetCard.id === "anchor");
		const next = cards.find((targetCard) => targetCard.id === "unused");
		for (const targetCard of [first, next]) {
			targetCard.panels.parts.push({ id: "modes", form: "types", items: [] });
			registry.states.push({
				page: page(`main/${targetCard.id}`),
				state: `#${targetCard.id}--modes`,
			});
		}
		registry.states.push(
			{ page: page("main"), state: "?search=first" },
			{ page: page("short"), state: "?search=second" },
		);
		const selected = reasonsOf(pickSample(areas, registry, readPage));
		assert.ok(
			selected[page("main/anchor")].includes(
				"Registered types state (#anchor--modes)",
			),
		);
		assert.ok(!Object.hasOwn(selected, page("main/unused")));
		assert.ok(
			selected[page("main")].includes(
				"Registered search state (?search=first)",
			),
		);
		assert.deepEqual(selected[page("short")], ["brief area"]);
	});
});
