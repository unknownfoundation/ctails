// Setup shares its answer-index request and can recover from invalid content.
import assert from "node:assert/strict";
import { it } from "node:test";
import { gzipSync } from "node:zlib";
import {
	ForestPartError,
	startParts,
} from "../../../../../../src/cloudforest/adapters/parts.mjs";
import {
	answerHistory,
	loadAnswerIndex,
	startAnswerIndex,
} from "../../../../../../src/cloudforest/features/setup/managers/answer-index.mjs";
import { storeFixture } from "../../../../../fixtures/cloudforest/table-fixtures.mjs";

it("shares an in-flight decode, retains its error cause, and publishes history on retry", async (t) => {
	const requests = [];
	const failed = Promise.withResolvers();
	const recovered = Promise.withResolvers();
	const packed = gzipSync('{"storage":["first","second"]}').toString("base64");
	const store = storeFixture();
	const notices = [];
	const loader = {
		retry(name) {
			requests.push(name);

			return requests.length === 1 ? failed.promise : recovered.promise;
		},
	};

	t.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.window = {
		CTales: { parts: { start: () => loader } },
	};
	startParts();
	startAnswerIndex({ store }, () => notices.push("storage unavailable"));
	store.setItem("cloudforest.answered.storage", '{"v":1,"ids":["first"]}');

	const first = loadAnswerIndex();
	const concurrent = loadAnswerIndex();
	const rejected = Promise.allSettled([first, concurrent]);

	failed.resolve({ state: "ready", content: gzipSync("{").toString("base64") });
	const [failure, concurrentFailure] = await rejected;

	assert.deepEqual(requests, ["answer-index"]);
	assert.equal(answerHistory, undefined);

	const retry = loadAnswerIndex();
	const concurrentRetry = loadAnswerIndex();

	assert.equal(answerHistory, undefined);
	recovered.resolve({ state: "ready", content: packed });
	await Promise.all([retry, concurrentRetry]);

	assert.deepEqual(answerHistory.buildAnsweredIds("storage"), ["first"]);
	assert.deepEqual(answerHistory.buildAreaAnswerCounts("storage"), {
		total: 2,
		left: 1,
	});
	await loadAnswerIndex();
	assert.deepEqual(requests, ["answer-index", "answer-index"]);
	assert.deepEqual(notices, []);
	assert.equal(failure.status, "rejected");
	assert.ok(failure.reason instanceof ForestPartError);
	assert.equal(concurrentFailure.reason, failure.reason);
	assert.ok(failure.reason.cause instanceof SyntaxError);
});
