// Check the approved quiz changes in the built browser at each address-suite width.
import assert from "node:assert/strict";

const VISIBLE_EDGE_TOLERANCE = 1;
const PHONE_WIDTH = 360;
const REVIEW_ROUND = 8;
const PAST_CARD = 80;
const FINISH_FLAG = {
	phone: { cloud: 84, pole: 96 },
	desktop: { cloud: 144, pole: 132 },
};
const SERVICE_ART = 24,
	SERVICE_FRAME = 30;
const COMPACT_SOURCE_HEIGHT = 32;
const QUIET_GROUND = "rgb(214, 231, 247)";
const SELECTION_GROUND = [255, 200, 61];
const LONG_WRONG_REASON =
	"Paid interface endpoints serve on-premises networks, cross-Region VPC peers and transit gateway paths. Gateway endpoints exclude them.";
const VERDICT_REASONS = [
	[
		"wrong140",
		"object.json#questions[22]",
		[
			[
				0,
				"From a virtual private cloud (VPC) through a gateway endpoint, which needs no internet gateway and adds no charge",
			],
			[1, LONG_WRONG_REASON],
		],
	],
	[
		"right",
		"object.json#questions[2]",
		[[0, "Sends notifications when certain events happen in an S3 bucket"]],
	],
	[
		"late",
		"object.json#questions[2]",
		[[0, "Sends notifications when certain events happen in an S3 bucket"]],
	],
	[
		"statements",
		"file-system.json#questions[45]",
		[
			[0, "A file system that scales out across many file servers and disks"],
			[1, "File systems with snapshots, clones and replication"],
		],
	],
	[
		"evidence",
		"file-system.json#questions[8]",
		[
			[
				0,
				"A shared file system that many servers mount over NFS (Network File System)",
			],
			[
				1,
				"Stages file data from separate storage systems in an AWS cache for fast processing",
			],
		],
	],
	[
		"paired-services",
		"query-and-search.json#questions[11]",
		[
			[
				1,
				"Vector search compares embeddings to find semantically similar items",
			],
			[2, "Redshift is built for fast batch analysis and reporting"],
		],
	],
];
const close = (actual, expected, description) =>
	assert.ok(
		Math.abs(actual - expected) <= VISIBLE_EDGE_TOLERANCE,
		description + ": " + actual + " vs " + expected,
	);

async function confirmReachable(page) {
	return page.read(() => {
		const confirm = document.querySelector(".is-current .confirm-two");
		confirm.scrollIntoView({ block: "center", behavior: "instant" });
		const { x, y, width, height } = confirm.getBoundingClientRect();
		const notice = document.querySelector(".page-notice:popover-open");
		return (
			y >= 0 &&
			y + height <= (notice?.getBoundingClientRect().top ?? innerHeight) &&
			confirm.contains(document.elementFromPoint(x + width / 2, y + height / 2))
		);
	});
}

export async function reachConfirmWithNotice(page) {
	assert.ok(
		await page.read(() =>
			Boolean(document.querySelector(".page-notice:popover-open")),
		),
		"the lost-answers notice is open",
	);
	assert.notEqual(
		await page.read(() => getComputedStyle(document.documentElement).overflowY),
		"hidden",
		"the notice leaves the question scrollable",
	);
	assert.equal(
		await confirmReachable(page),
		true,
		"Confirm is reachable above the notice without dismissing it",
	);
}

async function dismissLossBeforeConfirm({ page, press }) {
	const picks = () =>
		page.read(() =>
			[
				...document.querySelectorAll(
					'.is-current .choice[data-state="picked"]',
				),
			].map((choice) => choice.textContent),
		);
	const before = await picks();
	await reachConfirmWithNotice(page);
	await press("[data-notice-acknowledge]");
	await page.until(
		() => !document.querySelector(".page-notice:popover-open"),
		"Got it dismisses the notice",
	);
	assert.equal(
		await confirmReachable(page),
		true,
		"Confirm is reachable after dismissing the notice",
	);
	assert.deepEqual(await picks(), before);
}

