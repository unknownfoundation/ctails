import { dispatchMousePress } from "../../shared/support/dispatch-mouse-press.mjs";
import assert from "node:assert/strict";
import { reachConfirmWithNotice } from "./verdict-links.mjs";
import {
	reselectPick,
	dragChoiceThenClick,
} from "./balloon-answer-actions.mjs";

const buildPressingSunOpensRaysAloneCases = () => [
	...[
		["pressing the sun opens its rays alone", ".sun", "rays-turn"],
		[
			"pressing the masthead lifts its own aerostat alone",
			".masthead-large .masthead-logo",
			"masthead-again",
		],
		[
			"pressing the score aerostat lights its burner alone",
			".flyer .aerostat",
			"flame",
		],
	].map(([name, target, expected]) => [
		name,
		async ({ open, page, tab }) => {
			await open("?screen=home");
			await page.until(
				() =>
					!document
						.querySelector(".masthead-aerostat")
						.getAnimations()
						.some((animation) => animation.playState === "running"),
				"The masthead entrance did not end",
			);
			const point = await page.read((selector) => {
				const { left, top, width, height } = document
					.querySelector(selector)
					.getBoundingClientRect();
				const x = left + width / 2,
					y = top + height / 2;
				const hit = document.elementFromPoint(x, y);
				return hit && !hit.closest("button, a, input, label") ? { x, y } : null;
			}, target);
			assert.ok(point, `${target} has a pointer target clear of the controls`);
			await dispatchMousePress(tab, point);
			const replays = await page.read(() =>
				document
					.getAnimations()
					.map((animation) => animation.animationName)
					.filter((matchedName) =>
						["rays-turn", "masthead-again", "flame"].includes(matchedName),
					),
			);
			assert.deepEqual(replays, [expected]);
		},
	]),
	[
		"a result link follows the browser’s activation without a timer",
		async ({ open, page }) => {
			await open("?screen=report&earlier-answers=all-right");
			const prevented = await page.read(() => {
				let wasPrevented;
				window.addEventListener(
					"click",
					(event) => {
						wasPrevented = event.defaultPrevented;
						event.preventDefault();
					},
					{ once: true },
				);
				const link = document.createElement("a");
				link.className = "action-button";
				link.href = "#home";
				document.querySelector("main").append(link);
				link.click();
				link.remove();
				return wasPrevented;
			});
			assert.equal(
				prevented,
				false,
				"the sound must leave the link’s native navigation in place",
			);
		},
	],
	[
		"Stay preserves the question",
		async ({ open, press, page }) => {
			await open("?screen=question&dialog=leave");
			await press("#dialog-leave [data-do=stay]");
			await page.until(
				() =>
					!document.querySelector("#dialog-leave").open &&
					document.activeElement.matches(".masthead-small a") &&
					document.querySelector(".world").dataset.state === "question",
				"Stay must keep the question and restore focus",
			);
		},
	],
];

