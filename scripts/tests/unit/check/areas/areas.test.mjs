// Forest’s area toggle shows its name and keeps its counts in attributes.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collectCheckSelection } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import { runAreas } from "../../../../check/areas/areas.mjs";
import { AREA_ROLES } from "../../../../check/areas/settings.mjs";
import { readAreaPolicy } from "../../../../check/check-policies/read-check-policy.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const TRAILING_1_TOGGLE_READ_0_FINDINGS_PATTERN =
	/1 toggle[s]? read, 0 findings$/;
const AREAS_CLOUD_SOUP_BALLOON_PATTERN = /areas: cloud(?:soup|balloon):/;

const inspectAreas = (files, roles = AREA_ROLES) => {
	const report = runAreas(buildCheckValues(files), roles);
	return { ...report, last: report.lines.at(-1) };
};
const inspectForSite = (site, files, configuredRoles) => {
	const policy = readAreaPolicy(configuredRoles);
	const context = buildCheckValues(files);
	return collectCheckSelection(
		{
			args: [site],
			leaves: [{ name: "areas.mjs", products: "held" }],
			scope: {
				site,
				root: context.root,
				products: [...policy.default, "cloudballoon"],
			},
		},
		() => inspectAreas(files, policy.areaRoles),
		() => policy.default,
	);
};

const area = "storage";
const page = "dist/cloudforest/index.html";

for (const [deckArea, soupCards, diagnostic] of [
	["networking", [{}], "deck area networking is no area of Cloud Soup"],
	["storage", [], "deck area storage holds no Soup cards"],
]) {
	it(`checks the deck against Soup's populated areas: ${diagnostic}`, () => {
		const result = inspectAreas({
			"data/cloudsoup/index.json": { areas: [area] },
			"data/cloudsoup/areas/storage.json": { name: { text: "Storage" } },
			"data/cloudsoup/cards/storage.json": soupCards,
			"data/cloudballoon/catalogue.json": { areas: [area] },
			"data/cloudballoon/areas/storage.json": { id: area, name: "Storage" },
			"data/cloudforest/deck/cards.json": [{ area: deckArea }],
			[page]:
				'<button data-area="storage" data-cards="1" data-answered="0">Storage</button>',
		});

		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.includes(`areas: cloudforest: ${diagnostic}`),
			result.lines.join("\n"),
		);
	});
}
const checkToggle = (label, cards = "2", answered = "0") => {
	return inspectAreas({
		"data/cloudsoup/index.json": { areas: [area] },
		"data/cloudsoup/areas/storage.json": { name: { text: "Storage" } },
		"data/cloudsoup/cards/storage.json": [{}],
		"data/cloudballoon/catalogue.json": { areas: [area] },
		"data/cloudballoon/areas/storage.json": { id: area, name: "Storage" },
		"data/cloudforest/deck/cards.json": [{ area }, { area }],
		[page]: `<button data-area="${area}" data-cards="${cards}" data-answered="${answered}"><span>${label}</span></button>`,
	});
};

