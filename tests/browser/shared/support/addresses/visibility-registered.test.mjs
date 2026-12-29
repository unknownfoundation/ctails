// The readiness of the registered states that the sites share, judged at their own widths.
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { reachedState } from "./registered.mjs";
import { registeredAddresses } from "./registered-addresses.mjs";
import {
	PRODUCT,
	STORAGE,
	painted,
	inDocument,
} from "./fixtures/registered-visibility-fixture.mjs";

const CLOUDSOUP_STORAGE_INDEX_S3_PATTERN =
	/cloudsoup\/storage\/index\.html\?search=s3.*states\[1\].*states\[3\]/;

const CLOUDSOUP_EMPTY_PAGE_REGISTRY_PATTERN = /cloudsoup: empty page registry/;

const SUNSET_DATE = "cloudsunset/index.html?day=2026-12";

const reachedSunset = (
	date,
	{
		address = SUNSET_DATE,
		slider = "30",
		expanded = null,
		alsoExpanded = false,
		dateText,
		hash = "",
		elements = {},
		live = true,
	} = {},
) => {
	const words = {
		start: "2026-11-01",
		span: 90,
		checkedOn: "2026-11-24",
		anchors: { alias: "canonical" },
		day: "{day} {month} {year}",
		months: [
			"Jan",
			"Feb",
			"Mar",
			"Apr",
			"May",
			"Jun",
			"Jul",
			"Aug",
			"Sep",
			"Oct",
			"Nov",
			"Dec",
		],
	};
	const openRows = [expanded, alsoExpanded && "other"].filter(Boolean);
	const ids = Object.fromEntries(
		["canonical", "other"].map((id) => [
			id,
			{ querySelector: () => openRows.includes(id) },
		]),
	);
	const label = {
		"2026-11-01": "1 Nov 2026",
		"2026-11-24": "24 Nov 2026",
		"2026-12-01": "1 Dec 2026",
		"2026-12-02": "2 Dec 2026",
	}[date];
	return inDocument(
		reachedState,
		{
			elements: {
				"main h2": { textContent: "The register" },
				"#sunset-words": { textContent: JSON.stringify(words) },
				"#when": { value: slider },
				".dial-date": {
					...painted,
					dateTime: date,
					textContent: dateText ?? label,
				},
				...elements,
			},
			ids,
			list: {
				"main .row:has(.row-knob[aria-expanded=true])": openRows.map((id) => ({
					id,
				})),
			},
			location: { hash },
			documentElement: {
				classList: { contains: (name) => name === "is-live" && live },
			},
		},
		{ product: "cloudsunset", address, phone: false },
	);
};

