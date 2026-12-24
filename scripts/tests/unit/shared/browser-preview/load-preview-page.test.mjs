import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { it } from "node:test";
import {
	loadPage,
	loadPreviewPage,
	parsePageJobs,
	resolveFrameOutputPath,
	runWithPage,
	writeOutput,
} from "../../../../shared/browser-preview/load-preview-page.mjs";
import { LOOK_PREVIEW } from "../../../../shared/browser-preview/settings.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const LOAD_FAILED_PATTERN = /load failed/;

const INVALID_PORT_OUT_OF_RANGE_PATTERN = /invalid port|port out of range/;

const REPEATED_PATTERN = /repeated/;

const INVALID_PATTERN = /invalid/;

const OUTPUT_MUST_BE_IN_REPORTS_FRAMES_PATTERN =
	/output must be in reports\/frames/;

const EXACT_FILE_PAGE_HTML_VIEW_CARDS_TITLE_PATTERN =
	/^file:.*\/page\.html\?view=cards#title$/;

const COULD_NOT_LOAD_PATTERN = /could not load/;

const site = "/example-site";

const physicalSite = "/physical-site";

const reportFolder = join(site, "reports/frames");

const physicalFolder = join(physicalSite, "reports/frames");

const outside = "/outside-reports";

const preparePaths = () => {
	const paths = new Map([
		[site, physicalSite],
		[reportFolder, physicalFolder],
		[join(reportFolder, "alias"), physicalFolder],
		[join(reportFolder, "outgoing"), outside],
		[join(outside, "incoming"), physicalFolder],
	]);
	return {
		...LOOK_PREVIEW,
		site,
		hasEntry: (path) => paths.has(path),
		realPath: (path) => paths.get(path),
	};
};

const pageOptions = {
	viewport: { width: 360, height: 740 },
	timing: LOOK_PREVIEW,
};

it("keeps query values and refuses duplicate names and traversal", () => {
	assert.deepEqual(parsePageJobs(["blue sky=page?q=a=b"]), [
		{ name: "blue sky", address: "page?q=a=b" },
	]);
	assert.throws(() => parsePageJobs(["same=a", "same=b"]), REPEATED_PATTERN);
	assert.throws(() => parsePageJobs(["../escape=a"]), INVALID_PATTERN);
	for (const name of ["folder/page", "folder\\page"])
		assert.throws(() => parsePageJobs([`${name}=page`]), {
			message: `invalid or repeated page name in ${name}=page`,
		});
	assert.throws(() => parsePageJobs([]), {
		message: "expected name=path or name=address",
	});
});

it("writes capture bytes inside the requested report folder", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree();
	const report = join(root, LOOK_PREVIEW.folder, "sample.png");
	const bytes = Buffer.from([8, 73, 9, 3]);
	writeOutput(report, bytes, { ...LOOK_PREVIEW, site: root });
	assert.deepEqual(readFileSync(report), bytes);
});

it("refuses absolute and relative output paths outside the site", () => {
	const paths = preparePaths();
	for (const path of [outside, relative(process.cwd(), outside)])
		assert.throws(
			() => resolveFrameOutputPath(path, paths),
			OUTPUT_MUST_BE_IN_REPORTS_FRAMES_PATTERN,
		);
});

it("resolves relative and absolute frame paths inside the frames report kind", () => {
	const paths = preparePaths();
	const direct = join(reportFolder, "frame.png");
	const expected = join(physicalFolder, "frame.png");
	for (const path of [
		direct,
		relative(process.cwd(), direct),
		join(reportFolder, "alias/frame.png"),
	])
		assert.equal(resolveFrameOutputPath(path, paths), expected);
	assert.equal(
		resolveFrameOutputPath(join(reportFolder, "direct.png"), paths),
		join(physicalFolder, "direct.png"),
	);
	assert.throws(
		() => resolveFrameOutputPath(join(site, "reports/frame.png"), paths),
		OUTPUT_MUST_BE_IN_REPORTS_FRAMES_PATTERN,
	);
});

it("opens a relative page path with its query and fragment", async () => {
	const loadedAddresses = [];
	const page = {
		load(url) {
			loadedAddresses.push(url);
		},
		js: () => true,
		send: () => ({ frameTree: { frame: { url: loadedAddresses[0] } } }),
	};
	await loadPage(page, "page.html?view=cards#title", pageOptions);
	assert.match(
		loadedAddresses[0],
		EXACT_FILE_PAGE_HTML_VIEW_CARDS_TITLE_PATTERN,
	);
});

it("refuses links into or out of the frame report kind before a frame can be written", () => {
	const paths = preparePaths();
	const attempted = [];
	for (const path of [
		join(outside, "incoming/frame.png"),
		join(reportFolder, "outgoing/frame.png"),
	])
		assert.throws(
			() => attempted.push(resolveFrameOutputPath(path, paths)),
			OUTPUT_MUST_BE_IN_REPORTS_FRAMES_PATTERN,
		);
	assert.deepEqual(attempted, []);
});

it("clears storage for the requested HTTP origin and refuses a different origin", async () => {
	const requested = "https://review.example.invalid:9443";
	const address = `${requested}/start?q=test#title`;
	const observedAddresses = [];
	let settledAt = `${requested}/arrival`;
	const page = {
		load: (url, settings) => {
			observedAddresses.push({ url, origin: settings.origin });
			return new URL(settledAt).origin === settings.origin;
		},
		js: () => true,
		send: () => ({ frameTree: { frame: { url: settledAt } } }),
	};
	await loadPage(page, address, pageOptions);
	assert.deepEqual(observedAddresses, [{ url: address, origin: requested }]);
	settledAt = "https://different.example.invalid/arrival";
	await assert.rejects(
		loadPage(page, address, pageOptions),
		COULD_NOT_LOAD_PATTERN,
	);
});

for (const [address, frame, loaded, reason] of [
	[
		"https://review.example.invalid/page",
		{ url: "https://review.example.invalid/page" },
		false,
		"page load incomplete: ",
	],
	[
		"https://review.example.invalid/page",
		{
			url: "https://review.example.invalid/page",
			unreachableUrl: "https://review.example.invalid/page",
		},
		true,
		"could not load ",
	],
	[
		"file:///preview/page.html",
		{ url: "https://review.example.invalid/page" },
		true,
		"could not load ",
	],
]) {
	it(`reports ${reason}${address}`, async () => {
		const page = {
			load: () => true,
			js: () => loaded,
			send: () => ({ frameTree: { frame } }),
		};
		await assert.rejects(loadPage(page, address, pageOptions), {
			message: reason + address,
		});
	});
}

it("refuses ports outside the positive integer range before opening a page", () => {
	const open = () =>
		assert.fail("an invalid port must stop before opening a page");
	for (const port of ["0", "1.5", "65536"])
		assert.throws(
			() => loadPreviewPage(port, LOOK_PREVIEW, open),
			INVALID_PORT_OUT_OF_RANGE_PATTERN,
		);
});

it("opens with the requested port and closes the page when work fails", async () => {
	const effects = [];
	const settings = {
		...LOOK_PREVIEW,
		openBrowser: (port, options) => {
			effects.push([port, options]);
			return { close: () => effects.push("closed") };
		},
	};
	await assert.rejects(
		runWithPage(
			"9723",
			() => {
				throw Error("load failed");
			},
			settings,
		),
		LOAD_FAILED_PATTERN,
	);
	assert.deepEqual(effects, [[9723, { steady: true }], "closed"]);
});
