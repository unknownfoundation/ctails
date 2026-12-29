import assert from "node:assert/strict";

const buildSpaceStartsFreshSittingEitherCases = ({
	caseFreshSittingLength,
	caseStoragePattern,
	caseTimePattern,
}) => [
	[
		"Space starts a fresh sitting from either report",
		async ({ open, page }) => {
			for (const [state, labels, length] of [
				// Start new is the ordinary report's main action.
				["summit", ["Other quizzes", "Start new"], caseFreshSittingLength],
				["end", ["Retry missed", "Start new"], caseFreshSittingLength],
			]) {
				await open(
					`?screen=report&area=storage&question-time=120${state === "summit" ? "&earlier-answers=all-right" : ""}`,
				);
				const actions = await page.read((targetState) => {
					const form = document.querySelector(
						targetState === "end" ? ".end-ordinary" : ".end-summit",
					);

					return [
						...form.querySelectorAll(".question-actions .action-button"),
					].map((button) => button.textContent.trim());
				}, state);
				assert.deepEqual(actions, labels);
				await page.key(" ");
				await page.until(
					(requestedLength) =>
						document
							.querySelector(".is-current .counter")
							?.textContent.includes(`Question 1 of ${requestedLength}`),
					`Space did not start a round of ${length}`,
					length,
				);
				const round = await page.read(() => ({
					title: document.title,
					time: document.querySelector(".is-current .timer-figure").textContent,
				}));
				assert.match(round.title, caseStoragePattern);
				assert.match(round.time, caseTimePattern);
			}
		},
	],
];

const buildSetupKeepsChoicesFailedLoadCases = ({ casePhoneWidth, close }) => [
	[
		"Setup keeps its choices when a failed load makes it stand above Retry",
		async ({ open, page }) => {
			for (const area of ["storage", "cost", "all"]) {
				const snapshots = [];
				for (const load of ["", "&loading=waiting", "&loading=failed"]) {
					await open(`?screen=setup&area=${area}${load}`);
					const state = await page.read(async (phoneWidth) => {
						await document.fonts.ready;

						const dialog = document.querySelector("#dialog-set");
						const start = dialog.querySelector("[data-do=start]");
						const plate = document.querySelector(
							".page-notice[data-kind=error]:popover-open",
						);
						const bounds = dialog.getBoundingClientRect();
						const boxes = [
							dialog,
							...[
								"#dialog-set-heading",
								".set-what",
								".set-time",
								".dialog-sheet-foot",
								".set-load",
							].map((selector) => dialog.querySelector(selector)),
						].map((element) => {
							const { x, y, width, height } = element.getBoundingClientRect();

							return [x, y - bounds.y, width, height];
						});
						const phone = innerWidth <= phoneWidth;

						return {
							status: dialog
								.querySelector(".set-load [role=status]")
								.getAttribute("data-label"),
							canStart: !(start.hidden || start.disabled),
							canRetry: Boolean(plate),
							phone,
							above:
								!plate ||
								(phone ? start.getBoundingClientRect() : bounds).bottom <=
									plate.getBoundingClientRect().top,
							boxes,
							top: bounds.top,
						};
					}, casePhoneWidth);
					const mark = (() => {
						if (load === "&loading=waiting") {
							if (area === "all") {
								return "setup.loadingAll";
							}
							return "setup.loading";
						}
						return null;
					})();
					assert.deepEqual(
						[state.status, state.canStart, state.canRetry],
						[mark, !load, load.endsWith("failed")],
						area + load,
					);
					assert.equal(state.above, true);
					snapshots.push(state);
				}
				const [ready, loading, failed] = snapshots;
				close(
					loading.top,
					ready.top,
					`${area} Setup stays in place while loading`,
				);
				if (failed.phone)
					close(
						failed.top,
						ready.top,
						`${area} Setup stays under the bar with Retry`,
					);
				else
					assert.ok(
						failed.top < ready.top,
						`${area} Setup makes room for the error notice`,
					);
				for (const snapshot of [loading, failed]) {
					const boxes =
						snapshot.phone && snapshot.canRetry
							? snapshot.boxes.slice(0, 2)
							: snapshot.boxes;
					boxes.flat().forEach((dimension, index) => {
						close(
							dimension,
							ready.boxes.flat()[index],
							`${area} Setup geometry coordinate ${index}`,
						);
					});
				}
			}
		},
	],
];

