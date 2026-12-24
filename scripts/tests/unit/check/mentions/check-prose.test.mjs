import assert from "node:assert/strict";
import { posix } from "node:path";
import { it } from "node:test";
import { runMentions } from "../../../../check/mentions/mentions.mjs";
import {
	buildMentionInspector,
	buildTree,
	OTHER_PROJECT,
	TOOL,
} from "../../../../shared/testing/fixtures/mention-values.mjs";

const inspectMentions = buildMentionInspector(runMentions);

it("finds an absolute path in a doc", () => {
	const path = posix.join("/", "Users", "someone", "file.txt");
	const result = inspectMentions(
		buildTree({ "src/soup/README.md": `Open ${path} now.\n` }),
	);

	assert.ok(
		result.lines.some((line) =>
			line.startsWith("mentions: src/soup/README.md:1: an absolute path"),
		),
	);
});

for (const [phrase, reason] of [
	["2026-01-02", "a calendar date"],
	["2 Jan 2026", "a calendar date"],
	["2026/01/02", "a calendar date"],
	["May 2025", "a calendar date"],
	[["TO", "DO"].join(""), "an open task marker"],
	["FIXME", "an open task marker"],
	["Known bug: the timer freezes", "a bug report"],
	["The build was rewritten to use a manifest", "time-relative wording"],
	["Previously the command read one file", "time-relative wording"],
	["Formerly the command wrote a list", "time-relative wording"],
	["The build no longer reads the index", "time-relative wording"],
	["For now the command reads a list", "time-relative wording"],
	["We will write a table", "time-relative wording"],
	[["~", "notes", "file"].join("/"), "an absolute path or home path"],
	[["%", "USERPROFILE", "%\\notes"].join(""), "an absolute path or home path"],
	[posix.join("/", "srv", "records", "file"), "an absolute path or home path"],
]) {
	it(`names ${reason} for "${phrase}" in source comments and documentation`, () => {
		const result = inspectMentions(
			buildTree({
				"src/soup/README.md": `See ${phrase}.\n`,
				"src/soup/x.mjs": `const phrase = "A label";\n// See ${phrase}.\n`,
			}),
		);

		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			`mentions: src/soup/README.md:1: ${reason}: See ${phrase}.`,
			`mentions: src/soup/x.mjs:2: ${reason}: // See ${phrase}.`,
			"mentions: 2 docs and code files read, 2 findings",
		]);
	});
}

it("reports an escaped network path in a literal and allows a protocol-relative address", () => {
	const networkPath = ["", "", "sample", "shared"].join("\\");
	const result = inspectMentions(
		buildTree({
			"src/soup/x.mjs": `const network = ${JSON.stringify(networkPath)};
const address = "//example.test/shared";`,
		}),
	);
	assert.deepEqual(result.lines, [
		"mentions: src/soup/x.mjs:1: an absolute path or home path",
		"mentions: 2 docs and code files read, 1 finding",
	]);
	assert.equal(result.code, 1);
});

it("refuses release history in comments and accepts descriptions of runtime order", () => {
	const result = inspectMentions(
		buildTree({
			"src/soup/order.mjs":
				"// The build used to read the whole table.\n// A later choice stays on the size interval.\n",
		}),
	);

	assert.equal(result.code, 1);
	assert.deepEqual(
		result.lines.filter((line) => line.includes("time-relative wording")),
		[
			"mentions: src/soup/order.mjs:1: time-relative wording: // The build used to read the whole table.",
		],
	);
});

it("finds the working folder named in a doc and in a code literal", () => {
	const folder = [".", "tmp"].join("");
	const result = inspectMentions(
		buildTree({
			"src/soup/README.md": `Results stay in ${folder}/runs.\n`,
			"tests/run.mjs": `const saved = '${folder}/golden/golden.json';\n`,
		}),
	);

	assert.equal(result.code, 1);
	assert.ok(
		result.lines.some((line) =>
			line.startsWith("mentions: src/soup/README.md:1: a working folder"),
		),
	);
	assert.ok(
		result.lines.some((line) =>
			line.startsWith("mentions: tests/run.mjs:1: a working folder"),
		),
	);
});

for (const [name, path, content, count] of [
	["code", "src/soup/x.mjs", (folder) => `const scratch = '${folder}';\n`, 2],
	["a test", "tests/run.mjs", (folder) => `const scratch = '${folder}';\n`, 3],
	[
		"a doc",
		"src/soup/README.md",
		(folder) => `Scratch stays in \`${folder}\`.\n`,
		2,
	],
]) {
	for (const [location, suffix] of [
		["the folder alone", ""],
		["the fallback scratch folder", "/scratch"],
	]) {
		it(`allows ${location} named in ${name}`, () => {
			const folder = [".", "tmp"].join("") + suffix;
			const result = inspectMentions(buildTree({ [path]: content(folder) }));

			assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
			assert.equal(
				result.last,
				`mentions: ${count} docs and code files read, 0 findings`,
			);
		});
	}
}

