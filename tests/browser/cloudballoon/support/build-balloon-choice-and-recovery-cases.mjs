import { REPORT_FOLDERS } from "../../../../scripts/shared/config/report-folders.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildReportRun } from "../../../../scripts/shared/repository/report-run.mjs";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { readPixelsOfFirstRow } from "./read-first-row-pixels.mjs";
import {
	checkReviewHistory,
	checkRedeployedAnswers,
	refuseSavedAnswers,
} from "./balloon-answer-actions.mjs";

const buildNextAdvancesTimeoutCases = () => [
	[
		"Next advances a timeout",
		async ({ open, press, page }) => {
			await open("?screen=question&state=time-up");
			await press(".question.is-current .next", { scroll: true });
			await page.until(
				() =>
					document
						.querySelector(".question.is-current .counter")
						?.textContent.includes("Question 4"),
				"Next must open the question after a timeout",
			);
		},
	],
	[
		"the list reopens and drawn or answered reviews keep the live history",
		async ({ open, press, page, url }) => {
			await open("?screen=report&earlier-answers=all-right");
			await press(".end-summit .other-quizzes", { scroll: true });
			await page.until(
				() => document.querySelector(".world").dataset.state === "home",
				"Other quizzes must return to the quiz list",
			);
			await checkReviewHistory({ open, press, page, url });
		},
	],
	[
		"N2 and N5 saved answers migrate across builds and unusable records show one loss dialog",
		checkRedeployedAnswers,
	],
	[
		"a refused store shows one quiet line while the quiz stays reachable",
		async ({ open, press, page }) => {
			await open("?screen=home");
			await page.read(refuseSavedAnswers, false);
			const status = await page.read(() => {
				const plate = document.querySelector(".page-notice:popover-open");
				return {
					shown: plate.checkVisibility(),
					height: plate.getBoundingClientRect().height,
					words: plate.querySelector(".notice-words").textContent,
					modal: Boolean(document.querySelector("dialog:modal")),
				};
			});
			assert.equal(status.shown, true);
			assert.ok(status.height > 0);
			assert.equal(
				status.words,
				"This browser won’t keep the questions you answered right, so each visit starts over.",
			);
			assert.equal(status.modal, false);
			await press(".quiz-row[data-area=storage]", { scroll: true });
			await page.until(
				() => document.querySelector("#dialog-set").open,
				"Storage setup opens while saving is unavailable",
			);
		},
	],
	[
		"Got it returns focus to the quiz row that had it",
		async ({ open, press, page }) => {
			await open("?screen=home");
			await page.read(refuseSavedAnswers, true);
			await press("[data-notice-acknowledge]");
			await page.until(
				() =>
					!document.querySelector(".page-notice:popover-open") &&
					document.activeElement.matches(".quiz-row"),
				"the notice action must dismiss the notice and return focus",
			);
		},
	],
];

const buildCaptureVerdictReviewSourceRegionsCases = ({
	wholeBalloonControl,
}) => [
	[
		"Capture verdict and review source regions",
		async ({ open, page, tab, width }) => {
			const folder = buildReportRun(ROOT, REPORT_FOLDERS.frames, {
				label: `cloudballoon-source-${width}`,
				startedAt: new Date(),
				pid: process.pid,
			});
			for (const [query, selector] of [
				[
					"screen=question&state=wrong&example=evidence",
					".is-current [data-explanation]",
				],
				[
					"screen=question&state=right&example=paired-evidence",
					".is-current [data-explanation]",
				],
				[
					"screen=question&state=right&example=paired-services",
					".is-current [data-explanation]",
				],
				[
					"screen=question&state=right&example=sources",
					".is-current [data-explanation]",
				],
				["screen=report", ".missed [data-explanation]"],
			]) {
				const name = new URLSearchParams(query).get("example") ?? "end";
				await open(`?${query}`);
				if (query === "screen=report")
					await page.read(() => {
						for (const row of document.querySelectorAll(".missed details"))
							row.open = true;
					});
				const count = await page.read(
					(target) => document.querySelectorAll(target).length,
					selector,
				);
				if (!count) throw new Error(`${name} has no source regions`);
				for (let index = 0; index < count; index++) {
					const visible = await page.read(
						async (target, targetIndex, measure) => {
							const row = document.querySelectorAll(target)[targetIndex];
							row.scrollIntoView({ block: "center" });
							await new Promise((resolve) => requestAnimationFrame(resolve));
							const chips = [...row.querySelectorAll(".source-link")];
							const sources = chips.filter(
								(chip) => !chip.hasAttribute("data-web-search"),
							);
							return sources.length <= 2 && chips.every(measure);
						},
						selector,
						index,
						wholeBalloonControl,
					);
					if (!visible)
						throw new Error(`${name} source region ${index + 1} is cut`);
					writeFileSync(
						join(folder, `${name}-${index + 1}.png`),
						await tab.captureFrame(),
					);
				}
			}
			process.stdout.write(`Balloon source frames: ${folder}\n`);
		},
	],
];

