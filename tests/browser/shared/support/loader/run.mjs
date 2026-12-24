// The loader of parts in a browser: a planted page with three parts (the built shared loader,
// as it is, or the file `--loader` names) opened from a file and from a local host this test starts on a free port above the
// browser's. Each of the three cases is run from each origin:
//   1. a part asked for twice, together and after, is loaded once: one script tag, one request, one list, and its content
//      comes back whole to both askers.
//   2. a part whose file is missing shows "failed" and "try again"; once the file is there, pressing "try again" loads it
//      (the one more request), and the part shows "ready".
//   3. a part whose content has another checksum than the list's shows "failed", names the checksum and hands out no
//      content. Restoring the advertised bytes and pressing "try again" loads it in one more request.
// It sees what the loader and a script tag do in a browser; not the budget of a part's weight (the build holds that), nor how a
// site draws the three states. The parts and their list are written by the build's own writer (scripts/build/distribution/write-parts.mjs).
//
// Usage: [--port=9800] [--loader=<file>]
// Exit 0 and "loader: N cases, N passed, 0 failed" when every case holds; 1 when one fails, each named; 3 when the browser failed.
import { REPOSITORY_SCRATCH } from "../../../../../scripts/shared/config/repository-scratch.mjs";
import { PART_DELIVERY } from "../../../../../scripts/shared/config/part-delivery.mjs";
import assert from "node:assert/strict";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { DELIVERY_SUPPORT } from "../../../../../scripts/shared/config/delivery-support.mjs";
import { createServer } from "node:http";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { writeParts } from "../../../../../scripts/shared/delivery/write-parts.mjs";
import { findScriptAddress } from "../../../../../scripts/shared/delivery/script-addresses.mjs";
import { resolveScratchParent } from "../../../../../scripts/shared/repository/repository-scratch.mjs";
import { browser, sleep, viewsOf } from "../browser-session.mjs";
import {
	ROOT,
	RUN_FAILED,
	flag,
} from "../../../../../scripts/shared/testing/roots.mjs";

const CHECKSUM_PATTERN = /checksum/;

const DEFAULT_PORT = 9800;
const LAST_PORT = 9849; // the last port of this test's range
const VIEW = "1440";
const PAGE_WAIT = 150; // ms a planted page is given after it loads
const POLL_GAP = 50; // ms between two looks at a page that is not yet as expected
const POLL_LIMIT = 5000; // ms a page is given to come to the state a case waits for
const FAILURE_SHOWN = 220; // characters of a failed case's message that are printed
const LOCAL_HOST = "127.0.0.1";
const NOT_FOUND = 404;
const OK = 200;
const PART_BUDGET = 512000;
const PARTS_OUT = "parts";
const CONTENT_TYPES = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json",
};
const CONTENT = {
	alpha: { questions: ["one", "two"] },
	ghost: { questions: ["three"] },
	tampered: { questions: ["four"] },
};
const TAMPERED_CONTENT = { questions: ["changed after the list was made"] };
// the cases, each by its sentence and the function that holds it (the functions are below)
const askedTwice = async ({ page, origin, planted }) => {
	const [first, second] = await Promise.all([
		askFor(page, "alpha"),
		askFor(page, "alpha"),
	]);
	const third = await askFor(page, "alpha");
	assert.deepEqual(first, {
		state: "ready",
		name: "alpha",
		content: CONTENT.alpha,
	});
	assert.deepEqual(second, first);
	assert.deepEqual(third, first);
	assert.equal(
		await requestsOf(page, planted.files.alpha),
		1,
		"script tags put in for alpha",
	);
	assert.equal(
		await requestsOf(page, basename(planted.scriptIndex)),
		1,
		"script tags put in for the list",
	);
	assert.equal(await stateOf(page, "alpha"), "ready");
	if (origin.hitsOf) {
		assert.equal(
			origin.hitsOf(planted.files.alpha),
			1,
			"requests of the host for alpha",
		);
		assert.equal(
			origin.hitsOf(basename(planted.scriptIndex)),
			1,
			"requests of the host for the list",
		);
	}
};
const missingThenThere = async ({ page, origin, planted }) => {
	const failure = await askFor(page, "ghost");
	assert.equal(failure.state, "failed");
	assert.equal(await stateOf(page, "ghost"), "failed");
	assert.equal(
		await page.js('shownRetry("ghost")'),
		true,
		"the button try again is shown",
	);
	await retryPart({
		page,
		origin,
		name: "ghost",
		file: planted.ghostFile,
		text: planted.ghostText,
		content: CONTENT.ghost,
		restore: () => unlinkSync(planted.ghostFile),
	});
};
export const tamperedPart = async ({ page, origin, planted }) => {
	const failure = await askFor(page, "tampered");
	assert.equal(failure.state, "failed");
	assert.equal(failure.content, undefined, "no content of a part that failed");
	assert.match(failure.reason, CHECKSUM_PATTERN);
	assert.equal(await stateOf(page, "tampered"), "failed");
	assert.match(await page.js('shownReason("tampered")'), CHECKSUM_PATTERN);
	assert.equal(
		await page.js('shownRetry("tampered")'),
		true,
		"the button try again is shown",
	);
	await retryPart({
		page,
		origin,
		name: "tampered",
		file: planted.tamperedFile,
		text: planted.tamperedText,
		content: CONTENT.tampered,
		restore: () => writeFileSync(planted.tamperedFile, planted.wrongText),
	});
};
export const CASES = [
	[
		"a part asked for twice is loaded once, and both askers hold its content",
		askedTwice,
	],
	[
		"a part whose file is missing shows failed and try again, and try again loads it once the file is there",
		missingThenThere,
	],
	[
		"a part fails on a different checksum and loads after its advertised bytes are restored",
		tamperedPart,
	],
];
const registerText = (name, content) =>
	`window.CTales.parts.register(${JSON.stringify(name)}, ${JSON.stringify(content)});\n`;