it("refuses a sibling of the fallback scratch folder in code", () => {
	const folder = [".", "tmp"].join("");
	const result = inspectMentions(
		buildTree({
			"src/soup/x.mjs": `const saved = '${folder}/scratchpad';\n`,
		}),
	);

	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		`mentions: src/soup/x.mjs:1: a working folder: const saved = '${folder}/scratchpad';`,
		"mentions: 2 docs and code files read, 1 finding",
	]);
});

it("refuses working and absolute paths at prose and source opening boundaries", () => {
	const folder = [".", "tmp"].join("");
	const machine = posix.join("/", "Users", "someone", "file.txt");
	const absolute = posix.join("/", "srv", "records", "file");
	const openings = ["", "[", "{", "<", "(", '"', "'", "`", "="];
	const lines = openings.flatMap((opening) => [
		opening + folder + "/session-log",
		opening + absolute,
	]);
	const result = inspectMentions(
		buildTree({
			"src/soup/README.md": lines.join("\n"),
			"src/soup/x.mjs": openings
				.map(
					(opening) =>
						"const example = " + JSON.stringify(opening + machine) + ";",
				)
				.join("\n"),
		}),
	);

	assert.equal(result.code, 1);
	assert.equal(
		result.last,
		`mentions: 2 docs and code files read, ${openings.length * 3} findings`,
	);
	for (const [index, opening] of openings.entries()) {
		assert.ok(
			result.lines.some((line) =>
				line.startsWith(
					`mentions: src/soup/README.md:${2 * index + 1}: a working folder`,
				),
			),
			opening,
		);
		assert.ok(
			result.lines.some((line) =>
				line.startsWith(
					`mentions: src/soup/README.md:${2 * index + 2}: an absolute path`,
				),
			),
			opening,
		);
		assert.ok(
			result.lines.some((line) =>
				line.startsWith(
					`mentions: src/soup/x.mjs:${index + 1}: an absolute path`,
				),
			),
			opening,
		);
	}

	const lawful = inspectMentions(
		buildTree({
			"src/soup/README.md": [
				"[" + folder + "]",
				"[" + folder + "/scratch]",
			].join("\n"),
		}),
	);

	assert.equal(lawful.code, 0, lawful.lines.join("\n"));
});

it("refuses a checkout subfolder beside other punctuation", () => {
	const folder = [".", "tmp"].join("");
	const openings = ["*", "!", "|", ",", ";", ">", "]"];
	const result = inspectMentions(
		buildTree({
			"src/soup/README.md": openings
				.map((opening) => opening + folder + "/session-log")
				.join("\n"),
		}),
	);

	assert.equal(result.code, 1);
	assert.equal(
		result.last,
		`mentions: 2 docs and code files read, ${openings.length} findings`,
	);
});

it("leaves the system temporary folder of a test alone", () => {
	const result = inspectMentions(
		buildTree({
			"tests/run.mjs": "const scratch = mkdtempSync(join(tmpdir(), 'run-'));\n",
		}),
	);

	assert.equal(result.code, 0);
});

it("finds a machine-specific executable path in source code", () => {
	const path = posix.join("/", "Applications", "Example Browser", "browser");
	const result = inspectMentions(
		buildTree({ "tests/run.mjs": `spawn(${JSON.stringify(path)});\n` }),
	);

	assert.equal(result.code, 1);
	assert.ok(
		result.lines.some((line) =>
			line.startsWith("mentions: tests/run.mjs:1: an absolute path"),
		),
	);
});

it("finds the word of a tool that writes in a comment, and another project’s name", () => {
	const result = inspectMentions(
		buildTree({
			"src/soup/x.mjs": `// the ${TOOL} wrote this\n// from ${OTHER_PROJECT}\nconst a = 1;\n`,
		}),
	);

	assert.ok(
		result.lines.some((line) =>
			line.startsWith("mentions: src/soup/x.mjs:1: a mention of AI"),
		),
	);
	assert.ok(
		result.lines.some((line) =>
			line.startsWith("mentions: src/soup/x.mjs:2: another project by name"),
		),
	);
});

it("passes an id joined by hyphens in a code span, and finds the same word in prose beside it", () => {
	const word = ["A", "I"].join("");
	const green = inspectMentions(
		buildTree({
			"src/soup/README.md": `Opens at \`#sagemaker-${word.toLowerCase()}-rename\`.\n`,
		}),
	);

	assert.equal(green.code, 0, green.lines.join("\n"));

	const red = inspectMentions(
		buildTree({
			"src/soup/README.md": `Opens at \`#sagemaker-${word.toLowerCase()}-rename\`, written by ${word}.\n`,
		}),
	);

	assert.ok(
		red.lines.some((line) =>
			line.startsWith("mentions: src/soup/README.md:1: a mention of AI"),
		),
	);
});