async function selectLinkText(page, selector, name) {
	return page.read(
		async (selector, name) => {
			const link = [...document.querySelectorAll(selector)].find((link) =>
				link.innerText.trim().startsWith(name),
			);
			if (!link) throw new Error("Missing link to select: " + name);
			link.scrollIntoView({ block: "center", behavior: "instant" });
			link.focus({ preventScroll: true });
			const range = document.createRange();
			const text = link.querySelector("[data-field]") ?? link.firstChild;
			range.selectNodeContents(text);
			const selection = window.getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
			await new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(resolve)),
			);
			const lines = [...range.getClientRects()].map(
				({ left, right, top, bottom }) => ({
					left,
					right,
					top: top + scrollY,
					bottom: bottom + scrollY,
				}),
			);
			return { selected: String(selection).trim(), lines };
		},
		selector,
		name,
	);
}

async function expectSelectionPaint(rowHasColour, lines, name) {
	for (const { top, bottom, left, right } of lines) {
		assert.ok(
			await rowHasColour({
				y: Math.floor((top + bottom) / 2),
				left,
				right,
				colour: SELECTION_GROUND,
			}),
			name + " has visible amber selection on each line",
		);
	}
	if (lines.length !== 2) return;
	const [first, second] = lines;
	assert.ok(
		second.top - first.bottom >= 1,
		name + " selected lines are at least 1 px apart",
	);
	assert.equal(
		await rowHasColour({
			y: Math.ceil(first.bottom),
			left: Math.max(first.left, second.left),
			right: Math.min(first.right, second.right),
			colour: SELECTION_GROUND,
		}),
		false,
		name + " has a clear painted gap",
	);
}

