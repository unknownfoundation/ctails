import assert from "node:assert/strict";
import { it } from "node:test";
import { runMentions } from "../../../../check/mentions/mentions.mjs";
import {
	buildMentionInspector,
	buildTree,
	OTHER_PROJECT,
	TOOL,
} from "../../../../shared/testing/fixtures/mention-values.mjs";

const ANOTHER_PROJECT_BY_NAME_PATTERN = /another project by name/;

const inspectMentions = buildMentionInspector(runMentions);

it("reads data and text files without enforcing prose rules in them", () => {
	const marker = ["TO", "DO"].join("");
	const result = inspectMentions(
		buildTree({
			"data/cloudsoup/areas/example.json": {
				name: { text: "Storage" },
				note: marker,
			},
			"data/cloudsoup/cards/example.json": [],
			"src/soup/fixture.txt": `// ${marker}\n`,
		}),
	);

	assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"mentions: 5 docs and code files read, 0 findings",
	]);
});

it("allows work-marker spellings in word values and flags them in authored prose", () => {
	const marker = ["TO", "DO"].join("");
	const area = `${marker} Storage`;
	const label = `${marker} Search`;
	const result = inspectMentions(
		buildTree({
			"data/cloudsoup/areas/example.json": { name: { text: area } },
			"data/cloudsoup/cards/example.json": [],
			"src/shared/locales/search.mjs": { webSearch: { label } },
			"src/soup/README.md": `${area}\n${label}\n`,
		}),
	);

	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		`mentions: src/soup/README.md:1: an open task marker: ${area}`,
		`mentions: src/soup/README.md:2: an open task marker: ${label}`,
		"mentions: 5 docs and code files read, 2 findings",
	]);
});

it("ends green where no doc and no comment says what none should, naming the files read", () => {
	const result = inspectMentions(buildTree());

	assert.equal(result.code, 0);
	assert.equal(result.last, "mentions: 2 docs and code files read, 0 findings");
});

it("reads product documentation in the default and product-specific checks", () => {
	const date = "2026-01-02";
	const path = "docs/soup/overview.md";
	const lawful = inspectMentions(buildTree({ [path]: "A published state.\n" }));

	assert.equal(lawful.code, 0, lawful.stderr);
	assert.equal(lawful.last, "mentions: 3 docs and code files read, 0 findings");
	for (const scope of [[], ["soup"]]) {
		const planted = inspectMentions(buildTree({ [path]: `${date}\n` }), {
			args: scope,
		});
		assert.equal(planted.code, 1, planted.stderr);
		assert.ok(
			planted.lines.includes(`mentions: ${path}:1: a calendar date: ${date}`),
		);
	}
});

it("ends red, naming the reason, on a tree with no doc and no code file", () => {
	const result = inspectMentions({});

	assert.equal(result.code, 1);
	assert.ok(
		result.lines.includes(
			"mentions: read no docs and code files: no doc and no code file in scope",
		),
	);
});

it("checks block comments and token descriptions without mistaking values for comments", () => {
	const day = "2026-01-02";
	const result = inspectMentions(
		buildTree({
			"src/soup/x.mjs": `const location = "https://example.org/${day}";\n/* Reason\n * On ${day}.\n */\n`,
			"src/soup/x.tokens.json": `{\n  "value": "${day}",\n  "$description": "On ${day}."\n}\n`,
			"src/soup/locales/about.json": `{\n  "_": "On ${day}."\n}\n`,
		}),
	);

	assert.equal(result.code, 1);
	assert.equal(result.last, "mentions: 4 docs and code files read, 3 findings");
});

it("refuses a project name on its own in a code span", () => {
	const result = inspectMentions(
		buildTree({ "src/soup/README.md": `See \`${OTHER_PROJECT}\`.\n` }),
	);

	assert.equal(result.code, 1);
	assert.match(result.lines[0], ANOTHER_PROJECT_BY_NAME_PATTERN);
});

it("checks JSON notes and YAML comments as part of the source", () => {
	const day = "2026-01-02";
	const result = inspectMentions(
		buildTree({
			"src/soup/config/sample.json": `{"note": "On ${day}."}`,
			"scripts/check/example.yml": `name: Example # On ${day}.`,
		}),
	);

	assert.equal(result.code, 1);
	assert.equal(result.last, "mentions: 4 docs and code files read, 2 findings");
});

it("does not enforce prose rules in a code string", () => {
	const result = inspectMentions(
		buildTree({
			"src/soup/x.mjs": `// A helper.\nconst a = 'the ${TOOL}';\n`,
		}),
	);

	assert.equal(result.code, 0);
});

it("reads bundled headers, schema explanations and authored fixtures, skipping generated output", () => {
	const marker = ["TO", "DO"].join("");
	const manifest = "src/soup/build.json";
	const schema = "data/soup/schemas/card.schema.json";
	const fixture = "tests/fixtures/shared/dist/planted/clean.html";
	const result = inspectMentions(
		buildTree({
			[manifest]: { scripts: { head: ["A bundle.", marker] } },
			[schema]: { description: marker, $comment: marker, examples: [marker] },
			[fixture]: `<!-- ${marker} -->`,
			"dist/soup/index.html": `<!-- ${marker} -->`,
		}),
	);

	assert.equal(result.code, 1);
	assert.equal(
		result.lines.filter((line) => line.includes("an open task marker")).length,
		4,
		result.lines.join("\n"),
	);
	for (const path of [manifest, schema, fixture])
		assert.ok(
			result.lines.some((line) => line.startsWith(`mentions: ${path}:`)),
		);
});

it("mentions applies .gitignore to tracked and untracked files and disregards the local Git exclude", () => {
	const marker = `${["TO", "DO"].join("")}\n`;
	const eligible = ["docs/excluded/guide.md", "tracked.md", "untracked.md"];
	const checked = inspectMentions({
		".gitignore": "private-notes/\nlocal-notes.md\nforced/\ndist/\nreports/\n",
		".git/info/exclude": "excluded/\n",
		"docs/private-notes/guide.md": marker,
		"docs/forced/tracked.md": marker,
		"local-notes.md": marker,
		"local-tool/notes.md": marker,
		"dist/guide.md": marker,
		"reports/guide.md": marker,
		"src/sites.mjs": "export const SITES = {};",
		"src/shared/config/robots-agents.mjs": '{"allowed": []}',
		...Object.fromEntries(eligible.map((path) => [path, marker])),
	});
	assert.equal(checked.code, 1, checked.lines.join("\n"));
	assert.deepEqual(checked.lines, [
		...eligible.map(
			(path) => `mentions: ${path}:1: an open task marker: ${marker.trim()}`,
		),
		"mentions: 5 docs and code files read, 3 findings",
	]);
});