it("passes a registered state query and still finds the same term in prose", () => {
	const term = ["a", "i"].join("");
	const address = "`?step=4&game=ladder&seats=1&areas=generative-" + term + "`";
	const root = buildTree({
		"src/soup/README.md": address + "\nWritten by " + term + ".\n",
	});
	const result = inspectMentions(root);
	const findings = result.lines.filter((line) =>
		line.startsWith("mentions: src/soup/README.md:"),
	);

	assert.equal(findings.length, 1, result.lines.join("\n"));
	assert.match(findings[0], /^mentions: src\/soup\/README.md:2:/);
});

it("passes an address of ids joined by slashes in a code span, and an area's or a service's AWS name from the generated records", () => {
	const word = ["A", "I"].join("");
	const address = inspectMentions(
		buildTree({
			"src/soup/README.md": `Opens at \`cloudsoup/generative-${word.toLowerCase()}/index.html\`.\n`,
		}),
	);

	assert.equal(address.code, 0, address.lines.join("\n"));

	const area = {
		name: `Generative ${word}`,
		services: [
			{ name: `Amazon SageMaker ${word}`, short_name: `SageMaker ${word}` },
		],
	};
	const records = {
		"data/cloudsoup/areas/x.json": { name: { text: area.name } },
		"data/cloudsoup/cards/x.json": area.services.map((service) => ({
			name: { text: service.name },
			shortName: { text: service.short_name },
		})),
	};
	const names = inspectMentions(
		buildTree({
			...records,
			"src/soup/README.md": `## Generative ${word}\n## The card of SageMaker ${word}\n`,
		}),
	);

	assert.equal(names.code, 0, names.lines.join("\n"));

	const prose = inspectMentions(
		buildTree({
			...records,
			"src/soup/README.md": `SageMaker ${word}, written by ${word}.\n`,
		}),
	);

	assert.ok(
		prose.lines.some((line) =>
			line.startsWith("mentions: src/soup/README.md:1: a mention of AI"),
		),
	);
});

it("finds a tool, a model or a project named in a code span that is no built page's address", () => {
	const tool = ["clau", "de"].join(""),
		model = ["gp", "t-4o"].join(""),
		agents = ["age", "nts"].join("");
	const spans = [
		`\`${tool}.ai\``,
		`\`prompts/${model}/${agents}.md\``,
		`\`${OTHER_PROJECT}/docs/sites\``,
	];
	const result = inspectMentions(
		buildTree({
			"src/soup/README.md":
				spans.map((span) => `See ${span}.`).join("\n") + "\n",
		}),
	);

	assert.equal(result.code, 1);
	for (const line of [1, 2, 3])
		assert.ok(
			result.lines.some((findingLine) =>
				findingLine.startsWith(`mentions: src/soup/README.md:${line}: `),
			),
			`line ${line}: ${result.lines.join("\n")}`,
		);
});

it("finds defect markers, project names and dates in diagnostics", () => {
	const marker = ["TO", "DO"].join("");
	const project = ["pipe", "line"].join("");
	const result = inspectMentions(
		buildTree({
			"src/soup/x.mjs": [
				`throw new Error(${JSON.stringify(`${marker} ${project} 2026-01-02`)});`,
				`console.error(\`Known bug: the timer freezes at \${time}.\`);`,
				`warn(\`The build was rewritten to use \${manifest}.\`);`,
				'console.warn("Missing rule: " + "FIXME");',
				'const rule = "FIXME";',
			].join("\n"),
		}),
	);

	assert.equal(result.code, 1);
	for (const [line, reason] of [
		[1, "a calendar date"],
		[1, "an open task marker"],
		[1, "another project by name"],
		[2, "a bug report"],
		[3, "time-relative wording"],
		[4, "an open task marker"],
	]) {
		assert.ok(
			result.lines.some((text) =>
				text.startsWith(`mentions: src/soup/x.mjs:${line}: ${reason}`),
			),
			result.lines.join("\n"),
		);
	}
	assert.equal(
		result.lines.some((text) => text.startsWith("mentions: src/soup/x.mjs:5:")),
		false,
	);
});

it("refuses a banned word even when a locale label contains it", () => {
	const word = ["A", "I"].join("");
	const locale = { webSearch: { label: `Ask ${word}` } };
	const label = inspectMentions(
		buildTree({
			"src/shared/locales/search.mjs": locale,
			"src/soup/README.md": `The mark "Ask ${word}" stands beside a sub-heading.\n`,
		}),
	);

	assert.equal(label.code, 1, label.lines.join("\n"));

	const prose = inspectMentions(
		buildTree({
			"src/shared/locales/search.mjs": locale,
			"src/soup/README.md": `The mark "Ask ${word}" was drawn by ${word}.\n`,
		}),
	);

	assert.equal(prose.code, 1);
	assert.ok(
		prose.lines.some((text) =>
			text.startsWith("mentions: src/soup/README.md:1: a mention of"),
		),
		prose.lines.join("\n"),
	);

	const unread = inspectMentions(
		buildTree({
			"src/soup/README.md": `The mark "Ask ${word}" stands beside a sub-heading.\n`,
		}),
	);

	assert.equal(unread.code, 1);
});
