import assert from "node:assert/strict";
import { it } from "node:test";
import { bindQuizLeave } from "../../../../../../src/cloudballoon/features/quiz/managers/leave-quiz.mjs";
import { isMastheadLink } from "../../../../../../src/cloudballoon/features/flight/flight.mjs";
import { supplyQuizDocument } from "../../../../../support/cloudballoon/browser-values.mjs";
import { bindQuizDialogs } from "../../../../../../src/cloudballoon/features/quiz/managers/dialogs.mjs";
import { applySitting } from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";

it("lets modified masthead clicks pass and intercepts the same link during a question", (test) => {
	const leave = { addEventListener() {} };
	const document = supplyQuizDocument(test, {
		nodes: { '[data-do="leave"]': leave },
	});
	document.addEventListener = (type, handler) => {
		document[type] = handler;
	};
	const focus = [];
	const dialog = {
		showModal: () => focus.push("Leave"),
		querySelector: () => ({ focus() {} }),
	};
	const link = { closest: () => true, getAttribute: () => null };
	const resume = { addEventListener() {} };
	const resolve = document.querySelector.bind(document);
	document.querySelector = (selector) =>
		selector === "#d-leave"
			? dialog
			: selector === '[data-do="resume"]'
				? resume
				: resolve(selector);
	bindQuizDialogs(
		() => {},
		() => {},
	);
	bindQuizLeave(isMastheadLink);
	applySitting({ phase: "question" });
	let intercepted = 0;
	const click = (modifiers) =>
		document.click({
			target: { closest: () => link },
			preventDefault: () => intercepted++,
			...modifiers,
		});
	click({ ctrlKey: true });
	click({ metaKey: true });
	assert.equal(intercepted, 0);
	click({});
	assert.equal(intercepted, 1);
	assert.deepEqual(focus, ["Leave"]);
});
