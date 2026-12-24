// Translated quiz text, escaped source fields and missing words at the build and browser boundaries.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { writeQuizPageBindings } from "../../../../../src/cloudballoon/adapters/page-elements.mjs";
import { formatWord as formatLiveWord } from "../../../../../src/cloudballoon/adapters/script-words.mjs";
import {
	buildScriptWords,
	formatWord,
	renderWord,
} from "../../../../../src/cloudballoon/build/content/locales.mjs";
import { reviewQuestions as QUESTIONS } from "../../../../../src/cloudballoon/build/content/read-catalogue.mjs";
import { renderReadingQuestion as question } from "../../../../../src/cloudballoon/build/templates/feature-markup.mjs";
import { formatTimerClock } from "../../../../../src/cloudballoon/features/quiz/engine/answer-clock.mjs";
import { renderQuestionView } from "../../../../../src/cloudballoon/features/quiz/views/question-markup.mjs";
import { formatHtmlText } from "../../../../../src/shared/markup/escape.mjs";
import { installBrowserGlobals } from "../../../../support/shared/install-browser-globals.mjs";

const AMP_FIRST_B_SECOND_PATTERN = /A&amp;B \/ FirstB \/ Second/;

const QUESTION_ABSENT_PATTERN = /question\.absent/;

const CLASS_STATIC_ANSWER_PATTERN = /<p class="static-answer"[^>]*>(.*?)<\/p>/s;

const DATA_LABEL_ANSWER_LIST_PATTERN = /data-label="answer\.list"/;

describe("Balloon locale rendering", () => {
	it("uses identical plural forms and preserves missing slots before escaping at both entries", (test) => {
		const keys = ["setup.minutes", "question.counter", "question.next"];
		const records = buildScriptWords(keys);
		installBrowserGlobals(test, {
			window: {},
			document: {
				documentElement: {},
				querySelector: (selector) => ({
					textContent: JSON.stringify(
						selector === "#script-words" ? records : {},
					),
				}),
			},
			getComputedStyle: () => ({}),
		});
		writeQuizPageBindings(
			{ params: { state: "state" }, reviewQuery: new URLSearchParams() },
			() => ({}),
		);
		for (const key of keys) {
			for (const values of [
				{},
				{ n: 1 },
				{ n: "1" },
				{ n: 0 },
				{ n: 2 },
				{ n: 2, m: "<3>" },
			])
				assert.equal(formatLiveWord(key, values), formatWord(key, values));
		}
		assert.ok(formatLiveWord("question.counter", { n: 1 }).includes("{m}"));
	});
	it("uses the locale order when facts have individual labels", () => {
		const facts = [
			{ label: "First", text: "A&B" },
			{ label: "Second", text: "B" },
		];
		const choice = { id: "a", text: "choice", is_right: true, facts };
		const { choices } = renderQuestionView({
			question: { choices: [choice] },
			order: ["a"],
			pickCount: null,
			staticStatements: new Map([[0, null]]),
			fieldReferences: new Map(),
			staticReading: true,
			staticLinks: new Map([[0, []]]),
			renderFace: () => "",
			render: () => "",
			formatWord: (key) => {
				assert.equal(key, "question.factLine");
				return "{value} / {label}";
			},
			escape: formatHtmlText,
		});
		assert.match(choices.replace(/<[^>]+>/g, ""), AMP_FIRST_B_SECOND_PATTERN);
	});

	it("shows minutes and padded seconds in the order given by the timer word", () => {
		const context = {
			formatWord(key, { minutes, seconds }) {
				assert.equal(key, "timer.clock");
				return `${seconds}s / ${minutes}m`;
			},
		};
		assert.equal(formatTimerClock(125, context.formatWord), "05s / 2m");
	});

	it("keeps the entire bracketed copy from the locale, including its translated prefix", () => {
		assert.equal(
			renderWord("question.counter", {
				n: "A [texte à fournir: A & B] Z",
				m: 3,
			}),
			'Question A <span class="gap">[texte à fournir: A &amp; B]</span> Z of 3',
		);
	});

	it("stops on a missing word and names the missing key", () => {
		assert.throws(
			() => formatWord("question.absent"),
			new RegExp(QUESTION_ABSENT_PATTERN),
		);
	});

	it("draws every correct choice in the locale list, preserving data-field markup", () => {
		const fixture = structuredClone(QUESTIONS[0]);
		for (const choice of fixture.choices) choice.is_right = true;
		const answer = question(fixture, 0).match(CLASS_STATIC_ANSWER_PATTERN)[1];
		assert.ok(fixture.choices.length > 1);
		assert.match(answer, DATA_LABEL_ANSWER_LIST_PATTERN);
		assert.equal(
			(answer.match(/data-field=/g) ?? []).length,
			fixture.choices.length,
		);
		assert.equal(
			answer.replace(/<[^>]+>/g, ""),
			`Answer: ${fixture.choices.map((c) => c.text).join(", ")}`,
		);
	});
});
