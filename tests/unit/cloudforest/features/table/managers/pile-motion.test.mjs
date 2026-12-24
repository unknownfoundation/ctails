// starts an unmeasured pile flight at the visible centre of the table.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { startGameTables } from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import {
	bindPileMotion,
	startLastCardQuestionMotion,
} from "../../../../../../src/cloudforest/features/table/managers/pile-motion.mjs";
import { bindQuestionWindowElements } from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { motionElement } from "../../../../../fixtures/cloudforest/motion-element.mjs";

it("starts an unmeasured pile flight at the visible centre of the table", async (test) => {
	const table = {
		left: 10,
		top: -20,
		width: 200,
		height: 900,
		querySelector: () => null,
	};
	const question = motionElement();
	question.getBoundingClientRect = () => ({
		left: 20,
		top: 40,
		width: 100,
		height: 100,
	});
	const tokens = [];
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "getComputedStyle"));
	globalThis.document = {
		documentElement: {},
		getElementById: (name) =>
			name === "game-data"
				? { textContent: '{"layout":{"cardHeightShare":1.5}}' }
				: table,
	};
	globalThis.getComputedStyle = () => ({
		getPropertyValue(token) {
			tokens.push(token);
			return {
				"--card-width-pile": "40px",
				"--open-tilt": "0deg",
				"--last-card-question-time": "320ms",
				"--easing-out": "ease-out",
				"--motion-preference": "full",
			}[token];
		},
	});
	question.ownerDocument = { defaultView: globalThis };
	startBoardPage({ params: {} });
	startGameTables(() => "wide");
	bindQuestionWindowElements(question, {});
	bindPileMotion({ readViewportHeight: () => 400 });
	const opened = startLastCardQuestionMotion(null);
	const animation = question.animations[0];
	assert.deepEqual(
		[animation.frames[0].transform, animation.timing.duration],
		["translate(40px,110px) scale(0.4) rotate(0deg)", 320],
	);
	assert.ok(tokens.includes("--last-card-question-time"));
	animation.finish();
	await opened;
});
