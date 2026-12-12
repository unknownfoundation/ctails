// Unit tests of the mentions check (scripts/check/mentions.mjs), on made trees. Claims, from its header:
//   1. A README and a code file whose comments name none of the three things the check bans end green on `N docs and code
//      files read, 0 findings`.
//   2. A tree with no doc and no code file ends red with the reason.
//   3. An absolute path in a doc, the word of a tool that writes in a comment and another project's name in a comment are
//      each a finding with their line.
//   4. Ordinary data strings are outside the scan, while diagnostic literals and shipped comments are read.
//      An id joined by hyphens, or an address of ids
//      joined by slashes, in a code span (an address of the content) is not a mention, nor is AWS's name of an area or a
//      service name in the generated records.
//   5. The working folder of a checkout is named neither in a doc nor in code; the system's temporary folder may be used.
//   6. A locale label cannot exempt a banned word.
//   The banned words are put together from parts below, so that this file names none of them itself.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { posix } from "node:path";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const TOOL = ["assis", "tant"].join("");
const OTHER_PROJECT = ["service", "decoder"].join("-");
const tree = (changes = {}) =>
	makeTree({
		"src/soup/README.md": "A reference.\n",
		"src/soup/x.mjs": "// A helper.\nconst a = 1;\n",
		...changes,
	});