describe("Forest area toggles", () => {
	const areas = { storage: "Storage", compute: "Compute" };
	const check = (labels, toggleOrder = Object.keys(areas)) =>
		inspectAreas({
			"data/cloudsoup/index.json": { areas: Object.keys(areas) },
			"data/cloudballoon/catalogue.json": { areas: Object.keys(areas) },
			"data/cloudforest/deck/cards.json": Object.keys(areas).map(
				(deckArea) => ({
					area: deckArea,
				}),
			),
			...Object.fromEntries(
				Object.entries(areas).flatMap(([recordArea, name]) => [
					[`data/cloudsoup/areas/${recordArea}.json`, { name: { text: name } }],
					[`data/cloudsoup/cards/${recordArea}.json`, [{}]],
					[
						`data/cloudballoon/areas/${recordArea}.json`,
						{ id: recordArea, name },
					],
				]),
			),
			[page]:
				'<button data-area="all">All areas</button>' +
				toggleOrder
					.map(
						(sourceArea, index) =>
							`<button data-area="${sourceArea}" data-cards="1" data-answered="0">${labels[index]}</button>`,
					)
					.join("\n"),
		});

	it("reports both transposed area names even when the card counts match", () => {
		const planted = check(["Compute", "Storage"]);

		assert.equal(planted.code, 1);
		assert.deepEqual(
			planted.lines.filter((line) => line.startsWith("areas: cloudforest:")),
			[
				'areas: cloudforest: compute toggle reads "Storage", expected "Compute"',
				'areas: cloudforest: storage toggle reads "Compute", expected "Storage"',
			],
		);
	});

	it("accepts area labels that match both toggle IDs", () => {
		const lawful = check(["Storage", "Compute"]);

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"areas: 2 areas read, 2 forest areas read, 2 quizzes read, 2 toggles read, 0 findings",
			),
		);
	});

	it("requires the toggle order of the reference even when each label is correct", () => {
		const result = check(["Compute", "Storage"], ["compute", "storage"]);
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			"areas: cloudforest: page toggles compute, storage, expected storage, compute",
			"areas: 2 areas read, 2 forest areas read, 2 quizzes read, 2 toggles read, 1 finding",
		]);
	});

	it("accepts the Soup name and reads the initial counts from attributes", () => {
		const result = checkToggle(" Storage  ");

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, TRAILING_1_TOGGLE_READ_0_FINDINGS_PATTERN);
	});

	it("rejects a visible badge or a different area name", () => {
		for (const name of ['Storage <span class="n">2 cards</span>', "Compute"]) {
			const result = checkToggle(name);
			assert.equal(result.code, 1, result.lines.join("\n"));
			assert.ok(
				result.lines.some((line) => line.includes("storage toggle reads")),
				result.lines.join("\n"),
			);
		}
	});

	it("rejects a card count or initial answer count that disagrees with the deck", () => {
		for (const [cards, answered] of [
			["1", "0"],
			["2", "1"],
		]) {
			const result = checkToggle("Storage", cards, answered);
			assert.equal(result.code, 1, result.lines.join("\n"));
			assert.ok(
				result.lines.some((line) =>
					line.includes("should count 2 cards and 0 answered"),
				),
				result.lines.join("\n"),
			);
		}
	});
});

it("reports missing reference evidence and unrelated or mismatched quiz areas", () => {
	const result = inspectAreas({
		"data/cloudsoup/index.json": { areas: ["storage"] },
		"data/cloudsoup/areas/storage.json": { name: { text: "Storage" } },
		"data/cloudballoon/catalogue.json": { areas: ["storage", "compute"] },
		"data/cloudballoon/areas/storage.json": { id: "mismatch", name: "Storage" },
		"data/cloudballoon/areas/compute.json": { id: "compute", name: "Compute" },
	});
	assert.equal(result.code, 1);
	assert.deepEqual(
		result.lines.filter((line) => AREAS_CLOUD_SOUP_BALLOON_PATTERN.test(line)),
		[
			"areas: cloudballoon: missing or mismatched area record for storage",
			"areas: cloudballoon: the quiz compute names no area of Cloud Soup",
			"areas: cloudsoup: missing area name or card list for storage",
		],
	);
});

it("reports each empty input instead of accepting an empty reconciliation", () => {
	const result = inspectAreas({});
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		"areas: read no areas: data/cloudsoup/index.json holds none",
		"areas: read no forest areas: data/cloudforest/deck/cards.json holds no cards",
		"areas: read no quizzes: data/cloudballoon/catalogue.json holds no area",
		"areas: read no toggles: the built page of Cloud Forest holds none",
		"areas: 0 areas read, 0 forest areas read, 0 quizzes read, 0 toggles read, 4 findings",
	]);
});

it("the dispatcher and the area law follow the same configured quiz", () => {
	const overrides = { ...AREA_ROLES, quiz: "nimbus" };
	const files = {
		"src/nimbus/features/quiz/adapters/catalogue-reader.mjs": "export {};",
		"src/cloudballoon/features/quiz/adapters/catalogue-reader.mjs":
			"export {};",
		"data/cloudsoup/index.json": { areas: [area] },
		"data/cloudsoup/areas/storage.json": { name: { text: "Storage" } },
		"data/cloudsoup/cards/storage.json": [{}],
		"data/cloudforest/deck/cards.json": [{ area }],
		"data/cloudballoon/catalogue.json": { areas: [area] },
		"data/cloudballoon/areas/storage.json": { id: area, name: "Storage" },
		"data/nimbus/catalogue.json": { areas: [area] },
		"data/nimbus/areas/storage.json": { id: area, name: "Compute" },
		[page]:
			'<button data-area="storage" data-cards="1" data-answered="0">Storage</button>',
	};

	const configured = inspectForSite("nimbus", files, overrides);
	const other = inspectForSite("cloudballoon", files, overrides);

	assert.equal(configured.code, 1, configured.stderr || configured.last);
	assert.ok(
		configured.lines.includes(
			'areas: nimbus: the quiz storage is named "Compute"; Cloud Soup names it "Storage"',
		),
	);
	assert.ok(
		other.lines.includes("areas.mjs\tout of scope"),
		other.lines.join("\n"),
	);
});
