import assert from "node:assert/strict";
import { it } from "node:test";
import { bindQuizLeave } from "../../../../../../src/cloudballoon/features/quiz/managers/leave-quiz.mjs";
import { isMastheadLink } from "../../../../../../src/cloudballoon/features/flight/flight.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import { bindQuizDialogs } from "../../../../../../src/cloudballoon/features/quiz/managers/dialogs.mjs";
import { applySitting } from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";

const watchLeavingDuringQuestion = (test) => {
	const leave = { addEventListener: () => undefined };
	const document = supplyQuizDocument(test, {
		nodes: { '[data-do="leave"]': leave },
	});
	document.addEventListener = (type, handler) => {
		document[type] = handler;
	};
	const focus = [];
	const dialog = {
		showModal: () => focus.push("Leave"),
		querySelector: () => ({ focus: () => undefined }),
		close: () => undefined,
	};
	const resume = { addEventListener: () => undefined };
	const resolve = document.querySelector.bind(document);
	document.querySelector = (selector) => {
		if (selector === "#dialog-leave") {
			return dialog;
		}
		if (selector === '[data-do="resume"]') {
			return resume;
		}
		return resolve(selector);
	};
	bindQuizDialogs(
		() => undefined,
		() => undefined,
	);
	bindQuizLeave(isMastheadLink);
	applySitting({ phase: "question" });
	let intercepted = 0;
	return {
		focus,
		readIntercepted: () => intercepted,
		click: (link, modifiers) =>
			document.click({
				target: { closest: () => link },
				preventDefault: () => intercepted++,
				...modifiers,
			}),
	};
};

it("lets modified masthead clicks pass and intercepts the same link during a question", (test) => {
	const { focus, click, readIntercepted } = watchLeavingDuringQuestion(test);
	const link = { closest: () => true, getAttribute: () => null };
	click(link, { ctrlKey: true });
	click(link, { metaKey: true });
	assert.equal(readIntercepted(), 0);
	click(link, {});
	assert.equal(readIntercepted(), 1);
	assert.deepEqual(focus, ["Leave"]);
});

it("asks the leave dialog for a family bar link during a question, and for no other link", (test) => {
	const { focus, click, readIntercepted } = watchLeavingDuringQuestion(test);
	const linkIn = (container) => ({
		closest: (selector) => (selector === container ? {} : null),
		getAttribute: () => null,
	});
	click(linkIn(".fam"), {});
	assert.equal(readIntercepted(), 1);
	assert.deepEqual(focus, ["Leave"]);
	click(linkIn(".source-links"), {});
	assert.equal(readIntercepted(), 1);
});
