import { assertVerdictEvidence } from "./verdict-evidence.mjs";
import assert from "node:assert/strict";

const buildRecordedVerdictStatementsSitBelowCases = ({
	caseVerdictReasons,
}) => [
	[
		"the recorded verdict statements sit below their own choices",
		async ({ open, page }) => {
			if (process.env.CTALES_PLAYWRIGHT)
				await assertVerdictEvidence(async (query, measure) => {
					await open(`?${query}`);
					return page.read(measure);
				});
			for (const [state, question, reasons] of caseVerdictReasons) {
				await open(`?${state}`);
				const paragraphs = await page.read(() =>
					[
						...document.querySelectorAll(
							".is-current .choice + .choice-explanation > .choice-say",
						),
					].map((line) => [
						line.dataset.field,
						line.textContent,
						line.checkVisibility(),
					]),
				);
				for (const [index, statement] of reasons) {
					assert.ok(
						paragraphs.some(
							([field, text, visible]) =>
								visible &&
								field ===
									`cloudballoon/groups/${question}.choices[${index}].statement.text` &&
								text === statement,
						),
						`${state}: ${statement}`,
					);
				}
			}
		},
	],
	[
		"the paired services keep their own evidence with one Search the web last",
		async ({ open, page }) => {
			await open("?screen=question&state=right&example=paired-services");

			const evidence = await page.read(() => {
				const links = [
					...document.querySelectorAll(
						".is-current .choice[data-state=right] ~ .choice-explanation .source-link",
					),
				];

				return links.map((link) => [
					link.closest("li").querySelector(".choice").dataset.state,
					link.textContent.trim(),
				]);
			});

			assert.deepEqual(evidence, [
				["right", "Amazon OpenSearch Service"],
				["right", "AWS page"],
				["right", "Amazon Redshift"],
				["right", "AWS page"],
				["right", "Search the web"],
			]);
		},
	],
	[
		"two right components each cite their shared AWS page",
		async ({ open, page }) => {
			await open("?screen=question&state=right&example=paired-evidence");

			const links = await page.read(() =>
				[
					...document.querySelectorAll(
						".is-current .choice[data-state=right] ~ .choice-explanation a.source-link",
					),
				]
					.filter(
						(link) => new URL(link.href).hostname === "docs.aws.amazon.com",
					)
					.map((link) => link.href),
			);
			const pageAddress =
				"https://docs.aws.amazon.com/batch/latest/userguide/batch_components.html";

			assert.deepEqual(links, [pageAddress, pageAddress]);
		},
	],
];

const buildSecondPickChangesMarksWithoutCases = () => [
	[
		"a second pick changes marks without adding words to choices",
		async ({ open, page, press }) => {
			await open(
				"?screen=question&state=picked&example=two-answers&answers-picked=1",
			);

			const choices = () =>
				page.read(() =>
					[...document.querySelectorAll(".is-current .choice")].map(
						(button) => ({
							text: button.innerText.trim(),
							picked: button.getAttribute("aria-checked") === "true",
							capped: button.disabled,
						}),
					),
				);
			const initial = await choices();
			const unpicked = initial.findIndex((choice) => !choice.picked);
			const picked = initial.findIndex((choice) => choice.picked);
			const choiceAt = (index) =>
				`.is-current .choices > li:nth-child(${index + 1}) .choice`;

			await press(choiceAt(unpicked), { scroll: true });

			const full = await choices();

			assert.equal(full.filter((choice) => choice.picked).length, 2);
			assert.equal(full.filter((choice) => choice.capped).length, 2);
			await press(choiceAt(picked), { scroll: true });

			const one = await choices();

			assert.equal(one.filter((choice) => choice.capped).length, 0);
			await press(choiceAt(unpicked), { scroll: true });

			const empty = await choices();

			assert.equal(empty.filter((choice) => choice.picked).length, 0);
			for (const view of [initial, full, one])
				assert.deepEqual(
					view.map((choice) => choice.text),
					empty.map((choice) => choice.text),
				);
		},
	],
	[
		"missed rows use window ground and a hairline until opened",
		async ({ open, page, press }) => {
			await open("?screen=report");

			const rows = () =>
				page.read(() => {
					const card = document.querySelector(".end-card");

					return [...card.querySelectorAll(".missed > li")].map((row) => {
						const style = getComputedStyle(row);

						return [
							row.firstElementChild.open,
							style.backgroundColor,
							style.borderTopWidth,
						];
					});
				});
			const transparent = "rgba(0, 0, 0, 0)",
				blue = "rgb(214, 231, 247)";
			const first = ".missed > li:nth-child(1) summary",
				second = ".missed > li:nth-child(2) summary";

			assert.deepEqual((await rows())[0], [false, transparent, "1px"]);
			await press(first, { scroll: true });
			assert.deepEqual((await rows()).slice(0, 2), [
				[true, blue, "1px"],
				[false, transparent, "1px"],
			]);
			await press(second, { scroll: true });
			assert.deepEqual((await rows()).slice(0, 2), [
				[true, blue, "1px"],
				[true, blue, "1px"],
			]);
			await press(first, { scroll: true });
			assert.deepEqual((await rows())[0], [false, transparent, "1px"]);
		},
	],
];

export const buildBalloonVerdictEvidenceCases = ({
	verdictReasons: caseVerdictReasons,
}) => [
	...buildRecordedVerdictStatementsSitBelowCases({ caseVerdictReasons }),
	...buildSecondPickChangesMarksWithoutCases(),
	[
		"a missed detail reads pick then correct answer without retired labels or bold picks",
		async ({ open, page, press }) => {
			await open("?screen=report");
			await page.read(() =>
				document
					.querySelector(".missed > li:first-child summary")
					.scrollIntoView({ block: "center" }),
			);
			await press(".missed > li:first-child summary");
			assert.deepEqual(
				await page
					.read(() => {
						const detail = document.querySelector(".missed details[open]");
						const pick = detail.querySelector(".missed-pick");

						return [
							pick.innerText,
							getComputedStyle(pick.querySelector("[data-field]")).fontWeight,
							Boolean(detail.querySelector(".mi-answer")),
							Boolean(detail.querySelector(".missed-correct .source-link")),
						];
					})
					.then(([pick, ...rest]) => [pick.startsWith("S3 Standard"), ...rest]),
				[true, "400", false, true],
			);
		},
	],
];
