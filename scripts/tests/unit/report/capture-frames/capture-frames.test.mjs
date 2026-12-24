import assert from "node:assert/strict";
import { it } from "node:test";
import { runCaptureFrames } from "../../../../report/capture-frames/capture-frames.mjs";

const HEIGHT_900_PATTERN = /height="900"/;
const QUERY_SELECTOR_PANE_PATTERN = /querySelector\("\.pane"\)/;
const SELECTOR_TITLE_PATTERN = /selector = "#title"/;
const TOP_0_PATTERN = /top:0,/;
const TOP_740_PATTERN = /top:740,/;
const AMP_LEFT_PNG_PATTERN = /A&amp;left\.png/;

const output = "/prepared-frames";
const frame = Buffer.from([8, 16, 24]);
const png = (width, height) => {
	const bytes = Buffer.alloc(24);
	Buffer.from("89504e470d0a1a0a", "hex").copy(bytes);
	bytes.writeUInt32BE(width, 16);
	bytes.writeUInt32BE(height, 20);
	return bytes;
};
const prepareCapture = ({
	environment = {},
	images = {},
	decoded = 2,
	stepProblem,
	metrics = [2220, 740, 0],
	pageErrors = [],
} = {}) => {
	const requests = [];
	const writes = [];
	const lines = [];
	const problems = [];
	const scripts = [];
	const commands = [];
	const opened = [];
	const page = {
		load: (address, view) => requests.push({ address, view }),
		send: (name, value) => {
			commands.push({ name, value });
			if (name === "Runtime.evaluate" && stepProblem)
				return { exceptionDetails: { text: stepProblem } };
			return { frameTree: { frame: { id: "capture" } }, result: {} };
		},
		js: (code) => {
			scripts.push(code);
			if (code.includes("img.decode()")) return decoded;
			if (code.includes("scrollWidth")) return false;
			return metrics;
		},
		captureFrame: () => frame,
		errors: () => pageErrors,
	};
	return {
		requests,
		writes,
		lines,
		problems,
		scripts,
		commands,
		opened,
		effects: {
			environment,
			readOutputPath: (path) => path,
			readBytes: (path) => images[path],
			withPage: (port, capture) => {
				opened.push(port);
				return capture(page);
			},
			load: (_page, address, { viewport }) =>
				requests.push({ address, view: viewport }),
			wait: () => Promise.resolve(),
			write: (path, value) => writes.push([path, value]),
			writeLine: (line) => lines.push(line),
			writeProblem: (line) => problems.push(line),
		},
	};
};

it("keeps the query and fragment, supplies the anchored scroll box and obeys the job frame limit", async () => {
	const ready = prepareCapture();
	const args = [
		"--out",
		output,
		"--widths=360",
		"--max=1",
		"--at=#title",
		"review=page?q=1#title@2~.pane",
	];
	assert.equal(await runCaptureFrames(args, ready.effects), 0);
	assert.deepEqual(ready.requests, [
		{ address: "page?q=1#title", view: { width: 360, height: 740 } },
	]);
	assert.match(ready.scripts[0], QUERY_SELECTOR_PANE_PATTERN);
	assert.match(ready.scripts[0], SELECTOR_TITLE_PATTERN);
	assert.match(ready.scripts[1], TOP_0_PATTERN);
	assert.match(ready.scripts[2], TOP_740_PATTERN);
	assert.deepEqual(ready.writes, [
		[`${output}/review-360-1.png`, frame],
		[`${output}/review-360-2.png`, frame],
	]);
	assert.deepEqual(ready.lines, [
		"review 360: 2 of 3 frames, sideways scroll false",
		"capture: 1 pages, 2 frames written",
	]);
});

it("reports omitted pair operands and an undecodable image without writing a pair", async () => {
	const ready = prepareCapture({
		images: { "left.png": png(360, 740), "right.png": png(768, 1024) },
		decoded: 1,
	});
	assert.equal(
		await runCaptureFrames(["--pair", "left.png"], ready.effects),
		1,
	);
	assert.deepEqual(ready.opened, []);
	assert.equal(
		await runCaptureFrames(
			["--pair", "left.png", "right.png", output],
			ready.effects,
		),
		1,
	);
	assert.deepEqual(ready.writes, []);
	assert.deepEqual(ready.problems, [
		"capture: --pair takes left.png right.png out.png",
		"capture: both PNGs must decode",
	]);
});

const sampleName = "sample";
for (const [options, report, writes] of [
	[{ metrics: null }, "missing viewport or anchor in sample", 0],
	[
		{
			environment: {
				[`STEP_${sampleName}`]: Buffer.from("false").toString("base64"),
			},
			stepProblem: "missing state",
		},
		'state step failed for sample: {"text":"missing state"}',
		0,
	],
	[{ pageErrors: ["script error"] }, "sample: script error", 1],
]) {
	it(`reports ${report} without a success count`, async () => {
		const ready = prepareCapture(options);
		assert.equal(
			await runCaptureFrames(
				["--out", output, "--widths=360", "--max=1", "sample=page"],
				ready.effects,
			),
			1,
		);
		assert.deepEqual(ready.problems, [`capture: ${report}`]);
		assert.deepEqual(ready.lines, []);
		assert.equal(ready.writes.length, writes);
	});
}

it("refuses repeated viewport and ambiguous supplied state before opening the browser", async () => {
	const key = "STEP_left_side";
	const ready = prepareCapture({
		environment: { [key]: Buffer.from("true").toString("base64") },
	});
	const args = ["--out", output, "left-side=page", "left_side=page"];
	assert.equal(
		await runCaptureFrames(["--widths=360,360", ...args], ready.effects),
		1,
	);
	assert.equal(await runCaptureFrames(args, ready.effects), 1);
	assert.deepEqual(ready.opened, []);
	assert.deepEqual(ready.writes, []);
	assert.deepEqual(ready.problems, [
		"capture: repeated viewport",
		`capture: ${key} is ambiguous for left-side and left_side`,
	]);
});

it("pairs matching heights with escaped labels and writes one frame after both PNGs decode", async () => {
	const ready = prepareCapture({
		images: { "A&left.png": png(360, 740), "right.png": png(768, 1024) },
	});
	const target = `${output}/pair.png`;
	assert.equal(
		await runCaptureFrames(
			["--pair", "A&left.png", "right.png", target],
			ready.effects,
		),
		0,
	);
	assert.deepEqual(ready.requests, [
		{ address: "about:blank", view: { width: 1137, height: 928, wait: 0 } },
	]);
	assert.equal(ready.commands[1].name, "Page.setDocumentContent");
	assert.match(ready.commands[1].value.html, AMP_LEFT_PNG_PATTERN);
	assert.match(ready.commands[1].value.html, HEIGHT_900_PATTERN);
	assert.deepEqual(ready.writes, [[target, frame]]);
	assert.deepEqual(ready.lines, ["capture: 2 source frames, 1 pair written"]);
});

it("refuses a missing PNG signature before opening the browser or writing a pair", async () => {
	const ready = prepareCapture({
		images: { "left.png": Buffer.from("not PNG") },
	});
	assert.equal(
		await runCaptureFrames(
			["--pair", "left.png", "right.png", output],
			ready.effects,
		),
		1,
	);
	assert.deepEqual(ready.opened, []);
	assert.deepEqual(ready.writes, []);
	assert.deepEqual(ready.problems, ["capture: expected a PNG: left.png"]);
});
