import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	applyPlayCover,
	bindPause,
	bindPauseCover,
	startPause,
} from "../../../../../../src/cloudforest/features/table/managers/pause.mjs";
import {
	applyPlayWake,
	bindPlayWake,
} from "../../../../../../src/cloudforest/features/table/managers/play-wake.mjs";

import {
	act,
	active,
	finish,
} from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";

const mockWakeLock = (test, request) => {
	const navigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	test.after(() => {
		if (navigator) Object.defineProperty(globalThis, "navigator", navigator);
		else Reflect.deleteProperty(globalThis, "navigator");
	});
	Object.defineProperty(globalThis, "navigator", {
		configurable: true,
		value: { wakeLock: { request } },
	});
};

describe("The playing table at the page boundary", () => {
	it("a rejected wake lock logs the error once, leaves the notice closed and allows a later attempt", async (test) => {
		const warnings = [],
			requests = [];
		const refusal = new Error("Wake lock unavailable");
		const { play, gameData, notices } = await active({
			test,
			gameId: "last-card",
		});
		gameData.shared.keepScreenAwake = true;
		mockWakeLock(test, (kind) => {
			requests.push(kind);
			return Promise.reject(refusal);
		});
		globalThis.window.history = { state: null };
		globalThis.window.addEventListener = () => undefined;
		test.mock.method(console, "error", (error) => warnings.push(error));
		bindPlayWake(() => false);
		bindPause({
			applyPlayWake,
			isSetupReview: () => false,
			isGameStorageUnavailable: () => false,
		});
		startPause();
		bindPauseCover();
		const position = play.table;
		await Promise.all([applyPlayCover(position), applyPlayCover(position)]);
		await new Promise((resolve) => setImmediate(resolve));
		assert.deepEqual(warnings, [refusal]);
		assert.deepEqual(requests, ["screen"]);
		await applyPlayCover(position);
		await new Promise((resolve) => setImmediate(resolve));
		assert.deepEqual(requests, ["screen", "screen"]);
		assert.equal(notices.plate.matches(":popover-open"), false);
	});
});

it("a rejected release logs the error and leaves the notice closed", async (test) => {
	const { play, gameData, notices } = await active({
		test,
		gameId: "flash",
		way: "aloud",
	});
	gameData.shared.keepScreenAwake = true;
	const calls = [],
		warnings = [];
	const refusal = new Error("Wake lock release unavailable");
	const lock = new EventTarget();
	lock.release = () => {
		calls.push("released");
		return Promise.reject(refusal);
	};
	test.after(() => lock.dispatchEvent(new Event("release")));
	mockWakeLock(test, (kind) => {
		calls.push(kind);
		return Promise.resolve(lock);
	});
	test.mock.method(console, "error", (error) => warnings.push(error));
	bindPlayWake(() => false);
	applyPlayWake();
	await new Promise((resolve) => setImmediate(resolve));
	assert.deepEqual(calls, ["screen"]);
	assert.equal(notices.plate.matches(":popover-open"), false);
	await act(play, "pause");
	applyPlayWake();
	await new Promise((resolve) => setImmediate(resolve));
	assert.deepEqual(calls, ["screen", "released"]);
	assert.deepEqual(warnings, [refusal]);
	assert.equal(notices.plate.matches(":popover-open"), false);
});

it("live play requests a screen wake lock and Pause releases it until Play on", async (test) => {
	const { play, gameData } = await active({
		test,
		gameId: "flash",
		way: "aloud",
	});
	gameData.shared.keepScreenAwake = true;
	const calls = [];
	mockWakeLock(test, (kind) => {
		calls.push(kind);
		const lock = new EventTarget();
		lock.release = () => {
			calls.push("released");
			lock.dispatchEvent(new Event("release"));
			return Promise.resolve();
		};
		return Promise.resolve(lock);
	});
	bindPlayWake(() => false);
	applyPlayWake();
	await new Promise((resolve) => setImmediate(resolve));
	assert.deepEqual(calls, ["screen"]);
	await play.applyPlayAction(
		play.actions().find((action) => action.type === "pause"),
	);
	applyPlayWake();
	await new Promise((resolve) => setImmediate(resolve));
	assert.deepEqual(calls, ["screen", "released"]);
	await play.applyPlayAction(
		play.actions().find((action) => action.type === "resume"),
	);
	applyPlayWake();
	await new Promise((resolve) => setImmediate(resolve));
	assert.deepEqual(calls, ["screen", "released", "screen"]);
	await finish(play);
	assert.ok(play.table.report);
	applyPlayWake();
	await new Promise((resolve) => setImmediate(resolve));
	assert.deepEqual(calls, ["screen", "released", "screen", "released"]);
});
