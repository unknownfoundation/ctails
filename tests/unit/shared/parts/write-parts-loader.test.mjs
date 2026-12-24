import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { writePartsLoader } from "../../../../src/shared/parts/write-parts-loader.mjs";
import { installBrowserGlobals } from "../install-browser-globals.mjs";

it("shares ongoing and ready requests and retries only a failed part", async (test) => {
	const requests = [];
	const tags = new Map();
	const document = {
		createElement: () => ({ remove() {} }),
		head: {
			appendChild(tag) {
				requests.push(tag.src);
				tags.set(tag.src, tag);
			},
		},
	};
	const window = {};
	installBrowserGlobals(test, { document, window });
	writePartsLoader();
	const partApi = window.CTales.parts;
	const loader = partApi.start({ index: "/example/parts.js" });
	const messages = [];
	const unsubscribe = loader.subscribe((change) => messages.push(change));

	assert.deepEqual(loader.stateOf("sample"), { state: "idle", reason: null });
	assert.equal(partApi.start({ base: "/example/" }), loader);
	assert.throws(
		() => partApi.start({ base: "/other/" }),
		/started at \/example\//,
	);
	assert.throws(
		() => partApi.start({ index: "/example/other.js" }),
		/started with \/example\/parts\.js/,
	);
	assert.throws(
		() => partApi.start({ base: "bad" }),
		/base is the parts folder/,
	);

	const pending = loader.load("sample");
	assert.equal(loader.load("sample"), pending);
	assert.equal(loader.retry("sample"), pending);
	assert.deepEqual(requests, ["/example/parts.js"]);
	assert.equal(loader.stateOf("sample").state, "loading");

	partApi.declare([
		{
			name: "sample",
			file: "sample.js",
			checksum:
				"6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b",
		},
		{ name: "missing-checksum", file: "invalid.js" },
		{
			name: "stale",
			file: "stale.js",
			checksum:
				"6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b",
		},
		{ name: "wrong", file: "wrong.js", checksum: "incorrect" },
	]);
	tags.get("/example/parts.js").onload();
	await setImmediate();
	assert.deepEqual(requests, ["/example/parts.js", "/example/sample.js"]);
	tags.get("/example/sample.js").onerror();
	const failed = await pending;
	assert.deepEqual(failed, {
		state: "failed",
		name: "sample",
		reason: "sample: /example/sample.js did not load",
	});
	assert.equal(loader.load("sample"), pending);

	const retried = loader.retry("sample");
	assert.notEqual(retried, pending);
	await setImmediate();
	assert.deepEqual(requests, [
		"/example/parts.js",
		"/example/sample.js",
		"/example/sample.js",
	]);
	partApi.register("sample", 1);
	tags.get("/example/sample.js").onload();
	assert.deepEqual(await retried, {
		state: "ready",
		name: "sample",
		content: 1,
	});
	assert.equal(loader.retry("sample"), retried);
	assert.deepEqual(
		messages.map(({ name, state }) => [name, state]),
		[
			["sample", "loading"],
			["sample", "failed"],
			["sample", "loading"],
			["sample", "ready"],
		],
	);
	unsubscribe();

	const absent = await loader.load("missing");
	assert.deepEqual(absent, {
		state: "failed",
		name: "missing",
		reason: "missing: not in the list of parts",
	});
	assert.equal(messages.length, 4);
	assert.equal(requests.length, 3);

	assert.throws(
		() => partApi.register(null, 1),
		/a name and a content are needed/,
	);
	assert.throws(
		() => partApi.register("stale"),
		/a name and a content are needed/,
	);
	assert.deepEqual(await loader.load("missing-checksum"), {
		state: "failed",
		name: "missing-checksum",
		reason:
			"missing-checksum: its entry in the list has no file or no checksum",
	});
	assert.equal(requests.length, 3);

	partApi.register("stale", 1);
	const stale = loader.load("stale");
	await setImmediate();
	tags.get("/example/stale.js").onload();
	assert.deepEqual(await stale, {
		state: "failed",
		name: "stale",
		reason: "stale: its script registered nothing under that name",
	});

	const wrong = loader.load("wrong");
	await setImmediate();
	partApi.register("wrong", 1);
	tags.get("/example/wrong.js").onload();
	assert.deepEqual(await wrong, {
		state: "failed",
		name: "wrong",
		reason:
			"wrong: its checksum 6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b is not the list's incorrect",
	});
});
