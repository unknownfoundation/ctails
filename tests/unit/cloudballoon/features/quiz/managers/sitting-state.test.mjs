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
	startReviewClockHold,
	startReviewSitting,
	stopReviewClockHold,
	stopSitting,
} from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import {
	question,
	rules,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import { resolveCountdownSignal } from "../../../../../../src/shared/controls/resolve-countdown-signal.mjs";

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

const reviewOptions = (sittingId) => ({
	sittingId,
	scope: "storage",
	questions: [question("one"), question("two")],
	choiceOrders: { one: ["a", "b", "c"], two: ["c", "b", "a"] },
	rules,
	signalAt: resolveCountdownSignal,
	seconds: 30,
	at: 0,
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

it("holds the question clock for a review address until the hold is lifted", () => {
	assert.equal(sittingState.isReviewClockHeld, false);

	startReviewClockHold();
	assert.equal(sittingState.isReviewClockHeld, true);

	stopReviewClockHold();
	assert.equal(sittingState.isReviewClockHeld, false);
});

it("opens a review sitting from the given questions and remembers its number, which tags the inputs for its question", () => {
	startReviewSitting(reviewOptions(11));

	assert.equal(sittingState.reviewSittingId, 11);
	assert.deepEqual(sittingState.sitting.order, ["one", "two"]);
	assert.deepEqual(buildInputTag(), { sittingId: 11, round: 1, id: "one" });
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