// the planted site: the parts and their list written by the build's writer, the loader and the page's script in one page; the
// ghost part is listed and has no file, the tampered one has a file that is not the content its list was made from
const plant = (root, loaderFile) => {
	const dist = join(root, "dist");
	mkdirSync(join(root, "src"));
	mkdirSync(dist);
	for (const [name, content] of Object.entries(CONTENT))
		writeFileSync(join(root, "src", `${name}.js`), registerText(name, content));
	const parts = {
		out: PARTS_OUT,
		files: Object.keys(CONTENT).map((name) => ({
			name,
			source: `src/${name}.js`,
		})),
	};
	const { list, problems, scriptIndex } = writeParts({
		delivery: PART_DELIVERY,
		root,
		dist,
		parts,
		pages: [],
		budgets: { default: PART_BUDGET, sites: {} },
	});
	if (problems.length)
		throw new Error(`the planted parts: ${problems.join("; ")}`);
	const files = Object.fromEntries(list.map(({ name, file }) => [name, file]));
	const ghostFile = join(dist, PARTS_OUT, files.ghost);
	const ghostText = readFileSync(ghostFile, "utf8");
	unlinkSync(ghostFile);
	const tamperedFile = join(dist, PARTS_OUT, files.tampered);
	const tamperedText = readFileSync(tamperedFile, "utf8");
	const wrongText = registerText("tampered", TAMPERED_CONTENT);
	writeFileSync(tamperedFile, wrongText);
	const items = Object.keys(CONTENT).map(
		(name) =>
			`<li data-part="${name}"><span class="name">${name}</span> <span class="state">idle</span> <span class="reason"></span> <button type="button" hidden>try again</button></li>`,
	);
	const html = `<!doctype html>
<html lang="en" data-part-list="${scriptIndex}"><head><meta charset="utf-8"><title>Planted: the loader of parts</title></head>
<body><ul>
${items.join("\n")}
</ul>
<script>(function () {
${readFileSync(loaderFile, "utf8")}
})();</script>
<script>${readFileSync(new URL("../../../../fixtures/shared/planted-page.js", import.meta.url), "utf8")}</script>
</body></html>
`;
	writeFileSync(join(dist, "index.html"), html);
	return {
		dist,
		files,
		scriptIndex,
		ghostFile,
		ghostText,
		tamperedFile,
		tamperedText,
		wrongText,
	};
};

// a local host for the planted site that counts each request by its path and never lets the browser keep an answer
const serve = (dist, port) => {
	const hits = new Map();
	const server = createServer((request, response) => {
		const path = decodeURIComponent(
			new URL(request.url, `http://${LOCAL_HOST}`).pathname,
		);
		hits.set(path, (hits.get(path) ?? 0) + 1);
		const file = join(dist, path);
		const headers = { "cache-control": "no-store" };
		if (
			!(file.startsWith(dist) && existsSync(file) && statSync(file).isFile())
		) {
			response.writeHead(NOT_FOUND, headers);
			response.end();
			return;
		}
		response.writeHead(OK, {
			...headers,
			"content-type":
				CONTENT_TYPES[extname(file)] ?? "application/octet-stream",
		});
		response.end(readFileSync(file));
	});
	return new Promise((resolveServer, rejectServer) => {
		const tryPort = (candidate) => {
			if (candidate > LAST_PORT) {
				rejectServer(
					new Error(
						`no free port from ${port + 1} to ${LAST_PORT} for the local host`,
					),
				);
				return;
			}
			const onListening = () => {
				server.off("error", onError);
				resolveServer({ server, hits, port: candidate });
			};
			const onError = (error) => {
				server.off("listening", onListening);
				if (error.code === "EADDRINUSE") tryPort(candidate + 1);
				else
					rejectServer(
						new Error(
							`could not listen on ${LOCAL_HOST}:${candidate}: ${error.message}`,
							{ cause: error },
						),
					);
			};
			server.once("error", onError);
			server.listen(candidate, LOCAL_HOST, onListening);
		};
		tryPort(port + 1);
	});
};

