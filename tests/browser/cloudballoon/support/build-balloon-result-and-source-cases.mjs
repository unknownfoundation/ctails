import { balloonWindowActions } from "./balloon-window-actions.mjs";
import assert from "node:assert/strict";

const buildBothFinishFlagsUseApprovedCases = ({
	casePhoneWidth,
	caseFinishFlag,
	close,
}) => [
	[
		"both finish flags use the approved proportions and stand halfway up the sky",
		async ({ open, page, width }) => {
			for (const state of [
				"screen=report",
				"screen=report&earlier-answers=all-right",
			]) {
				await open(`?${state}`);
				const [cloudWidth, poleHeight, base, half, clearsSun, aerostatClear] =
					await page.read(() => {
						const rect = (selector) =>
							document.querySelector(selector).getBoundingClientRect();
						const cloud = rect(".flag-cloud"),
							pole = rect(".flag-pole"),
							sky = rect(".sky"),
							sun = rect(".sun"),
							cloth = rect(".flag-cloth");
						const clears = (box) =>
							box.right <= sun.left ||
							box.left >= sun.right ||
							box.top >= sun.bottom ||
							box.bottom <= sun.top;

						return [
							cloud.width,
							pole.height,
							sky.bottom - cloud.bottom,
							sky.height / 2,
							[cloud, pole, cloth].every(clears),
							rect(".lift").bottom <= sky.top,
						];
					});
				const flag =
					width === casePhoneWidth
						? caseFinishFlag.phone
						: caseFinishFlag.desktop;
				close(cloudWidth, flag.cloud, `${state} cloud width`);
				close(poleHeight, flag.pole, `${state} pole height`);
				close(base, half, `${state} cloud base above the foot of the sky`);
				assert.ok(clearsSun, `${state} flag clears the sun`);
				assert.ok(aerostatClear, `${state} aerostat has left the sky`);
			}
		},
	],
];

const buildSameFrameSurroundsServiceLetterCases = ({
	caseServiceFrame,
	caseQuietGround,
	caseServiceArt,
	close,
}) => [
	[
		"the same 24-in-32 frame surrounds each service and letter tile",
		async ({ open, page }) => {
			for (const [state, selector, artwork] of [
				[
					"screen=home",
					'#home .quiz-row[data-area="storage"]',
					["img", "img", "img"],
				],
				["screen=setup&area=cost", "#dialog-set", ["img"]],
				[
					"screen=setup&area=business-applications",
					"#dialog-set",
					["img", "img"],
				],
			]) {
				await open(`?${state}`);
				const frames = await page.read(
					(targetSelector) =>
						[
							...document.querySelectorAll(`${targetSelector} .service-icon`),
						].map((frame) =>
							[...frame.children].map((child) =>
								child.localName === "img" && !child.naturalWidth
									? "unloaded img"
									: child.localName,
							),
						),
					selector,
				);
				assert.deepEqual(
					frames,
					artwork.map((kind) => [kind]),
					`${state} frame artwork at ${selector}`,
				);
				const sizes = await page.read(
					(targetSelector) =>
						[
							...document.querySelectorAll(`${targetSelector} .service-icon`),
						].map((frame) => {
							const art = frame.querySelector(":scope > img, :scope > svg");
							const style = getComputedStyle(frame);

							return [
								frame.offsetWidth,
								frame.offsetHeight,
								style.borderRadius,
								style.backgroundColor,
								art.getBoundingClientRect().width,
								art.getBoundingClientRect().height,
								getComputedStyle(art).filter,
								getComputedStyle(art).borderRadius,
							];
						}),
					selector,
				);
				for (const frame of sizes)
					assert.deepEqual(
						frame,
						[
							caseServiceFrame,
							caseServiceFrame,
							"6px",
							caseQuietGround,
							caseServiceArt,
							caseServiceArt,
							"none",
							"0px",
						],
						state,
					);
				if (state === "home")
					assert.deepEqual(
						await page.read(() =>
							[...document.querySelectorAll(".quiz-row")]
								.filter((row) => {
									const iconEdge = Math.max(
										...[
											...row.querySelectorAll(".quiz-icons > .service-icon"),
										].map((frame) => frame.getBoundingClientRect().right),
									);
									const words = row
										.querySelector(".quiz-text")
										.getBoundingClientRect();
									const name = row.querySelector(".quiz-name");
									const range = document.createRange();

									range.selectNodeContents(name);

									const lines = [...range.getClientRects()].map(
										(line) => line.width,
									);

									return (
										iconEdge > words.left ||
										(!/\s/.test(name.textContent) && lines.length > 1)
									);
								})
								.map((row) => row.dataset.area),
						),
						[],
						"home icons clear the centred words",
					);
			}
		},
	],
	...balloonWindowActions(close),
];