describe("mentions check", () => {
	after(removeTrees);

	it("N153 reads a work marker in a block comment and leaves quoted delimiters alone", () => {
		const marker = ["TO", "DO"].join("");
		const run = (comment) =>
			runCheck(
				"mentions",
				tree({
					"src/soup/x.mjs": `\nconst label = "/* ${marker} */";\n/* ${comment} */\n`,
				}),
			);
		const planted = run(marker);
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`mentions: src/soup/x.mjs:3: an open task marker: /* ${marker} */`,
			"mentions: 2 docs and code files read, 1 finding",
		]);
		const lawful = run("The label illustrates a block delimiter.");
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"mentions: 2 docs and code files read, 0 findings",
		);
	});

	it("limits the source scan by file kind", () => {
		const marker = ["TO", "DO"].join("");
		const result = runCheck(
			"mentions",
			tree({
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
			"mentions: 2 docs and code files read, 0 findings",
		]);
	});

	it("allows work-marker spellings in word values and flags them in authored prose", () => {
		const marker = ["TO", "DO"].join("");
		const area = `${marker} Storage`;
		const label = `${marker} Search`;
		const result = runCheck(
			"mentions",
			tree({
				"data/cloudsoup/areas/example.json": { name: { text: area } },
				"data/cloudsoup/cards/example.json": [],
				"src/shared/locales/search.json": { webSearch: { label } },
				"src/soup/README.md": `${area}\n${label}\n`,
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`mentions: src/soup/README.md:1: an open task marker: ${area}`,
			`mentions: src/soup/README.md:2: an open task marker: ${label}`,
			"mentions: 3 docs and code files read, 2 findings",
		]);
	});

	it("ends green where no doc and no comment says what none should, naming the files read", () => {
		const result = runCheck("mentions", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"mentions: 2 docs and code files read, 0 findings",
		);
	});

	it("leaves the documentation tree unscanned but refuses a date in source", () => {
		const date = "2026-01-02";
		const document = { "docs/soup/states.md": date + "\n" };
		const lawful = runCheck("mentions", tree(document));
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"mentions: 2 docs and code files read, 0 findings",
		);
		const planted = runCheck(
			"mentions",
			tree({ ...document, "src/soup/x.mjs": "// " + date + "\n" }),
		);
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			"mentions: src/soup/x.mjs:1: a calendar date: // " + date,
			"mentions: 2 docs and code files read, 1 finding",
		]);
	});

	it("ends red, naming the reason, on a tree with no doc and no code file", () => {
		const result = runCheck("mentions", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"mentions: read no docs and code files: no doc and no code file in scope",
			),
		);
	});

	it("finds an absolute path in a doc", () => {
		const path = posix.join("/", "Users", "someone", "file.txt");
		const result = runCheck(
			"mentions",
			tree({ "src/soup/README.md": `Open ${path} now.\n` }),
		);
		assert.ok(
			result.lines.some((line) =>
				line.startsWith("mentions: src/soup/README.md:1: an absolute path"),
			),
		);
	});

	for (const [name, phrase] of [
		["an ISO day", "2026-01-02"],
		["a written day", "2 Jan 2026"],
		["a slash-separated day", "2026/01/02"],
		["a month and year", "May 2025"],
		["an open task", ["TO", "DO"].join("")],
		["a defect marker", "FIXME"],
		["a bug report", "Known bug: the timer freezes"],
		["project history", "The build was rewritten to use a manifest"],
		["a home path", ["~", "notes", "file"].join("/")],
		["a Windows home path", ["%USERPROFILE%", "notes"].join("\\")],
		["an absolute path", posix.join("/", "srv", "records", "file")],
	]) {
		it(`refuses ${name} in source comments and documentation`, () => {
			const result = runCheck(
				"mentions",
				tree({
					"src/soup/README.md": `See ${phrase}.\n`,
					"src/soup/x.mjs": `const phrase = ${JSON.stringify(phrase)};\n// See ${phrase}.\n`,
				}),
			);
			assert.equal(result.code, 1);
			assert.ok(
				result.lines.some((line) =>
					line.startsWith("mentions: src/soup/README.md:1:"),
				),
			);
			assert.ok(
				result.lines.some((line) =>
					line.startsWith("mentions: src/soup/x.mjs:2:"),
				),
			);
		});
	}

	it("checks block comments and token descriptions without mistaking values for comments", () => {
		const day = "2026-01-02";
		const result = runCheck(
			"mentions",
			tree({
				"src/soup/x.mjs": `const location = "https://example.org/${day}";\n/* Reason\n * On ${day}.\n */\n`,
				"src/soup/x.tokens.json": `{\n  "value": "${day}",\n  "$description": "On ${day}."\n}\n`,
				"src/soup/locales/about.json": `{\n  "_": "On ${day}."\n}\n`,
			}),
		);
		assert.equal(result.code, 1);
		assert.equal(
			result.last,
			"mentions: 4 docs and code files read, 3 findings",
		);
	});

	it("refuses a project name on its own in a code span", () => {
		const result = runCheck(
			"mentions",
			tree({ "src/soup/README.md": `See \`${OTHER_PROJECT}\`.\n` }),
		);
		assert.equal(result.code, 1);
		assert.match(result.lines[0], /another project by name/);
	});

	it("checks JSON notes and YAML comments as part of the source", () => {
		const day = "2026-01-02";
		const result = runCheck(
			"mentions",
			tree({
				"src/soup/config/sample.json": `{"note": "On ${day}."}`,
				"scripts/check/example.yml": `name: Example # On ${day}.`,
			}),
		);
		assert.equal(result.code, 1);
		assert.equal(
			result.last,
			"mentions: 4 docs and code files read, 2 findings",
		);
	});

	it("refuses release history in comments and accepts descriptions of runtime order", () => {
		const result = runCheck(
			"mentions",
			tree({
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
		const result = runCheck(
			"mentions",
			tree({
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
		[
			"a test",
			"tests/run.mjs",
			(folder) => `const scratch = '${folder}';\n`,
			3,
		],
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
				const result = runCheck("mentions", tree({ [path]: content(folder) }));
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
		const result = runCheck(
			"mentions",
			tree({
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
		const result = runCheck(
			"mentions",
			tree({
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
		const lawful = runCheck(
			"mentions",
			tree({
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
		const result = runCheck(
			"mentions",
			tree({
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
		const result = runCheck(
			"mentions",
			tree({
				"tests/run.mjs":
					"const scratch = mkdtempSync(join(tmpdir(), 'run-'));\n",
			}),
		);
		assert.equal(result.code, 0);
	});

	it("finds a machine-specific executable path in source code", () => {
		const path = posix.join("/", "Applications", "Example Browser", "browser");
		const result = runCheck(
			"mentions",
			tree({ "tests/run.mjs": `spawn(${JSON.stringify(path)});\n` }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some((line) =>
				line.startsWith("mentions: tests/run.mjs:1: an absolute path"),
			),
		);
	});

	it("finds the word of a tool that writes in a comment, and another project’s name", () => {
		const result = runCheck(
			"mentions",
			tree({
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
		const green = runCheck(
			"mentions",
			tree({
				"src/soup/README.md": `Opens at \`#sagemaker-${word.toLowerCase()}-rename\`.\n`,
			}),
		);
		assert.equal(green.code, 0, green.lines.join("\n"));
		const red = runCheck(
			"mentions",
			tree({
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
		const address =
			"`?step=4&game=ladder&seats=1&areas=generative-" + term + "`";
		const root = tree({
			"src/soup/README.md": address + "\nWritten by " + term + ".\n",
		});
		const result = runCheck("mentions", root);
		const findings = result.lines.filter((line) =>
			line.startsWith("mentions: src/soup/README.md:"),
		);
		assert.equal(findings.length, 1, result.lines.join("\n"));
		assert.match(findings[0], /^mentions: src\/soup\/README.md:2:/);
	});

	it("passes an address of ids joined by slashes in a code span, and an area's or a service's AWS name from the generated records", () => {
		const word = ["A", "I"].join("");
		const address = runCheck(
			"mentions",
			tree({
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
		const names = runCheck(
			"mentions",
			tree({
				"data/cloudsoup/areas/x.json": { name: { text: area.name } },
				"data/cloudsoup/cards/x.json": area.services.map((s) => ({
					name: { text: s.name },
					shortName: { text: s.short_name },
				})),
				"src/soup/README.md": `## Generative ${word}\n## The card of SageMaker ${word}\n`,
			}),
		);
		assert.equal(names.code, 0, names.lines.join("\n"));
		const prose = runCheck(
			"mentions",
			tree({
				"data/cloudsoup/areas/x.json": { name: { text: area.name } },
				"data/cloudsoup/cards/x.json": area.services.map((s) => ({
					name: { text: s.name },
					shortName: { text: s.short_name },
				})),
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
		const result = runCheck(
			"mentions",
			tree({
				"src/soup/README.md": spans.map((s) => `See ${s}.`).join("\n") + "\n",
			}),
		);
		assert.equal(result.code, 1);
		for (const line of [1, 2, 3])
			assert.ok(
				result.lines.some((l) =>
					l.startsWith(`mentions: src/soup/README.md:${line}: `),
				),
				`line ${line}: ${result.lines.join("\n")}`,
			);
	});

	it("does not read a string of a code file", () => {
		const result = runCheck(
			"mentions",
			tree({ "src/soup/x.mjs": `// A helper.\nconst a = 'the ${TOOL}';\n` }),
		);
		assert.equal(result.code, 0);
	});

	it("finds defect markers, project names and dates in diagnostics", () => {
		const marker = ["TO", "DO"].join("");
		const project = ["pipe", "line"].join("");
		const result = runCheck(
			"mentions",
			tree({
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
			result.lines.some((text) =>
				text.startsWith("mentions: src/soup/x.mjs:5:"),
			),
			false,
		);
	});

	it("reads bundled headers, schema explanations and authored fixtures, skipping generated output", () => {
		const marker = ["TO", "DO"].join("");
		const manifest = "src/soup/build.json";
		const schema = "data/soup/schemas/card.schema.json";
		const fixture = "tests/geometry/planted/dist/planted/clean.html";
		const result = runCheck(
			"mentions",
			tree({
				[manifest]: { scripts: { head: ["A bundle.", marker] } },
				[schema]: { description: marker, $comment: marker, examples: [marker] },
				[fixture]: `<!-- ${marker} -->`,
				"dist/soup/index.html": `<!-- ${marker} -->`,
			}),
		);
		assert.equal(result.code, 1);
		assert.equal(
			result.lines.filter((line) => line.includes("an open task marker"))
				.length,
			4,
			result.lines.join("\n"),
		);
		for (const path of [manifest, schema, fixture])
			assert.ok(
				result.lines.some((line) => line.startsWith(`mentions: ${path}:`)),
			);
	});
	it("refuses a banned word even when a locale label contains it", () => {
		const word = ["A", "I"].join("");
		const locale = { webSearch: { label: `Ask ${word}` } };
		const label = runCheck(
			"mentions",
			tree({
				"src/shared/locales/search.json": locale,
				"src/soup/README.md": `The mark "Ask ${word}" stands beside a sub-heading.\n`,
			}),
		);
		assert.equal(label.code, 1, label.lines.join("\n"));
		const prose = runCheck(
			"mentions",
			tree({
				"src/shared/locales/search.json": locale,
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
		const unread = runCheck(
			"mentions",
			tree({
				"src/soup/README.md": `The mark "Ask ${word}" stands beside a sub-heading.\n`,
			}),
		);
		assert.equal(unread.code, 1);
	});
});