const waitFor = async (look) => {
	for (let waited = 0; waited < POLL_LIMIT; waited += POLL_GAP) {
		if (await look()) return true;
		await sleep(POLL_GAP);
	}
	return false;
};

const open = async ({ page, origin, local }) => {
	local.hits.clear();
	const [[, width, height]] = viewsOf(VIEW);
	await page.load(origin.url, { width, height, wait: PAGE_WAIT });
	assert.equal(
		await page.js("location.href"),
		origin.url,
		"the loader page stayed at its requested origin",
	);
	assert.equal(
		await page.js("typeof window.CTales.parts"),
		"object",
		"the loader is on the page",
	);
};
const stateOf = (page, name) => page.js(`shownState(${JSON.stringify(name)})`);
const requestsOf = (page, file) =>
	page.js(`requestsOf(${JSON.stringify(file)})`);
const askFor = async (page, name) =>
	JSON.parse(
		await page.js(
			`askFor(${JSON.stringify(name)}).then((result) => JSON.stringify(result))`,
		),
	);

const retryPart = async ({
	page,
	origin,
	name,
	file,
	text,
	content,
	restore,
}) => {
	const script = basename(file);
	const retry = `shownRetry(${JSON.stringify(name)})`;
	assert.equal(
		await requestsOf(page, script),
		1,
		`one script tag before retry for ${script}`,
	);
	if (origin.hitsOf)
		assert.equal(
			origin.hitsOf(script),
			1,
			`one host request before retry for ${script}`,
		);
	writeFileSync(file, text);
	try {
		const selector = `[data-part="${name}"] button`;
		assert.equal(
			await page.press(`document.querySelector(${JSON.stringify(selector)})`),
			true,
			"the button try again is pressed",
		);
		assert.equal(
			await waitFor(async () => (await stateOf(page, name)) === "ready"),
			true,
			"the part shows ready with the advertised bytes",
		);
		assert.equal(
			await page.js(retry),
			false,
			"the button is gone once the part is ready",
		);
		assert.equal(
			await requestsOf(page, script),
			2,
			`two script tags after retry for ${script}`,
		);
		if (origin.hitsOf)
			assert.equal(
				origin.hitsOf(script),
				2,
				`two host requests after retry for ${script}`,
			);
		assert.deepEqual(await askFor(page, name), {
			state: "ready",
			name,
			content,
		});
	} finally {
		restore();
	}
};

export const runLoader = async (args, selectedCase, selectedOrigin) => {
	const port = Number(flag(args, "port", DEFAULT_PORT));
	const loaderFile = resolve(
		flag(args, "loader", undefined) ??
			findScriptAddress(join(ROOT, "dist", DELIVERY_SUPPORT.loader.at)),
	);
	let root, local, page;
	let passed = 0;
	let failed = 0;
	try {
		root = mkdtempSync(
			join(resolveScratchParent(ROOT, REPOSITORY_SCRATCH), "loader-test-"),
		);
		const planted = plant(root, loaderFile);
		local = await serve(planted.dist, port);
		const origins = [
			{
				name: "from a file",
				url: pathToFileURL(join(planted.dist, "index.html")).href,
				hitsOf: null,
			},
			{
				name: "from a local host",
				url: `http://${LOCAL_HOST}:${local.port}/index.html`,
				hitsOf: (file) => local.hits.get(`/${PARTS_OUT}/${file}`) ?? 0,
			},
		];
		page = await browser(port);
		for (const origin of origins.filter(
			({ name }) => !selectedOrigin || selectedOrigin === name,
		)) {
			for (const [title, run] of CASES.filter(
				([caseTitle]) => !selectedCase || selectedCase === caseTitle,
			)) {
				try {
					await open({ page, origin, local });
					await run({ page, origin, planted });
					passed++;
					process.stdout.write(`PASS  ${origin.name}: ${title}\n`);
				} catch (error) {
					if (!(error instanceof assert.AssertionError)) throw error;
					failed++;
					process.stdout.write(
						`FAIL  ${origin.name}: ${title}: ${error.message.replace(/\s+/g, " ").slice(0, FAILURE_SHOWN)}\n`,
					);
				}
			}
		}
		process.stdout.write(
			`loader: ${origins.length * CASES.length} cases (${CASES.length} from each of ${origins.length} origins), ${passed} passed, ${failed} failed\n`,
		);
		return failed ? 1 : 0;
	} catch (error) {
		process.stderr.write(`loader: ${error.message}\n`);
		process.stdout.write(
			`loader: stopped after ${passed + failed} cases: the browser or a file failed (above)\n`,
		);
		return RUN_FAILED;
	} finally {
		try {
			await page?.close();
		} finally {
			local?.server.close();
			if (root) rmSync(root, { recursive: true, force: true });
		}
	}
};

if (import.meta.main) {
	process.exitCode = await runLoader(process.argv.slice(2));
}
