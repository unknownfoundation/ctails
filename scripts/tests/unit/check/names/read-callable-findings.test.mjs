import assert from "node:assert/strict";
import { it } from "node:test";
import { readFileSync } from "node:fs";
import { readCallableFindings } from "../../../../check/names/read-callable-findings.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const names = `## Generic verbs
| Verb | Operation | Result |
| paint | Draw | No value |
| read | Read | Existing |
| build | Construct | Value |
## Verbs by role
| Role | Permitted verbs |
| Views | paint |
| Engine | build, domain actions, predicates |
## Vocabulary
### Allowed short forms
| x | coordinate |
| i | index |
## Clipped forms
| Form | Full word |
| ch | character |
| attrs | attributes |
| href | link address |
`;

const glossary = `## Domain action verbs
| Verb | Meaning |
| answer | Confirm a choice |
`;

const path = "src/cloudsoup/views/card.mjs";

const inspect = (source, roleSites = []) =>
	readCallableFindings(
		buildCheckValues({
			"docs/development/names.md": names,
			"docs/development/glossary.md": glossary,
			[path]: source,
			"src/cloudforest/views/card.mjs":
				"export let currentCard; export const paintCard = () => {};",
		}),
		roleSites,
	);

it("holds dictionary, case and words in Cloud Forest", () => {
	const forestPath = "src/cloudforest/views/card.mjs";
	assert.deepEqual(
		readCallableFindings(
			buildCheckValues({
				"docs/development/names.md": names,
				"docs/development/glossary.md": glossary,
				[forestPath]:
					"export function createCard(q) {}\nconst RECORD = {};\nconst attrs = {};",
			}),
		),
		[
			`${forestPath}:1: name-verb createCard — named callable starts with create`,
			`${forestPath}:1: name-word q — single letter q`,
			`${forestPath}:2: name-case RECORD — non-frozen const`,
			`${forestPath}:3: name-word attrs — clipped word attrs; use attributes`,
		],
	);
});

it("reports the verb, mutable uppercase and abbreviation plants at their declarations", () => {
	assert.deepEqual(
		inspect("export function createCard(q) {}\nconst RECORD = {};\nlet STATE;"),
		[
			`${path}:1: name-verb createCard — named callable starts with create`,
			`${path}:1: name-word q — single letter q`,
			`${path}:2: name-case RECORD — non-frozen const`,
			`${path}:3: name-case STATE — non-frozen let`,
		],
	);
});

it("accepts dictionary verbs, predicates, handlers, frozen constants and authorized short forms", () => {
	assert.deepEqual(
		inspect(
			"export function paintCard(x) {}\nconst RECORD = Object.freeze({});\nconst SIZE = 1;\nconst isActive = () => true;\nconst onPress = () => {};\nconst answerCard = () => {};",
		),
		[],
	);
});

it("reports a method and a role violation only when the site's role rule is enabled", () => {
	assert.deepEqual(inspect("const view = { createCard() {} };"), [
		`${path}:1: name-verb createCard — named callable starts with create`,
	]);
	assert.deepEqual(inspect("const view = { readCard() {} };"), []);
	assert.deepEqual(inspect("const view = { readCard() {} };", ["cloudsoup"]), [
		`${path}:1: name-role readCard — verb read in views`,
	]);
	assert.deepEqual(
		inspect("const view = { paintCard() {} };", ["cloudsoup"]),
		[],
	);
});

it("keeps JavaScript and Storage protocol methods", () => {
	assert.deepEqual(
		inspect(
			"class Card { constructor() {} toString() {} }\nconst store = {getItem() {}, setItem() {}, removeItem() {}, key() {}};",
		),
		[],
	);
});

it("keeps immutable path strings and reports symbol selectors and mutable lookalikes", () => {
	assert.deepEqual(
		inspect('import { resolve } from "node:path"; const ROOT = resolve(".");'),
		[],
	);
	assert.deepEqual(
		inspect("const buildRecord = () => ({}); const RECORD = buildRecord();"),
		[`${path}:1: name-case RECORD — non-frozen const`],
	);
	assert.deepEqual(inspect("const $ = () => null;"), [
		`${path}:1: name-verb $ — named callable starts with $`,
		`${path}:1: name-word $ — symbol abbreviation $`,
	]);
});

it("preserves anonymous default exports and contract callback fields", () => {
	assert.deepEqual(
		inspect(
			"export default function () {}\nconst readers = { answer: () => 1 };",
		),
		[],
	);
});

it("reports clipped words in bindings and methods and keeps full words and protocol keys", () => {
	assert.deepEqual(
		inspect(
			"const ch = 'a'; const view = { paintAttrs() {} }; const remainingMs = 10;",
		),
		[
			`${path}:1: name-word ch — clipped word ch; use character`,
			`${path}:1: name-word paintAttrs — clipped word attrs; use attributes`,
		],
	);
	assert.deepEqual(
		inspect(
			"const character = 'a'; const view = { paintAttributes() {} }; const remainingMs = 10; const SIZE_PX = 12; const { href: linkAddress } = source;",
		),
		[],
	);
});

it("admits the designated logging verb and still refuses an unlisted verb", () => {
	const loggerPath = "src/shared/logger.mjs";
	const installedNames = readFileSync(
		new URL("../../../../../docs/development/names.md", import.meta.url),
		"utf8",
	);
	assert.deepEqual(
		readCallableFindings(
			buildCheckValues({
				"docs/development/names.md": installedNames,
				"docs/development/glossary.md": glossary,
				[loggerPath]:
					"export function logError() {}\nexport function inventError() {}",
			}),
		),
		[
			`${loggerPath}:2: name-verb inventError — named callable starts with invent`,
		],
	);
});

it("leaves method case to Biome and retains method verb checks", () => {
	assert.deepEqual(inspect("const view = { CREATE_CARD() {} };"), [
		`${path}:1: name-verb CREATE_CARD — named callable starts with create`,
	]);
});
