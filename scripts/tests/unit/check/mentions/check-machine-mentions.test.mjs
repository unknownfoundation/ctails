import assert from "node:assert/strict";
import os from "node:os";
import { it } from "node:test";
import { runMentions } from "../../../../check/mentions/mentions.mjs";
import { buildMentionInspector } from "../../../../shared/testing/fixtures/mention-values.mjs";

const EXAMPLE_MJS_1_AN_ABSOLUTE_PATH_PATTERN =
	/example\.mjs:1: an absolute path/;

const TRAILING_1_FINDING_PATTERN = /1 finding$/;

const MACHINE_MENTION_FINDINGS_PATTERN =
	/6 docs and code files read, 6 findings$/;

const TRAILING_0_FINDINGS_PATTERN = /0 findings$/;

const inspectMentions = buildMentionInspector(runMentions);

const machineRoots = [
	"Applications",
	"Users",
	"private",
	"home",
	"tmp",
	"var",
	"opt/homebrew",
	"usr/local",
	"System",
	"nix",
	"snap",
	"proc",
	"dev",
];

for (const [description, path] of [
	...machineRoots.map((root) => [
		`the ${root} machine root`,
		["", root, "example"].join("/"),
	]),
	["a bare machine root", ["", "System"].join("/")],
	["the tilde home path", ["~", "example"].join("/")],
	["the shell home variable", ["$", "HOME"].join("")],
	["the braced shell home variable", ["$", "{HOME}/example"].join("")],
	["the Windows profile variable", ["%", "USERPROFILE", "%"].join("")],
	["the Windows application data variable", ["%", "APPDATA", "%"].join("")],
	["a Windows drive with forward slashes", ["Q:", "example"].join("/")],
	["a Windows drive with backslashes", ["Q:", "example"].join("\\")],
	["a Windows network share", ["", "", "sample-server", "share"].join("\\")],
	["a local file URL", ["file:", "", "", "Users", "x"].join("/")],
	["a Windows file URL", ["file:", "", "Q:", "example"].join("/")],
	[
		"a Windows file URL with an empty authority",
		["file:", "", "", "Q:", "example"].join("/"),
	],
	[
		"a home variable in a file URL",
		["file:", "", "", ["$", "HOME"].join(""), "example"].join("/"),
	],
	["a child of the null device", ["", "dev", "null", "example"].join("/")],
]) {
	it(`finds ${description} in a source string`, () => {
		const result = inspectMentions({
			"src/soup/example.mjs": `export const example = ${JSON.stringify(path)};\n`,
		});

		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.match(result.lines[0], EXAMPLE_MJS_1_AN_ABSOLUTE_PATH_PATTERN);
		assert.match(result.last, TRAILING_1_FINDING_PATTERN);
	});
}

it("finds machine paths in settings, generated data, markup, styles and text", () => {
	const homePath = ["~", "example"].join("/");
	const result = inspectMentions({
		"config.toml": `\npath = "${homePath}"\n`,
		"data/soup/cards/example.json": `\n{"path": "${homePath}"}\n`,
		"src/soup/config/example.yaml": `\npath: "${homePath}"\n`,
		"src/soup/fixture.txt": `\n${homePath}\n`,
		"src/soup/page.html": `\n<a href="${homePath}">Example</a>\n`,
		"src/soup/style.css": `\n.x { background: url("${homePath}"); }\n`,
	});

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(
		result.lines
			.slice(0, -1)
			.map((line) => line.split(": an absolute path")[0]),
		[
			"mentions: config.toml:2",
			"mentions: data/soup/cards/example.json:2",
			"mentions: src/soup/config/example.yaml:2",
			"mentions: src/soup/fixture.txt:2",
			"mentions: src/soup/page.html:2",
			"mentions: src/soup/style.css:2",
		],
	);
	assert.match(result.last, MACHINE_MENTION_FINDINGS_PATTERN);
});