export const buildBalloonChoiceAndRecoveryCases = ({
	phoneViewWidth: casePhoneViewWidth,
	edgeProbe: caseEdgeProbe,
	visibleDifference: caseVisibleDifference,
	wholeBalloonControl,
}) => [
	[
		"Every row of a choice paints from the same left edge to the same right edge in every state",
		async ({ open, page, tab }) => {
			const { width, height } = await page.read(() => ({
				width: window.innerWidth,
				height: window.innerHeight,
			}));
			const frameOf = (tall) =>
				tab.send("Emulation.setDeviceMetricsOverride", {
					width,
					height: tall,
					deviceScaleFactor: 1,
					mobile: width <= casePhoneViewWidth,
				});
			const settle = () =>
				page.read(
					() =>
						new Promise((resolve) =>
							requestAnimationFrame(() => requestAnimationFrame(resolve)),
						),
				);
			try {
				// untouched, picked and capped, right with the others locked, wrong with the right answer shown
				for (const state of [
					"?screen=question",
					"?screen=question&state=picked&example=two-answers",
					"?screen=question&state=right",
					"?screen=question&state=wrong",
				]) {
					await open(state);
					// the whole page in view, so every row stands on one frame
					await frameOf(
						await page.read(() => document.scrollingElement.scrollHeight),
					);
					await settle();
					const list = await page.read(() => {
						const { left, right } = document
							.querySelector(".question.is-current .choices")
							.getBoundingClientRect();
						return {
							left,
							right,
							rows: [
								...document.querySelectorAll(".question.is-current .choice"),
							].map((choice) => {
								const face = choice
									.querySelector(".choice-face")
									.getBoundingClientRect();
								return {
									state: choice.dataset.state,
									middle: Math.floor((face.top + face.bottom) / 2),
								};
							}),
						};
					});
					for (const [
						index,
						{ state: rowState, middle },
					] of list.rows.entries()) {
						// the line across the middle of the row, where a rounded corner's rim cannot stand for its edge
						const shot = await tab.captureFrame({
							clip: { x: 0, y: middle, width, height: 1, scale: 1 },
						});
						const pixels = readPixelsOfFirstRow(shot);
						const card = pixels[Math.round(list.left) - caseEdgeProbe];
						const painted = pixels.map(
							(pixel, at) =>
								at >= list.left - caseEdgeProbe &&
								at < list.right + caseEdgeProbe &&
								pixel.some(
									(channel, which) =>
										Math.abs(channel - card[which]) > caseVisibleDifference,
								),
						);
						const [first, last] = [
							painted.indexOf(true),
							painted.lastIndexOf(true),
						];
						if (
							first < 0 ||
							Math.abs(first - list.left) > 1 ||
							Math.abs(last + 1 - list.right) > 1
						) {
							throw new Error(
								state +
									" row " +
									(index + 1) +
									" (" +
									rowState +
									") paints from " +
									first +
									" to " +
									(last + 1) +
									" where the choices stand from " +
									list.left +
									" to " +
									list.right,
							);
						}
					}
				}
			} finally {
				await frameOf(height);
			}
		},
	],
	...buildNextAdvancesTimeoutCases(),
	...buildCaptureVerdictReviewSourceRegionsCases({ wholeBalloonControl }),
];
