// The catalogue's playing star never starts its motion a second time.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { startEntrance } from "../../../../../../src/cloudforest/features/setup/managers/entrance.mjs";

it("leaves a twinkling logo alone and starts a quiet logo", (test) => {
	const starts = [];
	const finished = Promise.withResolvers();
	const logos = [true, false].map((twinkling) => {
		const logo = new EventTarget();
		logo.classList = {
			contains: () => twinkling,
			add: () => starts.push(logo),
			remove: () => undefined,
		};
		logo.querySelector = () => ({
			getAnimations: () => [{ finished: finished.promise }],
		});
		return logo;
	});
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = {
		documentElement: {},
		getElementById: () => ({}),
		querySelectorAll: () => logos,
	};
	startBoardPage({ params: {} });
	startEntrance();
	const [moving, quiet] = logos;
	moving.dispatchEvent(new Event("click"));
	quiet.dispatchEvent(new Event("click"));
	assert.deepEqual(starts, [quiet]);
});
