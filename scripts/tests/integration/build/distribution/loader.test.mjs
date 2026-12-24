// The shared loader of parts, run as a page runs it: its built script in a function with
// a page's window and document, the document a double that answers a script tag as a host would. Claims, from the
// mechanism's rule:
//   1. a part is a script that registers its content under a name; the loader puts its tag in and answers with its content.
//   2. a part asked for twice, together or after, is requested once.
//   3. a part whose checksum is not the list's is failed, and its content is not handed out.
//   4. a part missing, not in the list, registering nothing, or whose list is missing is failed, with the reason.
//   5. a part has three states, idle before it is asked: loading, ready, failed; a failed one is loaded again by retry.
//   6. the checksum is the SHA-256 of the content's JSON, the one the build's list writes.
import { PART_DELIVERY } from "../../../../shared/config/part-delivery.mjs";
import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../shared/config/delivery-support.mjs";
import { ROOT } from "../../../../shared/testing/roots.mjs";
import { buildPartsLoaderScript } from "../../../../build/distribution/build-parts-loader.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { setImmediate } from "node:timers/promises";
import { listParts } from "../../../../shared/delivery/write-parts.mjs";

const CHECKSUM_MISMATCH_PATTERN =
	/compute: its checksum [0-9a-f]{64} is not the list's [0-9a-f]{64}/;

const REGISTERED_NOTHING_UNDER_THAT_NAME_PATTERN =
	/registered nothing under that name/;

const DECLARED_NO_LIST_PATTERN = /declared no list/;

const STARTED_AT_PARTS_PATTERN = /started at parts\//;

const BASE_IS_THE_PARTS_FOLDER_PATTERN = /base is the parts folder/;

const INDEX_IS_REQUIRED_PATTERN = /a parts index address is required/;

const NAME_AND_CONTENT_ARE_NEEDED_PATTERN = /a name and a content are needed/;

const LOADER_SOURCE = buildPartsLoaderScript(
	ROOT,
	DELIVERY_SUPPORT.loader,
	BUNDLE_SETTINGS,
);

const BASE = "parts/";

const LIST_URL = "parts/parts.js";

const NOT_A_BASE = 7;

const PART_BUDGET_BYTES = 512_000;

const sha256 = (text) =>
	createHash("sha256").update(text, "utf8").digest("hex");

const entryOf = (name, content) => ({
	name,
	file: `${name}.js`,
	bytes: 1,
	checksum: sha256(JSON.stringify(content)),
});

// A page whose loader is started from the declared index; files map script URLs to their effects.
const makePage = (files) => {
	const window = {};
	const requests = [];
	const document = {
		createElement: () => ({ remove: () => undefined }),
		head: {
			appendChild(tag) {
				requests.push(tag.src);
				queueMicrotask(() => {
					const run = files[tag.src];

					if (!run) {
						tag.onerror();

						return;
					}
					run(window);
					tag.onload();
				});
			},
		},
	};

	new Function("window", "document", LOADER_SOURCE)(window, document);

	return {
		window,
		requests,
		loader: window.CTales.parts.start({ index: LIST_URL }),
	};
};

const registers = (name, content) => (window) =>
	window.CTales.parts.register(name, content);

const declares = (items) => (window) => window.CTales.parts.declare(items);

// a list of parts, each part's script registering the content the list was made from
const filesOf = (contents) => {
	return {
		[LIST_URL]: declares(
			Object.entries(contents).map(([name, content]) => entryOf(name, content)),
		),
		...Object.fromEntries(
			Object.entries(contents).map(([name, content]) => [
				`${BASE}${name}.js`,
				registers(name, content),
			]),
		),
	};
};

