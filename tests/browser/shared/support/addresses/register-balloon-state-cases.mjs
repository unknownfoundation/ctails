import assert from "node:assert/strict";
import { it } from "node:test";
import { painted } from "./fixtures/registered-visibility-fixture.mjs";

const registerIdentifiesReviewQuestionBothCounterCases = ({
	reachedBalloon,
	caseMissingPositionLengthQuestionPattern,
}) => {
	it("identifies the review question and both counter values", () => {
		assert.equal(reachedBalloon(), true);
		assert.equal(reachedBalloon({ counter: "Question 4 of 12" }), false);
		assert.equal(reachedBalloon({ counter: "Question 5 of 8" }), false);
		assert.equal(reachedBalloon({ question: "other-question" }), false);
		assert.equal(reachedBalloon({ choices: 2 }), false);
		assert.equal(reachedBalloon({ verdict: true }), false);
		assert.equal(reachedBalloon({ timer: false }), false);
		assert.equal(reachedBalloon({ stem: "" }), false);
		assert.equal(reachedBalloon({ world: { state: "right" } }), false);
		assert.equal(
			reachedBalloon({ counter: "Question 5 of 8", world: { steps: "8" } }),
			false,
		);
	});

	it("accepts a counter with the length before the position", () => {
		const counterPattern = "⟦Q⟧ {m} ⟦o⟧ {n}";
		assert.equal(
			reachedBalloon({ counterPattern, counter: "⟦Q⟧ 12 ⟦o⟧ 5" }),
			true,
		);
		assert.equal(
			reachedBalloon({ counterPattern, counter: "⟦Q⟧ 5 ⟦o⟧ 12" }),
			false,
		);
	});

	it("a completed question counter needs two whole-number slots", () => {
		const expectedError = new RegExp(caseMissingPositionLengthQuestionPattern);
		for (const counterPattern of ["Only {n}", "Only {m}", null]) {
			assert.equal(reachedBalloon({ counterPattern, expectedError }), false);
		}
		const address = "cloudballoon/index.html?screen=question";
		assert.equal(
			reachedBalloon({
				address,
				world: { steps: "2" },
				counter: "Question 2 of 2",
			}),
			true,
		);
		assert.equal(
			reachedBalloon({
				address,
				world: { steps: "1" },
				counter: "Question 1 of 1",
			}),
			false,
		);
		assert.equal(
			reachedBalloon({
				address,
				world: { steps: "2.5" },
				counter: "Question 2.5 of 2.5",
			}),
			false,
		);
	});

	it("shows the third question of a default review", () => {
		const address = "cloudballoon/index.html?screen=question";
		assert.equal(
			reachedBalloon({
				address,
				counter: "Question 3 of 8",
				world: { steps: "8" },
			}),
			true,
		);
		assert.equal(
			reachedBalloon({
				address,
				counter: "Question 4 of 8",
				world: { steps: "8" },
			}),
			false,
		);
	});
};

const registerHomeNoticeAreBothPaintedCases = ({ balloonAt }) => {
	it("the home and notice are both painted for a notice review", () => {
		const address = "cloudballoon/index.html?screen=home&notice=progress-lost";
		const world = { state: "home" };
		const elements = {
			"#home button[data-area]": painted,
			".page-notice:popover-open": painted,
		};
		assert.equal(balloonAt(address, { world, elements }), true);
		assert.equal(
			balloonAt(address, {
				world,
				elements: { ...elements, ".page-notice:popover-open": null },
			}),
			false,
		);
		assert.equal(
			balloonAt(address, {
				world,
				elements: { ...elements, "#home button[data-area]": null },
			}),
			false,
		);
		assert.equal(balloonAt(address, { elements }), false);
	});

	it("the no-script example shows its home and the About address opens its own dialog", () => {
		const homeAddress = "cloudballoon/index.html";
		assert.equal(
			balloonAt(`${homeAddress}?screen=home&script=off`, {
				reading: true,
				elements: { "#home": painted },
			}),
			true,
		);
		assert.equal(
			balloonAt(`${homeAddress}?screen=home&script=off`, { reading: true }),
			false,
		);
		assert.equal(
			balloonAt(`${homeAddress}?screen=home&script=off`, {
				reading: true,
				elements: {
					"#home": {
						...painted,
						checkVisibility: (options) => !options?.visibilityProperty,
					},
				},
			}),
			false,
		);
		const elements = {
			"#home button[data-area]": painted,
			"#dialog-about": painted,
		};
		const about = (extra) =>
			balloonAt(`${homeAddress}?screen=home&dialog=about`, {
				world: { state: "home" },
				elements: { ...elements, ...extra },
			});
		assert.equal(about({}), true);
		assert.equal(about({ "#dialog-about": null }), false);
	});

	it("shows the selected setup area, quiz length and time", () => {
		const address =
			"cloudballoon/index.html?screen=setup&area=compute&quiz-length=60&question-time=120";
		const setup = (area, length, time) =>
			balloonAt(address, {
				elements: {
					"#dialog-set": { ...painted, dataset: { area } },
					"#dialog-set input[name=len]:checked": { value: length },
					"#dialog-set input[name=time]:checked": { value: time },
				},
			});
		assert.equal(setup("compute", "60", "120"), true);
		assert.equal(setup("storage", "60", "120"), false);
		assert.equal(setup("compute", "40", "120"), false);
		assert.equal(setup("compute", "60", "60"), false);
	});

	it("shows five right and three missed in the report and eight right on the summit", () => {
		const REVIEW_RIGHT = 5,
			REVIEW_MISSED = 3,
			SUMMIT_RIGHT = 8;
		const reached = (
			state,
			{ right, missed, steps = "8", paintedEnd = true },
		) =>
			balloonAt(
				`cloudballoon/index.html?screen=report${state === "summit" ? "&earlier-answers=all-right" : ""}`,
				{
					world: { state, steps },
					elements: {
						"#end": paintedEnd ? painted : null,
						"#end-heading .e-up": {
							textContent: `${state === "end" ? right : REVIEW_RIGHT} right.`,
						},
						"#summit-heading .e-up": {
							textContent: `${state === "summit" ? right : SUMMIT_RIGHT} right.`,
						},
						"#end .e-miss": { textContent: `${missed} missed.` },
					},
				},
			);
		assert.equal(
			reached("end", { right: REVIEW_RIGHT, missed: REVIEW_MISSED }),
			true,
		);
		assert.equal(reached("summit", { right: SUMMIT_RIGHT, missed: 0 }), true);
		assert.equal(
			reached("end", { right: REVIEW_MISSED, missed: REVIEW_RIGHT }),
			false,
		);
		assert.equal(reached("end", { right: REVIEW_RIGHT, missed: 0 }), false);
		assert.equal(
			reached("end", {
				right: REVIEW_RIGHT,
				missed: REVIEW_MISSED,
				steps: "12",
			}),
			false,
		);
		assert.equal(
			reached("summit", { right: SUMMIT_RIGHT, missed: 0, paintedEnd: false }),
			false,
		);
	});
};

export const registerBalloonStateCases = ({
	reachedBalloon,
	missingPositionLengthQuestionPattern:
		caseMissingPositionLengthQuestionPattern,
	balloonAt,
}) => {
	registerIdentifiesReviewQuestionBothCounterCases({
		reachedBalloon,
		caseMissingPositionLengthQuestionPattern,
	});

	registerHomeNoticeAreBothPaintedCases({ balloonAt });
};
