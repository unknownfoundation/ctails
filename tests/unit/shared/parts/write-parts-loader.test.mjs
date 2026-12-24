import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

const NAME_CONTENT_ARE_NEEDED_PATTERN = /a name and a content are needed/;

const INDEX = "/example/parts.js";

const SAMPLE = {
	name: "sample",
	file: "sample.js",
	checksum: "6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b",
};

const SAMPLE_ADDRESS = "/example/sample.js";

const openLoader = async (test) => {
	// Each page starts with its own singleton and registered script payloads.
	const module = new URL(
		"../../../../src/shared/parts/write-parts-loader.mjs",
		import.meta.url,
	);
	module.searchParams.set("page", test.name);
	const { writePartsLoader } = await import(module.href);
	const requests = [];
	const tags = new Map();
	const document = {
		createElement: () => ({ remove: () => undefined }),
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

	const parts = window.CTales.parts;
	const loader = parts.start({ index: INDEX });
	const deliverIndex = async (entries) => {
		parts.declare(entries);
		tags.get(INDEX).onload();
		await setImmediate();
	};
	const deliverPart = (name, address, content) => {
		parts.register(name, content);
		tags.get(address).onload();
	};
	return { deliverIndex, deliverPart, loader, parts, requests, tags };
};

it("reports an unrequested part as idle", async (test) => {
	const { loader } = await openLoader(test);
	assert.deepEqual(loader.stateOf("sample"), { state: "idle", reason: null });
});

it("shares the loader with a later start at the same address", async (test) => {
	const { loader, parts } = await openLoader(test);
	assert.equal(parts.start({ index: INDEX }), loader);
});

for (const [description, options, finding] of [
	[
		"a different folder",
		{ index: "/other/parts.js" },
		/started at \/example\//,
	],
	[
		"a different index",
		{ index: "/example/other.js" },
		/started with \/example\/parts\.js/,
	],
	[
		"a malformed folder",
		{ base: "bad", index: INDEX },
		/base is the parts folder/,
	],
]) {
	it(`refuses to start the loader with ${description}`, async (test) => {
		const { parts } = await openLoader(test);
		assert.throws(() => parts.start(options), finding);
	});
}

it("shares an already pending part load with load and retry callers", async (test) => {
	const { loader, requests, tags } = await openLoader(test);
	const pending = loader.load("sample");

	assert.equal(loader.load("sample"), pending);
	assert.equal(loader.retry("sample"), pending);
	assert.deepEqual(loader.stateOf("sample"), {
		state: "loading",
		reason: null,
	});
	assert.deepEqual(requests, [INDEX]);
	tags.get(INDEX).onerror();
	await pending;
});

it("gives a failed index load's address in the part failure", async (test) => {
	const { loader, requests, tags } = await openLoader(test);
	const pending = loader.load("sample");

	tags.get(INDEX).onerror();

	assert.deepEqual(await pending, {
		state: "failed",
		name: "sample",
		reason: "sample: /example/parts.js did not load",
	});
	assert.deepEqual(requests, [INDEX]);
});

it("retries a failed part without reloading the index", async (test) => {
	const { deliverIndex, deliverPart, loader, requests, tags } =
		await openLoader(test);
	const initial = loader.load("sample");
	await deliverIndex([SAMPLE]);
	tags.get(SAMPLE_ADDRESS).onerror();
	assert.deepEqual(await initial, {
		state: "failed",
		name: "sample",
		reason: "sample: /example/sample.js did not load",
	});
	assert.equal(loader.load("sample"), initial);

	const retried = loader.retry("sample");
	await setImmediate();
	deliverPart("sample", SAMPLE_ADDRESS, 1);

	assert.notEqual(retried, initial);
	assert.deepEqual(requests, [INDEX, SAMPLE_ADDRESS, SAMPLE_ADDRESS]);
	assert.deepEqual(await retried, {
		state: "ready",
		name: "sample",
		content: 1,
	});
});

it("shares a verified part with later retry callers", async (test) => {
	const { deliverIndex, deliverPart, loader, requests } =
		await openLoader(test);
	const pending = loader.load("sample");
	await deliverIndex([SAMPLE]);
	deliverPart("sample", SAMPLE_ADDRESS, 1);
	assert.deepEqual(await pending, {
		state: "ready",
		name: "sample",
		content: 1,
	});

	assert.equal(loader.retry("sample"), pending);
	assert.deepEqual(requests, [INDEX, SAMPLE_ADDRESS]);
});

it("fetches a ready part again once its consumer has cleared it", async (test) => {
	const { deliverIndex, deliverPart, loader, requests } =
		await openLoader(test);
	const messages = [];
	loader.subscribe(({ name, state }) => messages.push([name, state]));
	const pending = loader.load("sample");
	await deliverIndex([SAMPLE]);
	deliverPart("sample", SAMPLE_ADDRESS, 1);
	await pending;

	loader.clear("sample");
	assert.deepEqual(loader.stateOf("sample"), { state: "idle", reason: null });
	assert.deepEqual(messages.at(-1), ["sample", "idle"]);

	const fetchedAgain = loader.retry("sample");
	await setImmediate();
	deliverPart("sample", SAMPLE_ADDRESS, 1);

	assert.notEqual(fetchedAgain, pending);
	assert.deepEqual(requests, [INDEX, SAMPLE_ADDRESS, SAMPLE_ADDRESS]);
	assert.deepEqual(await fetchedAgain, {
		state: "ready",
		name: "sample",
		content: 1,
	});
});

it("publishes state changes only while the listener is subscribed", async (test) => {
	const { deliverIndex, loader, requests, tags } = await openLoader(test);
	const messages = [];
	const unsubscribe = loader.subscribe(({ name, state }) =>
		messages.push([name, state]),
	);
	const pending = loader.load("sample");
	await deliverIndex([SAMPLE]);
	tags.get(SAMPLE_ADDRESS).onerror();
	await pending;
	assert.deepEqual(messages, [
		["sample", "loading"],
		["sample", "failed"],
	]);

	unsubscribe();
	assert.deepEqual(await loader.load("missing"), {
		state: "failed",
		name: "missing",
		reason: "missing: not in the list of parts",
	});
	assert.deepEqual(messages, [
		["sample", "loading"],
		["sample", "failed"],
	]);
	assert.deepEqual(requests, [INDEX, SAMPLE_ADDRESS]);
});

for (const [description, name, content] of [
	["without a name", null, 1],
	["without content", "stale", undefined],
]) {
	it(`refuses to register part content ${description}`, async (test) => {
		const { parts } = await openLoader(test);
		assert.throws(
			() => parts.register(name, content),
			new RegExp(NAME_CONTENT_ARE_NEEDED_PATTERN),
		);
	});
}

it("refuses a part entry without a checksum before requesting its script", async (test) => {
	const { deliverIndex, loader, requests } = await openLoader(test);
	const pending = loader.load("sample");
	await deliverIndex([{ name: "sample", file: "sample.js" }]);

	assert.deepEqual(await pending, {
		state: "failed",
		name: "sample",
		reason: "sample: its entry in the list has no file or no checksum",
	});
	assert.deepEqual(requests, [INDEX]);
});

it("requires the loaded script to register fresh content under the requested name", async (test) => {
	const { deliverIndex, loader, parts, tags } = await openLoader(test);
	parts.register("sample", 1);

	const pending = loader.load("sample");
	await deliverIndex([SAMPLE]);
	tags.get(SAMPLE_ADDRESS).onload();

	assert.deepEqual(await pending, {
		state: "failed",
		name: "sample",
		reason: "sample: its script registered nothing under that name",
	});
});

it("names the actual and expected checksums when a part's content differs", async (test) => {
	const { deliverIndex, deliverPart, loader } = await openLoader(test);
	const pending = loader.load("sample");
	await deliverIndex([{ ...SAMPLE, checksum: "incorrect" }]);
	deliverPart("sample", SAMPLE_ADDRESS, 1);

	assert.deepEqual(await pending, {
		state: "failed",
		name: "sample",
		reason:
			"sample: its checksum 6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b is not the list's incorrect",
	});
});

const SECOND_PART = { ...SAMPLE, name: "second", file: "second.js" };

const SECOND_ADDRESS = "/example/second.js";

const readPublications = (loader) => {
	const messages = [];
	loader.subscribe(({ name, state }) => messages.push([name, state]));
	return messages;
};

it("holds later publication while the first script's checksum is pending", async (test) => {
	const { deliverIndex, deliverPart, loader } = await openLoader(test);
	const firstChecksum = Promise.withResolvers();
	const digest = test.mock.fn(() => Promise.resolve(Uint8Array.of(0x20)));
	digest.mock.mockImplementationOnce(() => firstChecksum.promise);
	installBrowserGlobals(test, { crypto: { subtle: { digest } } });
	const messages = readPublications(loader);
	const first = loader.load("sample");
	const second = loader.load("second");
	await deliverIndex([
		{ ...SAMPLE, checksum: "10" },
		{ ...SECOND_PART, checksum: "20" },
	]);
	deliverPart("sample", SAMPLE_ADDRESS, 1);
	deliverPart("second", SECOND_ADDRESS, 2);

	await setImmediate();
	const whilePending = messages.slice();
	firstChecksum.resolve(Uint8Array.of(0x10));
	const results = await Promise.all([first, second]);

	assert.deepEqual(whilePending, [
		["sample", "loading"],
		["second", "loading"],
	]);
	assert.deepEqual(results, [
		{ state: "ready", name: "sample", content: 1 },
		{ state: "ready", name: "second", content: 2 },
	]);
	assert.deepEqual(messages, [
		["sample", "loading"],
		["second", "loading"],
		["sample", "ready"],
		["second", "ready"],
	]);
});

it("characterizes publication in script arrival order when the second request loads first", async (test) => {
	const { deliverIndex, deliverPart, loader } = await openLoader(test);
	const messages = readPublications(loader);
	const first = loader.load("sample");
	const second = loader.load("second");
	await deliverIndex([SAMPLE, SECOND_PART]);

	deliverPart("second", SECOND_ADDRESS, 1);
	deliverPart("sample", SAMPLE_ADDRESS, 1);
	await Promise.all([first, second]);

	assert.deepEqual(messages, [
		["sample", "loading"],
		["second", "loading"],
		["second", "ready"],
		["sample", "ready"],
	]);
});

it("settles a part whose script never answers as failed and offers its retry", {
	timeout: 2_000,
}, async (test) => {
	test.mock.timers.enable({ apis: ["setTimeout"] });
	const { deliverIndex, deliverPart, loader, requests } =
		await openLoader(test);
	const pending = loader.load("sample");
	await deliverIndex([SAMPLE]);
	test.mock.timers.tick(30_000);
	assert.deepEqual(await pending, {
		state: "failed",
		name: "sample",
		reason: "sample: /example/sample.js did not load in time",
	});
	const retried = loader.retry("sample");
	await setImmediate();
	deliverPart("sample", SAMPLE_ADDRESS, 1);
	assert.deepEqual(await retried, {
		state: "ready",
		name: "sample",
		content: 1,
	});
	assert.deepEqual(requests, [INDEX, SAMPLE_ADDRESS, SAMPLE_ADDRESS]);
});

it("settles a list whose script never answers as failed and asks for it again on the next load", {
	timeout: 2_000,
}, async (test) => {
	test.mock.timers.enable({ apis: ["setTimeout"] });
	const { loader, requests } = await openLoader(test);
	const pending = loader.load("sample");
	test.mock.timers.tick(30_000);
	assert.deepEqual(await pending, {
		state: "failed",
		name: "sample",
		reason: "sample: /example/parts.js did not load in time",
	});
	loader.retry("sample");
	assert.deepEqual(requests, [INDEX, INDEX]);
});

it("does not wait for the limit once a script has answered", async (test) => {
	test.mock.timers.enable({ apis: ["setTimeout"] });
	const { deliverIndex, deliverPart, loader } = await openLoader(test);
	const pending = loader.load("sample");
	await deliverIndex([SAMPLE]);
	deliverPart("sample", SAMPLE_ADDRESS, 1);
	assert.equal((await pending).state, "ready");
	test.mock.timers.tick(30_000);
	assert.equal(loader.stateOf("sample").state, "ready");
});
