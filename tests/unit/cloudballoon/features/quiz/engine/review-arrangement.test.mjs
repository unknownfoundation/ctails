import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildReviewQuestionOrder,
	findLongestWrongChoice,
	findReviewQuestion,
	resolveReviewLength,
} from "../../../../../../src/cloudballoon/features/quiz/engine/review-arrangement.mjs";
import { question } from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

const REVIEW_QUESTION_MISSING_ABSENT_PATTERN =
	/Review question missing: absent/;

const limits = { fallback: 8, minimum: 2, maximum: 30 };

it("uses the maximum supported requested review length", () => {
	assert.equal(resolveReviewLength(30, limits), 30);
});

it("uses the configured default when the requested length exceeds the maximum", () => {
	assert.equal(resolveReviewLength(31, limits), 8);
});

it("uses the configured default when the requested length is below the minimum", () => {
	assert.equal(resolveReviewLength(1, limits), 8);
});

function pair(id) {
	const paired = question(id);
	paired.choices[0].is_right = true;
	return paired;
}

it("places singles first, preserves each group’s order and reserves the requested slot for the example", () => {
	const first = question("first");
	const second = question("second");
	const third = question("third");
	const special = pair("example");
	const otherPair = pair("other");
	const candidates = [otherPair, first, special, second, third];
	const result = buildReviewQuestionOrder({
		candidates,
		special,
		length: 4,
		position: 2,
	});
	assert.deepEqual(result, {
		questions: [first, special, second, third],
		length: 4,
		position: 2,
	});
	assert.deepEqual(candidates, [otherPair, first, special, second, third]);
});

it("clamps the review length and the example’s position to the available questions", () => {
	const first = question("first");
	const special = pair("example");
	assert.deepEqual(
		buildReviewQuestionOrder({
			candidates: [special, first],
			special,
			length: 30,
			position: 6,
		}),
		{ questions: [first, special], length: 2, position: 2 },
	);
});

it("uses the first position when the requested position is below the first question", () => {
	const first = question("first");
	const special = pair("example");
	assert.deepEqual(
		buildReviewQuestionOrder({
			candidates: [first, special],
			special,
			length: 2,
			position: -1,
		}),
		{ questions: [special, first], length: 2, position: 1 },
	);
});

it("uses an explicitly registered example even when another question has the longest wrong statement", () => {
	const first = question("first");
	const other = question("other");
	other.choices[0].statement = { text: "A longer wrong statement" };
	assert.equal(
		findReviewQuestion([other, first], {
			example: { id: "first" },
			state: "wrong140",
		}),
		first,
	);
});

it("refuses a registered example that is absent from the area", () => {
	assert.throws(
		() =>
			findReviewQuestion([question("available")], {
				example: { id: "absent" },
			}),
		new RegExp(REVIEW_QUESTION_MISSING_ABSENT_PATTERN),
	);
});

it("selects the question and choice with the longest wrong statement when no example is registered", () => {
	const short = question("short");
	short.choices[0].statement = { text: "Short" };
	short.choices[2].statement = {
		text: "A correct statement that is considerably longer",
	};
	const long = question("long");
	long.choices[0].statement = { text: "Medium" };
	long.choices[1].statement = { text: "The longest wrong statement" };

	assert.equal(findReviewQuestion([short, long], { state: "wrong140" }), long);
	assert.equal(findLongestWrongChoice(long), long.choices[1]);
	assert.equal(findReviewQuestion([short, long], { state: "question" }), null);
});