it("allows a site address, a web URL and the null device in source strings", () => {
	const examples = [
		"/cloudsoup/storage/",
		["https://example.test/?path=", "System", "Library"].join("/"),
		["", "dev", "null"].join("/"),
		["file:", "", ""].join("/"),
		["file:", "", "", ""].join("/"),
		"file:///cloudforest/",
		["file:", "", "", "cloudforest", "?search=", "System"].join("/"),
	];
	const result = inspectMentions({
		"src/soup/example.mjs": `export const examples = ${JSON.stringify(examples)};\n`,
	});

	assert.equal(result.code, 0, result.lines.join("\n"));
	assert.match(result.last, TRAILING_0_FINDINGS_PATTERN);
});

it("ignores escaped regular expressions, closing tags and CSS function names", () => {
	const result = inspectMentions({
		"src/soup/example.html": ["<var>Value<", "var>"].join("/"),
		"src/soup/example.css":
			".example { font: var(--size)/var(--height) serif; }",
		"src/soup/example.json": { pattern: String.raw`^[\s\S]*$` },
	});

	assert.equal(result.code, 0, result.lines.join("\n"));
	assert.match(result.last, TRAILING_0_FINDINGS_PATTERN);
});

it("allows a JavaScript regex literal resembling a machine path", () => {
	const source = ["const pattern = /", "var showSetupOptions .*", "/;"].join(
		"",
	);
	const result = inspectMentions({ "src/soup/example.mjs": source });

	assert.equal(result.code, 0, result.lines.join("\n"));
	assert.equal(result.last, "mentions: 1 docs and code files read, 0 findings");
});

it("still finds a machine path in a comment beside a regex literal", () => {
	const source = [
		"const pattern = /",
		"var showSetupOptions .*",
		"/; // ",
		"/",
		"var/example",
	].join("");
	const result = inspectMentions({ "src/soup/example.mjs": source });

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"mentions: src/soup/example.mjs:1: an absolute path or home path: // " +
			["/", "var/example"].join(""),
		"mentions: 1 docs and code files read, 1 finding",
	]);
});

it("finds paths in an unterminated string and continues to other files", () => {
	const homePath = ["~", "example"].join("/");
	const result = inspectMentions({
		"src/soup/broken.mjs": `export const broken = "${homePath}`,
		"src/soup/other.mjs": `export const other = "${homePath}";`,
	});

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"mentions: src/soup/broken.mjs:1: an absolute path or home path",
		"mentions: src/soup/other.mjs:1: an absolute path or home path",
		"mentions: 2 docs and code files read, 2 findings",
	]);
});

it("finds paths and comments in a broken repository script and continues", () => {
	const homePath = ["~", "example"].join("/");
	const result = inspectMentions({
		"scripts/broken.mjs": `// ${homePath}\nexport const broken = "${homePath}`,
		"src/soup/other.mjs": `export const other = "${homePath}";`,
	});

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"mentions: scripts/broken.mjs:1: an absolute path or home path: // " +
			homePath,
		"mentions: scripts/broken.mjs:2: an absolute path or home path",
		"mentions: src/soup/other.mjs:1: an absolute path or home path",
		"mentions: 2 docs and code files read, 3 findings",
	]);
});

it("locates whole user and host names read at run time", (test) => {
	const username = "sample-login";
	const hostname = "sample.host";
	test.mock.method(os, "userInfo", () => ({ username }));
	test.mock.method(os, "hostname", () => hostname);
	const result = inspectMentions({
		"settings.toml": `user = "${username}"\nhost = "${hostname}"\n`,
		"src/soup/fixture.txt": `before-${username}suffix sample-host\n`,
	});

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines, [
		"mentions: settings.toml:1: a machine user name",
		"mentions: settings.toml:2: a machine host name",
		"mentions: 2 docs and code files read, 2 findings",
	]);
});

for (const [username, hostname, text] of [
	["ci", "vm", "Run on the ci vm."],
	["root", "localhost", "Resolve localhost from the repository root."],
	["runner", "localhost", "Reach localhost through the runner."],
	["root", "mac", "Locate the MAC address on a Mac from the project root."],
]) {
	it(`allows ordinary text colliding with ${username} and ${hostname}`, (test) => {
		test.mock.method(os, "userInfo", () => ({ username }));
		test.mock.method(os, "hostname", () => hostname);
		const result = inspectMentions({ "src/soup/README.md": text });

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, TRAILING_0_FINDINGS_PATTERN);
	});
}
