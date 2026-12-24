import assert from "node:assert/strict";
import { it } from "node:test";
import { runDumpPages } from "../../../../report/dump-pages/dump-pages.mjs";

const output = "/prepared-report";
const tags = "<html><p>review</p></html>";
const image = Buffer.from([8, 16, 24]);
const prepareDump = ({ markup = tags, errors = [] } = {}) => {
	const requests = [];
	const writes = [];
	const messages = [];
	const problems = [];
	const ports = [];
	const page = {
		js: (code) => {
			assert.equal(code, "document.documentElement.outerHTML");
			return markup;
		},
		errors: () => errors,
		frame: () => image,
	};
	return {
		requests,
		writes,
		messages,
		problems,
		ports,
		effects: {
			readOutputPath: (path) => path,
			withPage: (port, capture) => {
				ports.push(port);
				return capture(page);
			},
			load: (_page, address, { viewport }) =>
				requests.push({ address, viewport }),
			write: (path, value) => writes.push([path, value]),
			writeLine: (line) => messages.push(line),
			writeProblem: (line) => problems.push(line),
		},
	};
};

it("selects named and default viewports and pairs each address with its markup and frame", async () => {
	const ready = prepareDump();
	const args = [
		"--out",
		output,
		"--port=9731",
		"phone-360=page?q=1",
		"tablet-768=page?q=2",
		"wide=page?q=3",
	];
	assert.equal(await runDumpPages(args, ready.effects), 0);
	assert.deepEqual(ready.ports, ["9731"]);
	assert.deepEqual(ready.requests, [
		{ address: "page?q=1", viewport: { width: 360, height: 740 } },
		{ address: "page?q=2", viewport: { width: 768, height: 1024 } },
		{ address: "page?q=3", viewport: { width: 1440, height: 900 } },
	]);
	assert.deepEqual(
		ready.writes,
		["phone-360", "tablet-768", "wide"].flatMap((name) => [
			[output + "/" + name + ".html", tags],
			[output + "/" + name + ".png", image],
		]),
	);
	assert.deepEqual(ready.messages, [
		"dump: 3 pages read, 3 DOMs and 3 frames written",
	]);
	assert.deepEqual(ready.problems, []);
});

for (const [markup, errors, problem] of [
	["", [], "empty DOM"],
	[tags, ["name missing", "page refused"], "name missing | page refused"],
]) {
	it(`refuses a page with ${problem} before writing either output`, async () => {
		const ready = prepareDump({ markup, errors });
		assert.equal(
			await runDumpPages(["--out", output, "one=page"], ready.effects),
			1,
		);
		assert.deepEqual(ready.problems, ["dump: one: " + problem]);
		assert.deepEqual(ready.writes, []);
		assert.deepEqual(ready.messages, []);
	});
}

for (const [args, problem] of [
	[["plain=page"], "expected an output path"],
	[
		["--out", output, "unknown-job"],
		"invalid or repeated page name in unknown-job",
	],
]) {
	it("refuses " + problem + " before opening a page", async () => {
		const ready = prepareDump();
		const { readOutputPath: _mockPath, ...effects } = ready.effects;
		assert.equal(await runDumpPages(args, effects), 1);
		assert.deepEqual(ready.ports, []);
		assert.deepEqual(ready.writes, []);
		assert.deepEqual(ready.messages, []);
		assert.deepEqual(ready.problems, ["dump: " + problem]);
	});
}
