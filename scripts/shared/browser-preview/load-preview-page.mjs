// Keep browser loading and capture arguments consistent across the review tools.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { browser } from "../../../tests/browser/shared/support/browser-session.mjs";
import { resolveReportPath, writeReport } from "../repository/report-run.mjs";

const DECIMAL_DIGITS = /^\d+$/;

// biome-ignore lint/suspicious/noControlCharactersInRegex: A storage key rejects the ASCII control range.
const STORAGE_ASSIGNMENT = /^([^=/\\\x00-\x1f]+)=(.+)$/s;

const PREVIEW_URL_PREFIX = /^(?:https?|file):/i;

const PATH_AND_ADDRESS_SUFFIX = /^([^?#]*)([?#].*)?$/s;

const PAGE_PROTOCOL_PREFIX = /^(?:file|https?):/;

export const requirePositiveInteger = (value, label) => {
	if (
		!(DECIMAL_DIGITS.test(value) && Number.isSafeInteger(Number(value))) ||
		Number(value) < 1
	)
		throw new Error(`invalid ${label}: ${value}`);

	return Number(value);
};

export const parsePageJobs = (args) => {
	const jobNames = new Set();

	if (!args.length) throw new Error("expected name=path or name=address");

	return args.map((arg) => {
		const match = STORAGE_ASSIGNMENT.exec(arg);

		if (
			!match ||
			match[1] === "." ||
			match[1] === ".." ||
			jobNames.has(match[1])
		)
			throw new Error(`invalid or repeated page name in ${arg}`);
		jobNames.add(match[1]);

		return { name: match[1], address: match[2] };
	});
};

export const resolveFrameOutputPath = (path, settings) => {
	if (!path) throw new Error("expected an output path");

	return resolveReportPath(path, settings);
};

export const writeOutput = (path, data, settings) => {
	writeReport(path, data, settings);
};

export const loadPage = async (
	page,
	address,
	{ viewport: { width, height }, timing: { loadWait } },
) => {
	let url;

	if (PREVIEW_URL_PREFIX.test(address)) url = new URL(address);
	else {
		const [, file, suffix] = PATH_AND_ADDRESS_SUFFIX.exec(address);
		url = new URL(pathToFileURL(resolve(file)).href + (suffix ?? ""));
	}

	const origin = url.protocol === "file:" ? "file://" : url.origin;
	const reachedOrigin = await page.load(url.href, {
		width,
		height,
		wait: loadWait,
		origin,
	});
	const loaded =
		await page.js(`document.readyState === 'complete' || new Promise(done => {
    window.addEventListener('load', () => done(true), {once:true});
  })`);
	const { frameTree } = await page.send("Page.getFrameTree");

	if (
		reachedOrigin === false ||
		!frameTree ||
		frameTree.frame.unreachableUrl ||
		!PAGE_PROTOCOL_PREFIX.test(frameTree.frame.url) ||
		(origin === "file://"
			? !frameTree.frame.url.startsWith("file:")
			: new URL(frameTree.frame.url).origin !== origin)
	) {
		throw new Error(`could not load ${address}`);
	}
	if (!loaded) throw new Error(`page load incomplete: ${address}`);
};

export const loadPreviewPage = (
	portOption,
	settings,
	openBrowser = browser,
) => {
	const port = requirePositiveInteger(portOption ?? settings.port, "port");

	if (port > settings.lastPort) throw new Error(`port out of range: ${port}`);

	return openBrowser(port, { steady: true });
};

export const runWithPage = async (portOption, work, settings) => {
	const page = await loadPreviewPage(
		portOption,
		settings,
		settings.openBrowser,
	);

	try {
		await work(page);
	} finally {
		await page.close();
	}
};
