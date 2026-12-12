// Keep browser loading and capture arguments consistent across the review tools.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { browser } from "../../tests/lib/browser.mjs";
import { ROOT } from "../../tests/lib/roots.mjs";
import { resolveReportPath, writeReport } from "../test/report-run.mjs";

const DEFAULT_PORT = 9720;
const LAST_PORT = 65535;
const LOAD_WAIT = 900;

export function positive(value, label) {
	if (
		!/^\d+$/.test(value) ||
		!Number.isSafeInteger(Number(value)) ||
		Number(value) < 1
	)
		throw new Error("invalid " + label + ": " + value);
	return Number(value);
}

export function pageJobs(args) {
	const seen = new Set();
	if (!args.length) throw new Error("expected name=path or name=address");
	return args.map((arg) => {
		const match = /^([^=/\\\x00-\x1f]+)=(.+)$/s.exec(arg);
		if (!match || match[1] === "." || match[1] === ".." || seen.has(match[1]))
			throw new Error("invalid or repeated page name in " + arg);
		seen.add(match[1]);
		return { name: match[1], address: match[2] };
	});
}

export function reviewOutputPath(path) {
	if (!path) throw new Error("expected an output path");
	return resolveReportPath(path, { site: ROOT, kind: "frames" });
}

export function writeOutput(path, data) {
	writeReport(path, data, { site: ROOT, kind: "frames" });
}

export async function loadPage(page, address, { width, height }) {
	let url;
	if (/^(?:https?|file):/i.test(address)) url = new URL(address);
	else {
		const [, file, suffix] = /^([^?#]*)([?#].*)?$/s.exec(address);
		url = new URL(pathToFileURL(resolve(file)).href + (suffix ?? ""));
	}
	await page.load(url.href, { width, height, wait: LOAD_WAIT });
	const loaded =
		await page.js(`document.readyState === 'complete' || new Promise(done => {
    window.addEventListener('load', () => done(true), {once:true});
  })`);
	const { frameTree } = await page.send("Page.getFrameTree");
	if (
		!frameTree ||
		frameTree.frame.unreachableUrl ||
		!/^(?:file|https?):/.test(frameTree.frame.url)
	) {
		throw new Error("could not load " + address);
	}
	if (!loaded) throw new Error("page load incomplete: " + address);
}

export function openPage(portOption) {
	const port = positive(portOption ?? DEFAULT_PORT, "port");
	if (port > LAST_PORT) throw new Error("port out of range: " + port);
	return browser(port, { steady: true });
}

export async function withPage(portOption, work) {
	const page = await openPage(portOption);
	try {
		await work(page);
	} finally {
		await page.close();
	}
}