const registerLoadCases = () => {
	it("a part is loaded by its script tag and answered with the content it registered", async () => {
		const { loader, requests } = makePage(
			filesOf({ compute: { questions: ["q1"] } }),
		);
		const result = await loader.load("compute");

		assert.deepEqual(result, {
			state: "ready",
			name: "compute",
			content: { questions: ["q1"] },
		});
		assert.deepEqual(requests, [LIST_URL, "parts/compute.js"]);
	});

	it("a part asked for twice together is requested once, and both answers hold its content", async () => {
		const { loader, requests } = makePage(filesOf({ compute: [1] }));
		const [first, second] = await Promise.all([
			loader.load("compute"),
			loader.load("compute"),
		]);

		assert.deepEqual(first.content, [1]);
		assert.deepEqual(second.content, [1]);
		assert.equal(
			requests.filter((url) => url === "parts/compute.js").length,
			1,
		);
	});

	it("a part asked for again after it is ready is not requested again", async () => {
		const { loader, requests } = makePage(filesOf({ compute: [1] }));

		await loader.load("compute");

		const again = await loader.load("compute");

		assert.deepEqual(again.content, [1]);
		assert.equal(requests.length, 2);
	});

	it("two parts share one list, requested once", async () => {
		const { loader, requests } = makePage(
			filesOf({ compute: [1], storage: [2] }),
		);
		const [first, second] = await Promise.all([
			loader.load("compute"),
			loader.load("storage"),
		]);

		assert.equal(first.state, "ready");
		assert.equal(second.state, "ready");
		assert.equal(requests.filter((url) => url === LIST_URL).length, 1);
	});

	it("publishes a slow first response before a later response with a ready digest", async (test) => {
		const computeDigest = Promise.withResolvers();
		const storageDigest = Buffer.from(sha256("[2]"), "hex");
		const { loader } = makePage(filesOf({ compute: [1], storage: [2] }));
		const published = [];

		test.mock.method(crypto.subtle, "digest", (_algorithm, bytes) =>
			Buffer.from(bytes).toString() === "[1]"
				? computeDigest.promise
				: Promise.resolve(storageDigest),
		);
		loader.subscribe(({ name, state }) => {
			if (state === "ready") published.push(name);
		});

		const pending = [loader.load("compute"), loader.load("storage")];

		await setImmediate();

		const publishedWhileFirstWasPending = [...published];

		computeDigest.resolve(Buffer.from(sha256("[1]"), "hex"));
		await Promise.all(pending);

		assert.deepEqual(publishedWhileFirstWasPending, []);
		assert.deepEqual(published, ["compute", "storage"]);
	});
};

const registerFailedReadCases = () => {
	it("a part whose checksum is not the list's is failed, naming both, and gives no content", async () => {
		const files = filesOf({ compute: [1] });

		files["parts/compute.js"] = registers("compute", [1, 2]);

		const { loader } = makePage(files);
		const result = await loader.load("compute");

		assert.equal(result.state, "failed");
		assert.match(result.reason, CHECKSUM_MISMATCH_PATTERN);
		assert.equal("content" in result, false);
		assert.deepEqual(loader.stateOf("compute"), {
			state: "failed",
			reason: result.reason,
		});
	});

	it("a part whose file is missing is failed, and the part beside it is still ready", async () => {
		const files = filesOf({ compute: [1], storage: [2] });

		Reflect.deleteProperty(files, "parts/compute.js");

		const { loader } = makePage(files);
		const [missing, beside] = await Promise.all([
			loader.load("compute"),
			loader.load("storage"),
		]);

		assert.equal(missing.state, "failed");
		assert.equal(missing.reason, "compute: parts/compute.js did not load");
		assert.equal(beside.state, "ready");
	});

	it("a part the list does not hold is failed without its script being asked for", async () => {
		const { loader, requests } = makePage(filesOf({ compute: [1] }));
		const result = await loader.load("network");

		assert.deepEqual(result, {
			state: "failed",
			name: "network",
			reason: "network: not in the list of parts",
		});
		assert.deepEqual(requests, [LIST_URL]);
	});

	it("a part whose script registers nothing is failed", async () => {
		const files = filesOf({ compute: [1] });

		files["parts/compute.js"] = () => undefined;

		const { loader } = makePage(files);
		const result = await loader.load("compute");

		assert.equal(result.state, "failed");
		assert.equal(
			result.reason,
			"compute: its script registered nothing under that name",
		);
	});

	it("a part whose script registers another name is failed", async () => {
		const files = filesOf({ compute: [1] });

		files["parts/compute.js"] = registers("storage", [1]);

		const { loader } = makePage(files);
		const result = await loader.load("compute");

		assert.equal(result.state, "failed");
		assert.match(result.reason, REGISTERED_NOTHING_UNDER_THAT_NAME_PATTERN);
	});

	it("a list that is missing fails the part, naming the list", async () => {
		const files = filesOf({ compute: [1] });

		delete files[LIST_URL];

		const { loader } = makePage(files);
		const result = await loader.load("compute");

		assert.equal(result.state, "failed");
		assert.equal(result.reason, "compute: parts/parts.js did not load");
	});

	it("a list script that declares no list fails the part", async () => {
		const files = filesOf({ compute: [1] });

		files[LIST_URL] = () => undefined;

		const { loader } = makePage(files);
		const result = await loader.load("compute");

		assert.equal(result.state, "failed");
		assert.match(result.reason, DECLARED_NO_LIST_PATTERN);
	});
};

