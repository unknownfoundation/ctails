import { writeLiveScore } from "../../../shared/write-live-score.mjs";
import {
	ANSWER,
	CHOICE,
	CHOICES,
	CONFIRM_TWO,
	NEXT,
	NEXT_WORD,
	STEM,
	TIMER,
} from "../consts/quiz-selectors.mjs";

export function paintQuestionList(list, ...cards) {
	list.replaceChildren(...cards);
}

export function buildQuestionCardCopy(template) {
	return template.cloneNode(true);
}

export function paintQuestionScore(counters, right, writeWord) {
	for (const counter of counters) writeLiveScore(counter, right, writeWord);
}

export function paintQuestionRestart(status, writeWord) {
	writeWord(status, "question.allAnswered");
}

export function paintQuestionCard(
	card,
	{ id, view, counter, nextWord },
	writeWord,
) {
	card.classList.add("is-current");
	card.dataset.question = id;
	card.querySelector(STEM).innerHTML = view.stem;
	const choices = card.querySelector(CHOICES);
	choices.innerHTML = view.choices;
	choices.setAttribute("role", view.groupRole);
	const pickCount = card.querySelector(".pick-count");
	pickCount.innerHTML = view.pickCount;
	pickCount.hidden = !view.pickCount;
	writeWord(card.querySelector(".counter"), "question.counter", counter);
	writeWord(card.querySelector(NEXT_WORD), nextWord);
	card.querySelector(ANSWER).open = false;
	card.querySelector(".static-answer").remove();
	for (const button of card.querySelectorAll("button")) button.disabled = false;
}

export function paintPicks(
	card,
	{ confirmHidden, canConfirm, picksLeft, choices, word },
	writeWord,
) {
	const confirm = card.querySelector(CONFIRM_TWO);
	confirm.hidden = confirmHidden;
	confirm.setAttribute("aria-disabled", String(!canConfirm));
	writeWord(card.querySelector(`${CONFIRM_TWO} > span`), word, {
		n: picksLeft,
	});
	for (const button of card.querySelectorAll(CHOICE)) {
		const { isPicked, isCapped } = choices.get(button.dataset.choice);
		button.dataset.state = isPicked ? "picked" : "rest";
		button.setAttribute("aria-checked", String(isPicked));
		button.disabled = isCapped;
		button.classList.toggle("is-capped", isCapped);
	}
}

export function paintQuestionVerdict({
	card,
	verdict: { view, choices, outcome, nextWord },
	writeWord,
	makeElement,
}) {
	card.querySelector(CHOICES).innerHTML = view.choices;
	for (const button of card.querySelectorAll(CHOICE)) {
		const { state, isPicked, word } = choices.get(button.dataset.choice);
		button.dataset.state = state;
		button.setAttribute("aria-disabled", "true");
		button.disabled = false;
		button.classList.remove("is-capped");
		button.setAttribute("aria-checked", String(isPicked));
		if (word) {
			const mark = makeElement("span");
			mark.className = "visually-hidden";
			writeWord(mark, word);
			button.append(mark);
		}
	}
	card.classList.add("has-verdict", `is-${outcome}`);
	card.querySelector(ANSWER).open = true;
	card.querySelector(CONFIRM_TWO).hidden = true;
	card.querySelector(NEXT).hidden = false;
	writeWord(card.querySelector(NEXT_WORD), nextWord);
	card.querySelector(TIMER).hidden = true;
	card.querySelector(".question-result").hidden = false;
	const stem = card.querySelector(STEM);
	stem.setAttribute(
		"aria-describedby",
		stem.getAttribute("aria-describedby").split(" ")[0],
	);
}