const buildQuestionActionFollowsCardEndCases = ({
	caseLongWrongReason,
	dismissLossBeforeConfirm,
	casePastCard,
	close,
}) => [
	[
		"the question action follows the card end and reaches its right edge",
		async ({ open, page, press }) => {
			for (const state of [
				"screen=question&state=wrong&example=long-wrong-answer",
				"screen=question&state=picked&example=longest-two-answer-question&notice=progress-lost&area=analytics",
				"screen=question&state=picked&example=two-answers",
				"screen=question&state=picked&example=two-answers&answers-picked=1",
			]) {
				await open(`?${state}`);
				if (state.includes("example=long-wrong-answer")) {
					const reasons = await page.read(() =>
						[...document.querySelectorAll(".is-current .choice-say")].map(
							(line) => line.textContent,
						),
					);
					assert.ok(
						reasons.includes(caseLongWrongReason),
						"The long wrong answer shows the long selected reason before measuring",
					);
				}
				if (state.includes("example=longest-two-answer-question")) {
					await dismissLossBeforeConfirm({ page, press });
					await press(".is-current .confirm-two", { scroll: true });
					await page.until(
						() =>
							Boolean(
								document.querySelector(".is-current.is-wrong .choice-say"),
							),
						"confirming the long pair did not reach a wrong verdict",
					);
					// the long verdict scrolls with the page while its action row stays at the foot of the screen
					assert.ok(
						await page.read(() => {
							const reading = document.querySelector(
								".is-current .question-reading",
							);

							return (
								getComputedStyle(reading).overflowY === "visible" &&
								getComputedStyle(
									document.querySelector(".is-current .question-actions"),
								).position === "sticky"
							);
						}),
						"the long verdict remains readable at its viewport",
					);
				}
				const measure = () =>
					page.read(() => {
						const card = document.querySelector(".is-current .card-surface");
						const action = card.querySelector(
							".question-actions > .action-button:not([hidden])",
						);
						const { bottom, right } = action.getBoundingClientRect();

						return {
							gap: card.getBoundingClientRect().bottom - bottom,
							footInset: parseFloat(getComputedStyle(card).paddingBottom),
							rightInset:
								card.querySelector(".choices").getBoundingClientRect().right -
								right,
							divider: getComputedStyle(action.parentElement).borderTopWidth,
							scrollY,
						};
					});
				await page.read(() =>
					document
						.querySelector(".is-current .card-surface")
						.scrollIntoView({ block: "end", behavior: "instant" }),
				);
				const atFoot = await measure();
				await page.read(
					(distance) => window.scrollBy({ top: distance, behavior: "instant" }),
					casePastCard,
				);
				const pastFoot = await measure();
				const expectedDivider = "3px";
				for (const { gap, footInset, rightInset, divider } of [
					atFoot,
					pastFoot,
				]) {
					close(gap, footInset, `${state} action gap at the card foot`);
					close(rightInset, 0, `${state} action aligns with the choices`);
					assert.equal(divider, expectedDivider, state);
				}
			}
		},
	],
];

export const buildBalloonSetupAndQuestionActionCases = ({
	freshSittingLength: caseFreshSittingLength,
	storagePattern: caseStoragePattern,
	timePattern: caseTimePattern,
	phoneWidth: casePhoneWidth,
	close,
	longWrongReason: caseLongWrongReason,
	dismissLossBeforeConfirm,
	pastCard: casePastCard,
}) => [
	...buildSpaceStartsFreshSittingEitherCases({
		caseFreshSittingLength,
		caseStoragePattern,
		caseTimePattern,
	}),
	...buildSetupKeepsChoicesFailedLoadCases({ casePhoneWidth, close }),
	...buildQuestionActionFollowsCardEndCases({
		caseLongWrongReason,
		dismissLossBeforeConfirm,
		casePastCard,
		close,
	}),
];