export const balloonReviewCases = [
	[
		"BM.01 D01 Space starts a fresh sitting from either report",
		async ({ open, page }) => {
			for (const [state, labels, length] of [
				// OW.07 and the first beta mend (302b1e88) make Start new the ordinary report's main action.
				["summit", ["Other quizzes", "Start new"], REVIEW_ROUND],
				["end", ["Retry missed", "Start new"], REVIEW_ROUND],
			]) {
				await open("?state=" + state + "&area=storage&time=120");
				const actions = await page.read((state) => {
					const form = document.querySelector(
						state === "end" ? ".end-ordinary" : ".end-summit",
					);
					return [...form.querySelectorAll(".question-actions .btn")].map(
						(button) => button.textContent.trim(),
					);
				}, state);
				assert.deepEqual(actions, labels);
				await page.key(" ");
				await page.until(
					(length) =>
						document
							.querySelector(".is-current .counter")
							?.textContent.includes("Question 1 of " + length),
					"Space did not start a round of " + length,
					length,
				);
				const round = await page.read(() => ({
					title: document.title,
					time: document.querySelector(".is-current .timer-fig").textContent,
				}));
				assert.match(round.title, /Storage/);
				assert.match(round.time, /^(?:1:59|2:00)$/);
			}
		},
	],
	[
		"BM.02 D02 Setup keeps its choices when a failed load makes it stand above Retry",
		async ({ open, page }) => {
			for (const area of ["storage", "cost", "all"]) {
				const snapshots = [];
				for (const load of ["", "&load=loading", "&load=failed"]) {
					await open("?state=setup&area=" + area + load);
					const state = await page.read(async (phoneWidth) => {
						await document.fonts.ready;
						const dialog = document.querySelector("#d-set");
						const start = dialog.querySelector("[data-do=start]");
						const plate = document.querySelector(
							".page-notice[data-kind=error]:popover-open",
						);
						const bounds = dialog.getBoundingClientRect();
						const boxes = [
							dialog,
							...[
								"#d-set-heading",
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
							canStart: !start.hidden && !start.disabled,
							canRetry: Boolean(plate),
							phone,
							above:
								!plate ||
								(phone ? start.getBoundingClientRect() : bounds).bottom <=
									plate.getBoundingClientRect().top,
							boxes,
							top: bounds.top,
						};
					}, PHONE_WIDTH);
					const mark = load.endsWith("loading")
						? area === "all"
							? "setup.loadingAll"
							: "setup.loading"
						: null;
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
					area + " Setup stays in place while loading",
				);
				if (failed.phone)
					close(
						failed.top,
						ready.top,
						area + " Setup stays under the bar with Retry",
					);
				else
					assert.ok(
						failed.top < ready.top,
						area + " Setup makes room for the error notice",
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
							area + " Setup geometry coordinate " + index,
						);
					});
				}
			}
		},
	],
	[
		"BM.03 D03 the question action follows the card end and reaches its right edge",
		async ({ open, page, press }) => {
			for (const state of [
				"wrong140",
				"longstem&area=analytics&notice=1",
				"picktwo",
				"picktwo&picked=1",
			]) {
				await open("?state=" + state);
				if (state === "wrong140") {
					const reasons = await page.read(() =>
						[...document.querySelectorAll(".is-current .choice-say")].map(
							(line) => line.textContent,
						),
					);
					assert.ok(
						reasons.includes(LONG_WRONG_REASON),
						"wrong140 shows the long selected reason before measuring",
					);
				}
				if (state.startsWith("longstem")) {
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
						const card = document.querySelector(".is-current .c-card");
						const action = card.querySelector(
							".question-actions > .btn:not([hidden])",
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
						.querySelector(".is-current .c-card")
						.scrollIntoView({ block: "end", behavior: "instant" }),
				);
				const atFoot = await measure();
				await page.read(
					(distance) => window.scrollBy({ top: distance, behavior: "instant" }),
					PAST_CARD,
				);
				const pastFoot = await measure();
				const expectedDivider = state.startsWith("picktwo") ? "1px" : "3px";
				for (const { gap, footInset, rightInset, divider } of [
					atFoot,
					pastFoot,
				]) {
					close(gap, footInset, state + " action gap at the card foot");
					close(rightInset, 0, state + " action aligns with the choices");
					assert.equal(divider, expectedDivider, state);
				}
			}
		},
	],
	[
		"BN.04 the recorded verdict statements sit below their own choices",
		async ({ open, page }) => {
			for (const [state, question, reasons] of VERDICT_REASONS) {
				await open("?state=" + state);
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
						state + ": " + statement,
					);
				}
			}
		},
	],
	[
		"BM.03 D05 the paired services keep their own evidence with one Search the web last",
		async ({ open, page }) => {
			await open("?state=paired-services");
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
		"BN.04 two right components each cite their shared AWS page",
		async ({ open, page }) => {
			await open("?state=paired-evidence");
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
	[
		"BM.03 D07 a second pick changes marks without adding words to choices",
		async ({ open, page, press }) => {
			await open("?state=picktwo&picked=1");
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
				".is-current .choices > li:nth-child(" + (index + 1) + ") .choice";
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
		"BM.03 D08 missed rows use window ground and a hairline until opened",
		async ({ open, page, press }) => {
			await open("?state=end");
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
	[
		"BM.03 D09 a missed detail reads pick then correct answer without retired labels or bold picks",
		async ({ open, page, press }) => {
			await open("?state=end");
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
						const pick = detail.querySelector(".mi-pick");
						return [
							pick.innerText,
							getComputedStyle(pick.querySelector("[data-field]")).fontWeight,
							Boolean(detail.querySelector(".mi-answer")),
							Boolean(detail.querySelector(".mi-correct .source-link")),
						];
					})
					.then(([pick, ...rest]) => [pick.startsWith("S3 Standard"), ...rest]),
				[true, "400", false, true],
			);
		},
	],
	[
		"BM.03 D10 both finish flags use the approved proportions and stand halfway up the sky",
		async ({ open, page, width }) => {
			for (const state of ["end", "summit"]) {
				await open("?state=" + state);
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
					width === PHONE_WIDTH ? FINISH_FLAG.phone : FINISH_FLAG.desktop;
				close(cloudWidth, flag.cloud, state + " cloud width");
				close(poleHeight, flag.pole, state + " pole height");
				close(base, half, state + " cloud base above the foot of the sky");
				assert.ok(clearsSun, state + " flag clears the sun");
				assert.ok(aerostatClear, state + " aerostat has left the sky");
			}
		},
	],
	[
		"BM.04 D11 the same 24-in-30 frame surrounds each service and letter tile",
		async ({ open, page }) => {
			for (const [state, selector, artwork] of [
				["home", '#home .qz[data-area="storage"]', ["img", "img", "img"]],
				["setup&area=cost", "#d-set", ["img"]],
				["setup&area=business-applications", "#d-set", ["img", "img"]],
			]) {
				await open("?state=" + state);
				const frames = await page.read(
					(selector) =>
						[...document.querySelectorAll(selector + " .svc-icon")].map(
							(frame) =>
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
					state + " frame artwork at " + selector,
				);
				const sizes = await page.read(
					(selector) =>
						[...document.querySelectorAll(selector + " .svc-icon")].map(
							(frame) => {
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
							},
						),
					selector,
				);
				for (const frame of sizes)
					assert.deepEqual(
						frame,
						[
							SERVICE_FRAME,
							SERVICE_FRAME,
							"6px",
							QUIET_GROUND,
							SERVICE_ART,
							SERVICE_ART,
							"none",
							"0px",
						],
						state,
					);
				if (state === "home")
					assert.equal(
						await page.read(
							() =>
								[...document.querySelectorAll(".qz")].filter((row) => {
									const iconEdge = Math.max(
										...[...row.querySelectorAll(".qz-icons > .svc-icon")].map(
											(frame) => frame.getBoundingClientRect().right,
										),
									);
									const words = row
										.querySelector(".qz-text")
										.getBoundingClientRect();
									const name = row.querySelector(".qz-name");
									const range = document.createRange();
									range.selectNodeContents(name);
									const lines = [...range.getClientRects()].map(
										(line) => line.width,
									);
									return (
										iconEdge > words.left ||
										(!/\s/.test(name.textContent) && lines.length > 1)
									);
								}).length,
						),
						0,
						"home icons clear the centred words",
					);
			}
		},
	],
	[
		"BM.03 D12 question and finish shadows match the solid window offset",
		async ({ open, page }) => {
			for (const state of ["question", "wrong140", "end", "summit", "setup"]) {
				await open("?state=" + state);
				const shadow = await page.read(
					() =>
						getComputedStyle(
							document.querySelector(
								"dialog:modal, .is-current .c-card, .end-card",
							),
						).boxShadow,
				);
				assert.match(shadow, /12px 12px 0px 0px$/, state);
			}
		},
	],
	[
		"BM.03 D13 the finish action pair retains the family widths and spacing",
		async ({ open, page }) => {
			for (const state of ["end", "summit"]) {
				await open("?state=" + state);
				const geometry = await page.read(() => {
					const group = [
						...document.querySelectorAll(".end-card .dialog-sheet-actions"),
					].find((row) => row.checkVisibility());
					const [first, second] = [...group.children].map((button) =>
						button.getBoundingClientRect(),
					);
					const natural = [...group.children].map((button) => {
						const face = button.firstElementChild,
							style = getComputedStyle(face),
							text = document.createRange();
						text.selectNodeContents(face);
						return (
							text.getBoundingClientRect().width +
							parseFloat(style.paddingLeft) +
							parseFloat(style.paddingRight)
						);
					});
					const row = group
						.closest(".end-ordinary, .end-summit")
						.getBoundingClientRect();
					return [
						first.width,
						second.width,
						first.left - row.left,
						row.right - second.right,
						natural,
					];
				});
				const [
					firstWidth,
					mainWidth,
					firstInset,
					mainInset,
					[firstNatural, mainNatural],
				] = geometry;
				close(
					firstWidth,
					firstNatural,
					state + " first action fits its content",
				);
				close(mainWidth, mainNatural, state + " main action fits its content");
				close(firstInset, 0, state + " first action alignment");
				close(mainInset, 0, state + " main action alignment");
			}
		},
	],
	[
		"BM.03 D14 setup places the actions at the content edges",
		async ({ open, page }) => {
			await open("?state=setup");
			const insets = await page.read(() => {
				const row = document.querySelector("#d-set .dialog-sheet-actions");
				const fields = document
					.querySelector("#d-set .set-fields")
					.getBoundingClientRect();
				const actions = [...row.querySelectorAll(".btn:not([hidden])")].map(
					(button) => button.getBoundingClientRect(),
				);
				return [
					actions[0].left - fields.left,
					fields.right - actions.at(-1).right,
				];
			});
			for (const inset of insets)
				close(inset, 0, "setup action meets the content edge");
		},
	],
	[
		"BM.03 D15 a notice keeps its single action against its inner right edge",
		async ({ open, page }) => {
			for (const state of [
				"home&notice=1",
				"longstem&area=analytics&notice=1",
				"longstem&area=analytics&notice=1&picked=1",
			]) {
				await open("?state=" + state);
				const inset = await page.read(() => {
					const notice = document.querySelector(".page-notice:popover-open");
					return (
						notice.getBoundingClientRect().right -
						parseFloat(getComputedStyle(notice).paddingRight) -
						notice
							.querySelector(".notice-action:not([hidden])")
							.getBoundingClientRect().right
					);
				});
				close(inset, 0, state + " notice action inset");
			}
		},
	],
	[
		"BM.03 D17 service chips paint their selection and short links keep their 32 px faces",
		async ({ open, page, rowHasColour }) => {
			await open("?state=paired-services");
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
				["AWS page", "AWS page", "Search the web"].map((name) => [
					name,
					COMPACT_SOURCE_HEIGHT,
				]),
			);
			await open("?state=evidence");
			const chips = await page.read(() =>
				[
					...document.querySelectorAll(".is-current .source-links-compact a"),
				].map((link) => {
					const range = document.createRange();
					range.selectNodeContents(link.querySelector("span"));
					return [
						link.innerText.trim(),
						range.getClientRects().length,
						link.getBoundingClientRect().height,
					];
				}),
			);
			assert.deepEqual(
				chips,
				["Cloud Soup", "AWS page", "Search the web"].map((name) => [
					name,
					1,
					COMPACT_SOURCE_HEIGHT,
				]),
			);
			await open("?state=home&dialog=about");
			const name = "Atkinson Hyperlegible font";
			const { selected, lines } = await selectLinkText(
				page,
				"#d-about a:not(.source-link)",
				name,
			);
			assert.equal(selected, name);
			assert.ok(
				lines.length >= 1 && lines.length <= 2,
				name + " remains readable as an inline link",
			);
			await expectSelectionPaint(rowHasColour, lines, name);
		},
	],
	[
		"BM.03 D18 Space on the Quiet Retry restores ready Setup",
		async ({ open, page }) => {
			await open("?state=setup&area=cost&load=failed");
			const faces = await page.read(() =>
				["#d-set [data-do=back] > span", "[data-notice-retry] > span"].map(
					(selector) =>
						getComputedStyle(document.querySelector(selector)).backgroundColor,
				),
			);
			assert.deepEqual(faces, [QUIET_GROUND, QUIET_GROUND]);
			await page.read(() =>
				document.querySelector("[data-notice-retry]").focus(),
			);
			await page.key(" ");
			await page.until(() => {
				const setup = document.querySelector("#d-set");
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
					const status = document.querySelector("#d-set [role=status]");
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
	[
		"BM.03 D19 the missed list ends with the setup window divider",
		async ({ open, page, press }) => {
			const divider = (selector) =>
				page.read((selector) => {
					const { borderTop } = getComputedStyle(
						document.querySelector(selector),
					);
					return borderTop;
				}, selector);
			await open("?state=setup");
			const expected = "3px solid " + QUIET_GROUND;
			assert.equal(await divider("#d-set .dialog-sheet-foot"), expected);
			await open("?state=end");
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