describe("Registered state of Cloud Sunset", () => {
	it("requires the selected month in both the dial and visible date", () => {
		assert.equal(reachedSunset("2026-12-01"), true);
		assert.equal(reachedSunset("2026-12-02"), false);
		assert.equal(
			reachedSunset("2026-12-02", { dateText: "1 Dec 2026" }),
			false,
		);
		assert.equal(
			reachedSunset("2026-12-01", { dateText: "January 1, 1999" }),
			false,
		);
		assert.equal(reachedSunset("2026-12-01", { slider: "31" }), false);
		assert.equal(
			reachedSunset("2026-12-01", {
				elements: {
					".dial-date": {
						dateTime: "2026-12-01",
						textContent: "1 Dec 2026",
						checkVisibility: () => false,
					},
				},
			}),
			false,
		);
		assert.equal(
			reachedSunset("2026-12-02", {
				address: "cloudsunset/index.html?day=2026-12-02",
				slider: "31",
			}),
			true,
		);
	});

	it("requires the alias to expand its canonical row", () => {
		const address = "cloudsunset/index.html#alias",
			date = "2026-11-24",
			slider = "23";
		assert.equal(
			reachedSunset(date, {
				address,
				slider,
				expanded: "canonical",
				hash: "#alias",
			}),
			true,
		);
		assert.equal(
			reachedSunset(date, {
				address,
				slider,
				expanded: "other",
				hash: "#alias",
			}),
			false,
		);
		assert.equal(
			reachedSunset(date, {
				address,
				slider,
				expanded: "canonical",
				alsoExpanded: true,
				hash: "#alias",
			}),
			false,
		);
		assert.equal(
			reachedSunset(date, {
				address,
				slider,
				expanded: "canonical",
				hash: "#other",
			}),
			false,
		);
	});

	it("verifies scripts, search, About, and the dial date at their own address", () => {
		assert.equal(reachedSunset("2026-12-01", { live: false }), false);
		assert.equal(
			reachedSunset("2026-12-01", { elements: { "main h2": null } }),
			false,
		);
		const date = "2026-11-24",
			slider = "23";
		const search = "cloudsunset/index.html?search=glacier";
		const about = "cloudsunset/index.html?dialog=about";
		assert.equal(
			reachedSunset(date, {
				address: search,
				slider,
				elements: { "#find-input": { value: "glacier" } },
			}),
			true,
		);
		assert.equal(
			reachedSunset(date, {
				address: search,
				slider,
				elements: { "#find-input": { value: "zzzz" } },
			}),
			false,
		);
		assert.equal(
			reachedSunset(date, {
				address: about,
				slider,
				elements: { "#about": { open: true } },
			}),
			true,
		);
		assert.equal(
			reachedSunset(date, {
				address: about,
				slider,
				elements: { "#about": { open: false } },
			}),
			false,
		);
		assert.equal(
			reachedSunset("2026-11-01", {
				address: "cloudsunset/index.html?day=1900-01",
				slider: "0",
			}),
			true,
		);
		assert.equal(
			reachedSunset("2026-11-01", {
				address: "cloudsunset/index.html?day=1970-01-01",
				slider: "0",
			}),
			true,
		);
		assert.equal(
			reachedSunset(date, {
				address: "cloudsunset/index.html?day=invalid",
				slider,
			}),
			true,
		);
		assert.equal(
			reachedSunset(date, {
				address: "cloudsunset/index.html?day=2026-11-31",
				slider,
			}),
			true,
		);
	});
});

describe("Registered address discovery", () => {
	it("names both declarations of a repeated literal state while keeping the plain page and distinct states", (context) => {
		const root = buildTestScratch("registered-addresses-");
		context.after(() => rmSync(root, { recursive: true, force: true }));
		const app = join(root, "src", PRODUCT);
		mkdirSync(app, { recursive: true });
		const path = join(app, "page-registry.json");
		const plain = { page: STORAGE, state: "", shows: "Storage" };
		const search = {
			page: STORAGE,
			state: "?search=s3",
			shows: "Search for S3",
		};
		const about = {
			page: STORAGE,
			state: "?dialog=about",
			shows: "About this page",
		};
		const write = (states) =>
			writeFileSync(path, JSON.stringify({ pages: { [STORAGE]: {} }, states }));
		write([plain, search, about]);
		assert.deepEqual(registeredAddresses(PRODUCT, root), [
			plain,
			search,
			about,
		]);
		write([plain, search, about, { ...search, shows: "Repeated search" }]);
		assert.throws(
			() => registeredAddresses(PRODUCT, root),
			new RegExp(CLOUDSOUP_STORAGE_INDEX_S3_PATTERN),
		);
		write([]);
		assert.throws(
			() => registeredAddresses(PRODUCT, root),
			new RegExp(CLOUDSOUP_EMPTY_PAGE_REGISTRY_PATTERN),
		);
		writeFileSync(path, JSON.stringify({ pages: {}, states: [plain] }));
		assert.throws(
			() => registeredAddresses(PRODUCT, root),
			new RegExp(CLOUDSOUP_EMPTY_PAGE_REGISTRY_PATTERN),
		);
	});
});
