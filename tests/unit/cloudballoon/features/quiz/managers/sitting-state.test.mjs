import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applyLiveCard,
	applyNextSittingId,
	applyQuizParts,
	applySitting,
	applySittingRandom,
	bindQuestionList,
	buildInputTag,
	clearQuizParts,
	list,
	readActiveQuizParts,
	readServicesInPlay,
	shell,
	sittingState,
	stopSitting,
} from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("withdraws the active request while retaining the last visible services in insertion order", () => {
	const parts = [
		{ id: "storage", services: { first: "First", updated: "Old" } },
		{ id: "compute", services: { updated: "New" } },
	];
	applyQuizParts(parts);
	assert.equal(readActiveQuizParts(), parts);
	assert.deepEqual(readServicesInPlay(), { first: "First", updated: "New" });
	clearQuizParts();
	assert.deepEqual(readActiveQuizParts(), []);
	assert.deepEqual(readServicesInPlay(), { first: "First", updated: "New" });
	applyQuizParts([{ services: { latest: "Latest" } }]);
	assert.deepEqual(readServicesInPlay(), { latest: "Latest" });
});

it("numbers the sittings of a visit one after another", () => {
	const first = applyNextSittingId();

	assert.equal(applyNextSittingId(), first + 1);
	assert.equal(applyNextSittingId(), first + 2);
});

it("keeps the sitting, its live card and its random draw until the sitting stops, and then lets go of the loaded parts", () => {
	const sitting = { sittingId: 7 };
	const card = { card: true };
	const random = () => 0.5;
	applyQuizParts([{ services: { kept: "Kept" } }]);

	applySitting(sitting);
	applyLiveCard(card);
	applySittingRandom(random);
	assert.deepEqual(
		[sittingState.sitting, sittingState.liveCard, sittingState.random],
		[sitting, card, random],
	);

	stopSitting();
	assert.deepEqual([sittingState.sitting, sittingState.liveCard], [null, null]);
	assert.deepEqual(readActiveQuizParts(), []);
});

it("tags an input with the sitting, its round and the question it stands on", () => {
	applySitting({ sittingId: 11, round: 1, order: ["one", "two"], index: 1 });

	assert.deepEqual(buildInputTag(), { sittingId: 11, round: 1, id: "two" });
});

it("keeps the question list and a copy of the first question card as the template of every live card", (test) => {
	const template = {
		cloneNode: (deep) => ({ clonedOf: template, deep }),
	};
	const questionList = {
		replaced: null,
		replaceChildren(...cards) {
			this.replaced = cards;
		},
	};
	const document = supplyQuizDocument(test, {
		nodes: { ".questions": questionList },
		lists: { ".question": [template] },
		window: { addEventListener: () => undefined },
	});
	const listeners = [];
	document.addEventListener = (type) => listeners.push(type);

	bindQuestionList();

	assert.equal(list, questionList);
	assert.deepEqual(shell, { clonedOf: template, deep: true });
	assert.deepEqual(questionList.replaced, [], "the page's own card is cleared");
	assert.deepEqual(listeners, ["selectionchange"]);
});