const registerStateAndRetryCases = () => {
	it("a part is idle before it is asked for, loading at once, ready at the end", async () => {
		const { loader } = makePage(filesOf({ compute: [1] }));

		assert.deepEqual(loader.stateOf("compute"), {
			state: "idle",
			reason: null,
		});

		const loading = loader.load("compute");

		assert.deepEqual(loader.stateOf("compute"), {
			state: "loading",
			reason: null,
		});
		await loading;
		assert.deepEqual(loader.stateOf("compute"), {
			state: "ready",
			reason: null,
		});
	});

	it("a subscriber hears each state of a part in its order, and none after it leaves", async () => {
		const { loader } = makePage(filesOf({ compute: [1], storage: [2] }));
		const heard = [];
		const leave = loader.subscribe((change) =>
			heard.push(`${change.name}:${change.state}`),
		);

		await loader.load("compute");
		leave();
		await loader.load("storage");
		assert.deepEqual(heard, ["compute:loading", "compute:ready"]);
	});

	it("a failed part is heard as failed, with its reason", async () => {
		const files = filesOf({ compute: [1] });

		Reflect.deleteProperty(files, "parts/compute.js");

		const { loader } = makePage(files);
		const heard = [];

		loader.subscribe((change) => heard.push(change));
		await loader.load("compute");
		assert.deepEqual(
			heard.map((change) => change.state),
			["loading", "failed"],
		);
		assert.equal(heard[1].reason, "compute: parts/compute.js did not load");
	});

	it("a failed part asked for again by load answers the same failure without a request", async () => {
		const files = filesOf({ compute: [1] });

		Reflect.deleteProperty(files, "parts/compute.js");

		const { loader, requests } = makePage(files);

		await loader.load("compute");

		const requestsBefore = requests.length;
		const again = await loader.load("compute");

		assert.equal(again.state, "failed");
		assert.equal(requests.length, requestsBefore);
	});

	it("concurrent waiters share one named failure and concurrent retries publish once", async () => {
		const files = filesOf({ compute: [1] });
		const url = "parts/compute.js";
		const present = files[url];

		delete files[url];

		const { loader, requests } = makePage(files);
		const seen = [];

		loader.subscribe((change) => seen.push(change));

		const [failed, alsoFailed] = await Promise.all([
			loader.load("compute"),
			loader.load("compute"),
		]);

		assert.deepEqual(failed, {
			state: "failed",
			name: "compute",
			reason: "compute: parts/compute.js did not load",
		});
		assert.strictEqual(alsoFailed, failed);
		assert.deepEqual(requests, [LIST_URL, url]);
		assert.deepEqual(seen, [
			{ name: "compute", state: "loading", reason: null },
			{ name: "compute", state: "failed", reason: failed.reason },
		]);

		files[url] = present;

		const [retried, alsoRetried] = await Promise.all([
			loader.retry("compute"),
			loader.retry("compute"),
		]);

		assert.deepEqual(retried, {
			state: "ready",
			name: "compute",
			content: [1],
		});
		assert.strictEqual(alsoRetried, retried);
		assert.deepEqual(requests, [LIST_URL, url, url]);
		assert.deepEqual(seen.slice(2), [
			{ name: "compute", state: "loading", reason: null },
			{ name: "compute", state: "ready", reason: null },
		]);
	});

	it("retry of a part that is ready makes no request", async () => {
		const { loader, requests } = makePage(filesOf({ compute: [1] }));

		await loader.load("compute");

		const retried = await loader.retry("compute");

		assert.equal(retried.state, "ready");
		assert.equal(requests.length, 2);
	});

	it("retry asks for the list again where the list failed", async () => {
		const files = filesOf({ compute: [1] });
		const present = files[LIST_URL];

		delete files[LIST_URL];

		const { loader, requests } = makePage(files);

		assert.equal((await loader.load("compute")).state, "failed");
		files[LIST_URL] = present;
		assert.equal((await loader.retry("compute")).state, "ready");
		assert.equal(requests.filter((url) => url === LIST_URL).length, 2);
	});
};

