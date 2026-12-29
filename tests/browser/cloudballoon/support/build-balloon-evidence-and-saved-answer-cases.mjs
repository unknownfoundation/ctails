import { findScriptAddress } from "../../../../scripts/shared/delivery/script-addresses.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
	readSourceTargets,
	SOURCE_EDGE_SAMPLE,
} from "../../shared/support/addresses/source-targets.mjs";

const buildStartNewKeepsQuizSettingsCases = ({
	casePartScriptPattern,
	caseStoragePattern,
}) => [
	[
		"Start new keeps the quiz settings and main menu topics open setup",
		async ({ open, press, page, url }) => {
			const previous = [
				"amazon-s3-access-point-policy",
				"amazon-s3-automatic-storage-tier",
				"amazon-s3-bucket-event-destination",
				"amazon-s3-bucket-policy-scope",
				"amazon-s3-distant-upload",
				"amazon-s3-general-purpose-bucket-names",
				"amazon-s3-glacier-flexible-restore",
				"amazon-s3-lifecycle-actions",
			];
			const partScript = readFileSync(
				findScriptAddress(new URL("parts/storage.js", url)),
				"utf8",
			);
			const part = JSON.parse(
				gunzipSync(
					Buffer.from(partScript.match(casePartScriptPattern)[1], "base64"),
				),
			);
			const earlier = part.questions
				.map((question) => question.id)
				.filter((id) => !previous.includes(id));
			await open("?screen=report&area=storage&question-time=120", {
				"cloudballoon.answered.storage": {
					v: 2,
					fingerprint: "previous",
					ids: earlier,
				},
			});
			assert.deepEqual(
				await page.read(() =>
					[...document.querySelectorAll(".missed [data-question]")].map(
						(row) => row.dataset.question,
					),
				),
				[
					"amazon-s3-automatic-storage-tier",
					"amazon-s3-distant-upload",
					"amazon-s3-glacier-flexible-restore",
				],
			);
			assert.equal(
				await page.read(() =>
					document.querySelector(".end-ordinary .again").textContent.trim(),
				),
				"Start new",
			);
			await press(".end-ordinary .again", { scroll: true });
			await page.until(
				() =>
					document
						.querySelector(".question.is-current .counter")
						?.textContent.includes("Question 1 of 8") &&
					/^(?:1:59|2:00)$/.test(
						document.querySelector(".question.is-current .timer-figure")
							?.textContent ?? "",
					) &&
					!document.querySelector("#dialog-set").open,
				"Start new did not begin the same length and time at question one",
			);
			const restart = await page.read(() => ({
				title: document.title,
				question: document.querySelector(".question.is-current").dataset
					.question,
			}));
			assert.match(restart.title, caseStoragePattern);
			assert.ok(
				earlier.includes(restart.question),
				"Start new drew a question from Storage outside the previous sitting",
			);
			await open("?screen=home");
			await press('.quiz-row[data-area="storage"]', { scroll: true });
			await page.until(
				() => document.querySelector("#dialog-set").open,
				"A topic did not open setup",
			);
		},
	],
];

const buildMissedAnswersOpenIndependentlyPointerCases = () => [
	[
		"missed answers open independently by pointer and keyboard and keep open when a source is used",
		async ({ open, page }) => {
			await open("?screen=report");
			const first = ".missed > li:nth-child(1) summary";
			const second = ".missed > li:nth-child(2) summary";
			const source = ".missed > li:nth-child(1) details .source-link";
			const folds = () =>
				page.read(() =>
					[...document.querySelectorAll(".missed details")]
						.slice(0, 2)
						.map((row) => row.open),
				);
			const pointer = async (selector) => {
				await page.read(
					(targetSelector) =>
						document
							.querySelector(targetSelector)
							.scrollIntoView({ block: "center", behavior: "instant" }),
					selector,
				);
				await page.pointer(selector);
			};
			assert.deepEqual(await folds(), [false, false]);
			await pointer(first);
			assert.deepEqual(await folds(), [true, false]);
			await page.read(
				(selector) => document.querySelector(selector).focus(),
				second,
			);
			await page.key("Enter");
			assert.deepEqual(await folds(), [true, true]);
			await page.read(
				(selector) =>
					document.querySelector(selector).addEventListener(
						"click",
						(event) => {
							event.preventDefault();
							document.documentElement.dataset.sourceActivated = String(
								event.isTrusted,
							);
						},
						{ once: true },
					),
				source,
			);
			await pointer(source);
			assert.equal(
				await page.read(() => document.documentElement.dataset.sourceActivated),
				"true",
			);
			assert.deepEqual(await folds(), [true, true]);
		},
	],
];

const buildVerdictsKeepJudgmentMarksExplainCases = () => [
	[
		"verdicts keep judgment marks and explain each choice",
		async ({ open, page }) => {
			await open("?screen=question&state=wrong&example=long-wrong-answer");
			assert.deepEqual(
				await page
					.read(() => ({
						extra: document.querySelectorAll(
							".question.is-current .verdict-explanation:not([hidden])",
						).length,
						marks: [
							...document.querySelectorAll(
								".question.is-current .choice .choice-sign use",
							),
						]
							.filter(
								(sign) =>
									getComputedStyle(sign).display !== "none" &&
									getComputedStyle(sign.closest("svg")).display !== "none",
							)
							.map((sign) => [
								sign.closest(".choice").dataset.state,
								sign.getAttribute("href"),
							]),
						names: [
							...document.querySelectorAll(
								'.question.is-current .choice .visually-hidden[data-label^="verdict."]',
							),
						].map((mark) => mark.textContent),
						icons: document.querySelectorAll(
							".question.is-current .choice .service-icon",
						).length,
						explanations: document.querySelectorAll(
							".question.is-current [data-explanation]",
						).length,
					}))
					.then(({ explanations, ...rest }) => {
						assert.ok(explanations > 0);
						return rest;
					}),
				{
					extra: 0,
					marks: [
						["answer", "#choice-right"],
						["wrong", "#choice-wrong"],
					],
					names: ["Right", "Wrong"],
					icons: 0,
				},
			);
		},
	],
];

export const buildBalloonEvidenceAndSavedAnswerCases = ({
	partScriptPattern: casePartScriptPattern,
	storagePattern: caseStoragePattern,
}) => [
	[
		"the evidence verdict gives Search the web and both source chips 44 px targets",
		async ({ open, page }) => {
			await open("?screen=question&state=wrong&example=evidence");
			const verdict =
				".is-current [data-explanation] .source-links:has(> [data-web-search]) > .source-link";
			const targets = await page.read(
				readSourceTargets,
				verdict,
				SOURCE_EDGE_SAMPLE,
			);

			assert.deepEqual(
				targets.map(({ label, hits }) => ({ label, hits })),
				["Cloud Soup", "AWS page", "Search the web"].map((label) => ({
					label,
					hits: [label, label, label],
				})),
			);
		},
	],
	...buildStartNewKeepsQuizSettingsCases({
		casePartScriptPattern,
		caseStoragePattern,
	}),
	...buildMissedAnswersOpenIndependentlyPointerCases(),
	...buildVerdictsKeepJudgmentMarksExplainCases(),
];
