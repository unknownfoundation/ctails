import assert from "node:assert/strict";
import { it } from "node:test";
import { buildNameCensus } from "../../../../report/name-census/name-census.mjs";

const names = `## Generic verbs
| Verb | Operation | Result |
| paint | Draw | No value |
| bind | Attach | Unbind |
## Verbs by role
| Role | Permitted verbs |
| Views | paint |
## Vocabulary
### Allowed short forms
| Form | Meaning |
| id | Identifier |
`;
const glossary = `| Term | Meaning | Existing spelling |
| creature | Table animal | critter |
| creature | Rank band | |
`;

it("lists names and flags the documented role, dictionary, binding and vocabulary conflicts", () => {
	const files = [
		{
			path: "src/forest/features/table/views/focus.mjs",
			source: `export let WORDS; export function bindCreature(g) { WORDS = g; } export function connectPage() {} const name = "--critter-width"; document.addEventListener("click", connectPage);`,
		},
		{
			path: "src/forest/build/templates/focus.mjs",
			source: "export function renderPage() {}",
		},
		{
			path: "src/forest/config/site.mjs",
			source: "export default { creature: 1 };",
		},
		{
			path: "src/soup/style.css",
			source: ".critter { color: var(--creature); }",
		},
	];
	const options = {
		names,
		glossary,
		storageRegistry: "src/shared/config/storage-keys.mjs",
	};
	const result = buildNameCensus(files, options);
	for (const expected of [
		"role-verb\tbindCreature",
		"verb-dictionary\tconnectPage",
		"mutable-uppercase\tWORDS",
		"abbreviation\tg",
		"same-name-candidate\tfocus.mjs",
		"synonym-candidate\tcritter",
		"same-word-candidate\tcreature",
		"event\tclick",
		"setting\tcreature",
		"class\tcritter",
		"custom-property\t--creature",
	])
		assert.ok(result.includes(expected), expected);
	assert.equal(buildNameCensus(files.toReversed(), options), result);
});