const registerConfigurationCases = () => {
	it("the loader is one: started again on the same base it is the same, on another it is refused", () => {
		const { window, loader } = makePage({});

		assert.equal(
			window.CTales.parts.start({ base: BASE, index: LIST_URL }),
			loader,
		);
		assert.throws(
			() => window.CTales.parts.start({ index: "other/parts.js" }),
			STARTED_AT_PARTS_PATTERN,
		);
	});

	it("requires the registered index instead of inventing one from a base", () => {
		const { window } = makePage({});
		assert.throws(
			() => window.CTales.parts.start({ base: BASE }),
			INDEX_IS_REQUIRED_PATTERN,
		);
	});

	it("a base that is no folder ending in a slash is refused", () => {
		const { window } = makePage({});

		for (const base of [NOT_A_BASE, "parts"]) {
			assert.throws(
				() => window.CTales.parts.start({ base, index: LIST_URL }),
				BASE_IS_THE_PARTS_FOLDER_PATTERN,
			);
		}
	});

	it("a script that registers without a content is refused", () => {
		const { window } = makePage({});

		assert.throws(
			() => window.CTales.parts.register("compute"),
			NAME_AND_CONTENT_ARE_NEEDED_PATTERN,
		);
	});

	it("a part listed by the build is accepted by the loader with the checksum the build wrote", async () => {
		const source =
			"window.CTales.parts.register('compute', { questions: [{ id: 'q1', text: 'Ж' }] });";
		const { list, problems } = listParts({
			delivery: PART_DELIVERY,
			budgets: { default: PART_BUDGET_BYTES, sites: {} },
			parts: {
				out: "parts",
				files: [{ name: "compute", source: "compute.js" }],
			},
			read: () => source,
		});

		assert.deepEqual(problems, []);

		const files = {
			[LIST_URL]: declares(list),
			[BASE + list[0].file]: (window) => new Function("window", source)(window),
		};
		const { loader } = makePage(files);
		const result = await loader.load("compute");

		assert.equal(result.state, "ready");
		assert.deepEqual(result.content, { questions: [{ id: "q1", text: "Ж" }] });
	});
};

describe("the loader of parts", () => {
	registerLoadCases();
	registerFailedReadCases();
	registerStateAndRetryCases();
	registerConfigurationCases();
});