const buildStartOpensSelectedLengthCases = ({ caseTimerWarningSeconds }) => [
	[
		"Start opens the selected length",
		async ({ open, press, page }) => {
			await open("?screen=setup&area=compute&quiz-length=60");
			await press("#dialog-set [data-do=start]");
			await page.until(
				() =>
					document
						.querySelector(".question.is-current .counter")
						?.textContent.includes("Question 1 of 60"),
				"Start must open the selected quiz length",
			);
		},
	],
	...[
		"?screen=question&state=picked&example=longest-two-answers",
		"?screen=question&state=picked&example=longest-two-answer-question&notice=progress-lost&area=analytics",
		"?screen=question&example=longest-answer",
		"?screen=question&example=longest-question",
	].map((address) => {
		const reselect =
			address === "?screen=question&state=picked&example=longest-two-answers";
		const drag = address === "?screen=question&example=longest-answer";
		const title = (() => {
			if (reselect) {
				return "reselection puts the removed pick second before the longest-pair submission";
			}
			if (drag) {
				return "dragging choice text leaves it unanswered until a click";
			}
			return `Submit ${address}`;
		})();
		return [
			title,
			async ({ open, press, page, tab }) => {
				if (reselect) await reselectPick({ open, press, page });
				await open(address);
				const params = new URLSearchParams(address);
				if (params.get("notice") === "progress-lost")
					await reachConfirmWithNotice(page);
				const pair = params.get("state") === "picked";
				if (drag) await dragChoiceThenClick({ page, tab });
				else
					await press(
						pair
							? ".question.is-current .confirm-two"
							: ".question.is-current .choice",
						{ scroll: !pair },
					);
				await page.until(
					() =>
						document
							.querySelector(".question.is-current")
							?.classList.contains("has-verdict"),
					"the reachable answer action must show a verdict",
				);
			},
		];
	}),
	[
		"Warnings retain the timer layout",
		async ({ open, page }) => {
			const clockLayout = () =>
				page.read(() => ({
					digits: document
						.querySelector(".timer-figure")
						.getBoundingClientRect().right,
					stem: document.querySelector(".stem").getBoundingClientRect().top,
				}));
			await open("?screen=question&question-time=120");
			const ordinary = await clockLayout();
			for (const signal of caseTimerWarningSeconds) {
				await open(`?screen=question&question-time=120&seconds-left=${signal}`);
				const warning = await clockLayout();
				if (
					Math.abs(ordinary.digits - warning.digits) > 1 ||
					Math.abs(ordinary.stem - warning.stem) > 1
				) {
					throw new Error(
						`${signal} seconds changed the digit or stem position`,
					);
				}
			}
		},
	],
];

const buildBarRunsDownThroughTransitionCases = ({ caseBarSampleShares }) => [
	[
		"The bar runs down through its transition",
		async ({ open, press, page }) => {
			await open("?screen=setup&area=storage&question-time=120");
			await press("#dialog-set [data-do=start]");
			await page.until(
				() => document.querySelector(".question.is-current .bar-fill") !== null,
				"Start must open a question with its bar",
			);
			const samples = await page.read((shares) => {
				const fill = document.querySelector(".timer .bar-fill");
				const progress = fill
					.getAnimations()
					.find((animation) => animation instanceof CSSTransition);
				if (!progress)
					throw new Error("the running clock has no bar transition");
				const duration = progress.effect.getComputedTiming().duration;
				progress.pause();
				return shares.map((share) => {
					progress.currentTime = share * duration;
					return fill.getBoundingClientRect().width;
				});
			}, caseBarSampleShares);
			const [start, middle, end] = samples;
			if (
				!(
					start > middle &&
					middle > end &&
					end <= 1 &&
					Math.abs(middle - start / 2) <= 1
				)
			) {
				throw new Error(
					`the bar did not run down evenly to zero: ${samples.join(", ")}`,
				);
			}
		},
	],
	[
		"The same score climbs less in a longer quiz",
		async ({ open, page }) => {
			const position = () =>
				page.read(() => {
					const { h, steps } = document.querySelector(".world").dataset;
					return {
						h,
						steps,
						top: document.querySelector(".flyer").getBoundingClientRect().top,
					};
				});
			await open("?screen=question&earlier-answers=all-right");
			const short = await position();
			await open("?screen=question&earlier-answers=all-right&quiz-length=12");
			const long = await position();
			if (
				Number(short.h) <= 0 ||
				short.h !== long.h ||
				Number(short.steps) >= Number(long.steps) ||
				short.top >= long.top
			) {
				throw new Error("the longer quiz must climb less for the same score");
			}
		},
	],
];

export const buildBalloonArtworkAndClockCases = ({
	timerWarningSeconds: caseTimerWarningSeconds,
	barSampleShares: caseBarSampleShares,
}) => [
	...buildPressingSunOpensRaysAloneCases(),
	...buildStartOpensSelectedLengthCases({ caseTimerWarningSeconds }),
	...buildBarRunsDownThroughTransitionCases({ caseBarSampleShares }),
];
