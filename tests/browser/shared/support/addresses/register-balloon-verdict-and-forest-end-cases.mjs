import assert from "node:assert/strict";
import { it } from "node:test";

export const registerBalloonVerdictAndForestEndCases = ({
	balloonPickAt,
	balloonVerdictAt,
	pairedVerdictDestinations: casePairedVerdictDestinations,
	sourcesReview: caseSourcesReview,
	sourcesDestinations: caseSourcesDestinations,
	reachedForestEnd,
}) => {
	it("a paired review shows the exact pick count and Confirm availability", () => {
		assert.equal(balloonPickAt("two-answers"), true);
		assert.equal(balloonPickAt("two-answers", { chosen: 1 }), false);
		assert.equal(balloonPickAt("two-answers", { disabled: true }), false);
		assert.equal(
			balloonPickAt("two-answers", {
				partial: true,
				chosen: 1,
				disabled: true,
			}),
			true,
		);
		assert.equal(
			balloonPickAt("two-answers", {
				partial: true,
				chosen: 2,
				disabled: true,
			}),
			false,
		);
		assert.equal(
			balloonPickAt("longest-two-answers", { confirm: false }),
			false,
		);
		assert.equal(
			balloonPickAt("longest-two-answer-question", { confirm: false }),
			true,
		);
	});

	it("a paired verdict explains and cites both correct choices", () => {
		assert.equal(balloonVerdictAt(), true);
		assert.equal(balloonVerdictAt({ plate: false }), false);
		assert.equal(balloonVerdictAt({ verdict: "wrong" }), false);
		assert.equal(balloonVerdictAt({ outcome: "is-wrong" }), false);
		assert.equal(balloonVerdictAt({ answerOpen: false }), false);
		assert.equal(balloonVerdictAt({ destinations: [] }), false);
		assert.equal(
			balloonVerdictAt({
				destinations: [
					...casePairedVerdictDestinations["paired-evidence"],
					casePairedVerdictDestinations["paired-evidence"][1],
				],
			}),
			false,
		);
		assert.equal(balloonVerdictAt({ sourceMarker: false }), false);
		assert.equal(balloonVerdictAt({ ariaMarker: false }), false);
		assert.equal(
			balloonVerdictAt({ state: "evidence", verdict: "wrong" }),
			true,
		);
		assert.equal(
			balloonVerdictAt({
				state: "long-wrong-answer",
				verdict: "wrong",
				counter: "Question 4 of 8",
			}),
			true,
		);
		assert.equal(balloonVerdictAt({ state: "late", verdict: "late" }), true);
		assert.equal(balloonVerdictAt({ state: "right" }), true);
	});

	it("the named sources review requires its declared question and exact destinations", () => {
		const reached = (options) =>
			balloonVerdictAt({
				state: "sources",
				question: caseSourcesReview.id,
				reviewCases: { sources: caseSourcesReview },
				destinations: caseSourcesDestinations,
				...options,
			});
		assert.equal(reached(), true);
		assert.equal(reached({ reviewCases: {} }), false);
		assert.equal(
			reached({ question: "another-question", reviewCases: {} }),
			false,
		);
		assert.equal(
			reached({
				question: "another-question",
				reviewCases: { sources: { id: "another-question" } },
			}),
			false,
		);
		const wrong = caseSourcesDestinations.with(
			1,
			"https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html",
		);
		assert.equal(reached({ destinations: wrong }), false);
	});

	it("identifies the end game, exact seat count, shared second place and scores", () => {
		assert.equal(reachedForestEnd(), true);
		assert.equal(reachedForestEnd({ game: "collect" }), false);
		assert.equal(reachedForestEnd({ places: ["1", "2"] }), false);
		assert.equal(reachedForestEnd({ places: ["1", "2", "3"] }), false);
		assert.equal(reachedForestEnd({ score: "wrong" }), false);
		assert.equal(reachedForestEnd({ right: "wrong" }), false);
		assert.equal(
			reachedForestEnd({
				places: ["1", "2"],
				address: "cloudforest/index.html?screen=end&game=last-card&seats=2",
			}),
			true,
		);
		assert.equal(
			reachedForestEnd({
				places: ["1"],
				address: "cloudforest/index.html?screen=end&game=last-card&seats=1",
			}),
			false,
		);
		assert.equal(
			reachedForestEnd({
				places: ["1", "2"],
				address: "cloudforest/index.html?screen=end&game=last-card",
			}),
			false,
		);
		assert.equal(
			reachedForestEnd({
				places: ["1", "2", "3", "4"],
				address: "cloudforest/index.html?screen=end&game=last-card",
			}),
			true,
		);
	});
};
