import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildActiveQuestionView,
	showCurrentPicks,
} from "../../../../../../src/cloudballoon/features/quiz/managers/question-controls.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import {
	question,
	rules,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import {
	applyLiveCard,
	applySitting,
} from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";
import { buildSittingOpening } from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";

const PICK_PATTERN = /Pick 2/;

const buildChoiceButton = (choice) => {
	const attributes = {};
	return {
		dataset: { choice },
		attributes,
		disabled: false,
		classList: {
			capped: false,
			toggle(_name, on) {
				this.capped = on;
			},
		},
		setAttribute: (name, value) => {
			attributes[name] = value;
		},
	};
};

const buildPickCard = (buttons) => {
	const confirm = {
		hidden: null,
		attributes: {},
		setAttribute(name, value) {
			this.attributes[name] = value;
		},
	};
	const confirmWords = { dataset: {} };
	return {
		confirm,
		confirmWords,
		querySelector: (selector) =>
			selector === ".confirm-two > span" ? confirmWords : confirm,
		querySelectorAll: () => buttons,
	};
};

const openPicks = (test, { rightChoices, picks }) => {
	const fixture = question("one");
	for (const choice of fixture.choices)
		choice.is_right = rightChoices.includes(choice.id);
	supplyQuizDocument(test, {
		words: {
			"common.confirm": "Confirm",
			"question.confirmWaiting": "Pick {n} more",
		},
	});
	const opened = buildSittingOpening({
		questions: [fixture],
		scope: "storage",
		at: 0,
		rules,
		sittingId: "test",
		signalAt: () => undefined,
		choiceOrders: { one: ["a", "b", "c"] },
	}).state;
	applySitting({ ...opened, picks });
	const buttons = ["a", "b", "c"].map(buildChoiceButton);
	const card = buildPickCard(buttons);
	applyLiveCard(card);
	showCurrentPicks();
	return { card, buttons };
};

it("shows a two-answer question's picks, what is still owed and a Confirm that waits for the second pick", (test) => {
	const { card, buttons } = openPicks(test, {
		rightChoices: ["a", "c"],
		picks: ["a"],
	});
	const [first, second, third] = buttons;

	assert.equal(card.confirm.hidden, false);
	assert.equal(card.confirm.attributes["aria-disabled"], "true");
	assert.equal(card.confirmWords.textContent, "Pick 1 more");
	assert.deepEqual(
		[first.dataset.state, first.attributes["aria-checked"]],
		["picked", "true"],
	);
	assert.deepEqual(
		[second.dataset.state, second.attributes["aria-checked"]],
		["rest", "false"],
	);
	assert.deepEqual(
		buttons.map((button) => button.disabled || button.classList.capped),
		[false, false, false],
	);
	assert.equal(third.dataset.state, "rest");
});

it("lets the full set of picks be confirmed and caps every choice that is not picked", (test) => {
	const { card, buttons } = openPicks(test, {
		rightChoices: ["a", "c"],
		picks: ["a", "c"],
	});

	assert.equal(card.confirm.attributes["aria-disabled"], "false");
	assert.equal(card.confirmWords.textContent, "Confirm");
	assert.deepEqual(
		buttons.map((button) => [button.disabled, button.classList.capped]),
		[
			[false, false],
			[true, true],
			[false, false],
		],
	);
});

it("hides Confirm for a one-answer question", (test) => {
	const { card } = openPicks(test, { rightChoices: ["c"], picks: [] });

	assert.equal(card.confirm.hidden, true);
});

it("uses the chosen order and correct pick count from the current sitting", (test) => {
	const fixture = question("one");
	fixture.choices[0].is_right = true;
	supplyQuizDocument(test, { words: { "question.pickCount": "Pick {n}" } });
	applySitting(
		buildSittingOpening({
			questions: [fixture],
			scope: "storage",
			at: 0,
			rules,
			sittingId: "test",
			signalAt: () => undefined,
			choiceOrders: { one: ["c", "a", "b"] },
		}).state,
	);
	const view = buildActiveQuestionView(fixture);
	assert.equal(view.groupRole, "group");
	assert.match(view.pickCount, PICK_PATTERN);
	assert.deepEqual(
		[...view.choices.matchAll(/data-choice="([^"]+)"/g)].map(
			(match) => match[1],
		),
		["c", "a", "b"],
	);
});
