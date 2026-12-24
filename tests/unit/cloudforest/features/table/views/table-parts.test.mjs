// keeps the question before the persistent controls in focus order.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	paintQuestionWindow,
	paintQuestionBeforeTableTools,
} from "../../../../../../src/cloudforest/features/table/views/table-parts.mjs";

it("keeps the question before the persistent controls in focus order", () => {
	const actions = [];
	const question = {};
	let read = false;
	const table = {
		insertAdjacentHTML: (...args) => {
			actions.push(args);
			read = true;
		},
	};
	const page = {
		getElementById: (id) =>
			id === "question-window" && read ? question : null,
	};
	const newWindow = paintQuestionWindow(page, table, "<dialog></dialog>");
	paintQuestionBeforeTableTools(
		table,
		() => ({ before: (element) => actions.push(element) }),
		newWindow,
	);
	assert.deepEqual(actions, [["beforeend", "<dialog></dialog>"], question]);
});