const buildServiceChipsPaintTheirSelectionCases = ({
	selectLinkText,
	expectSelectionPaint,
	caseSourceChipHeight,
	checkBalloonVerdictLinks,
	measureBalloonVerdictLinks,
	caseQuietGround,
}) => [
	[
		"service chips paint their selection and verdict links stay within the explanation",
		async ({ open, page, rowHasColour, width }) => {
			await open("?screen=question&state=right&example=paired-services");
			for (const name of ["Amazon Redshift", "Amazon OpenSearch Service"]) {
				const { selected, lines } = await selectLinkText(
					page,
					".is-current .source-link",
					name,
				);
				assert.equal(selected, name);
				assert.equal(lines.length, 1, name);
				await expectSelectionPaint(rowHasColour, lines, name);
			}

			const shortLinks = await page.read(() =>
				[
					...document.querySelectorAll(
						".is-current .choice[data-state=right] ~ .choice-explanation .source-link",
					),
				].flatMap((link) => {
					const label = link.textContent.trim();

					return label === "AWS page" || label === "Search the web"
						? [[label, link.getBoundingClientRect().height]]
						: [];
				}),
			);

			assert.deepEqual(
				shortLinks,
				["AWS page", "AWS page", "Search the web"].map((matchedName) => [
					matchedName,
					caseSourceChipHeight,
				]),
			);
			await open("?screen=question&state=wrong&example=evidence");
			checkBalloonVerdictLinks(
				await page.read(measureBalloonVerdictLinks),
				width,
			);
			await open("?screen=home&dialog=about");

			const name = "Atkinson Hyperlegible font";
			const { selected, lines } = await selectLinkText(
				page,
				"#dialog-about a:not(.source-link)",
				name,
			);

			assert.equal(selected, name);
			assert.ok(
				lines.length >= 1 && lines.length <= 2,
				`${name} remains readable as an inline link`,
			);
			await expectSelectionPaint(rowHasColour, lines, name);
		},
	],
	[
		"Space on the Quiet Retry restores ready Setup",
		async ({ open, page }) => {
			await open("?screen=setup&area=cost&loading=failed");

			const faces = await page.read(() =>
				["#dialog-set [data-do=back] > span", "[data-notice-retry] > span"].map(
					(selector) =>
						getComputedStyle(document.querySelector(selector)).backgroundColor,
				),
			);

			assert.deepEqual(faces, [caseQuietGround, caseQuietGround]);
			await page.read(() =>
				document.querySelector("[data-notice-retry]").focus(),
			);
			await page.key(" ");
			await page.until(() => {
				const setup = document.querySelector("#dialog-set");
				const start = setup.querySelector("[data-do=start]");

				return (
					setup.open &&
					setup.dataset.area === "cost" &&
					!start.hidden &&
					!start.disabled
				);
			}, "Retry did not return Cost Setup to ready");
			assert.deepEqual(
				await page.read(() => {
					const status = document.querySelector("#dialog-set [role=status]");

					return [
						status.textContent,
						status.getAttribute("data-label"),
						status.getAttribute("data-label-fill"),
					];
				}),
				["", null, null],
			);
		},
	],
];

export const buildBalloonResultAndSourceCases = ({
	phoneWidth: casePhoneWidth,
	finishFlag: caseFinishFlag,
	close,
	serviceFrame: caseServiceFrame,
	quietGround: caseQuietGround,
	serviceArt: caseServiceArt,
	selectLinkText,
	expectSelectionPaint,
	sourceChipHeight: caseSourceChipHeight,
	checkBalloonVerdictLinks,
	measureBalloonVerdictLinks,
}) => [
	...buildBothFinishFlagsUseApprovedCases({
		casePhoneWidth,
		caseFinishFlag,
		close,
	}),
	...buildSameFrameSurroundsServiceLetterCases({
		caseServiceFrame,
		caseQuietGround,
		caseServiceArt,
		close,
	}),
	...buildServiceChipsPaintTheirSelectionCases({
		selectLinkText,
		expectSelectionPaint,
		caseSourceChipHeight,
		checkBalloonVerdictLinks,
		measureBalloonVerdictLinks,
		caseQuietGround,
	}),
	[
		"the missed list ends with the setup window divider",
		async ({ open, page, press }) => {
			const divider = (selector) =>
				page.read((targetSelector) => {
					const { borderTop } = getComputedStyle(
						document.querySelector(targetSelector),
					);

					return borderTop;
				}, selector);

			await open("?screen=setup");

			const expected = `3px solid ${caseQuietGround}`;

			assert.equal(await divider("#dialog-set .dialog-sheet-foot"), expected);
			await open("?screen=report");
			assert.equal(await divider(".end-ordinary .question-actions"), expected);
			await page.read(() =>
				document
					.querySelector(".missed > li:first-child summary")
					.scrollIntoView({ block: "center" }),
			);
			await press(".missed > li:first-child summary");
			assert.equal(await divider(".end-ordinary .question-actions"), expected);
		},
	],
];
