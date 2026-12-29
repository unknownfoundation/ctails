import assert from "node:assert/strict";
import { applyQuestionBinding } from "../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import {
	isOfferReady,
	resolveSelectedOffer,
} from "../../../../src/cloudforest/engine/offer.mjs";
import { readForestEllipsis } from "../../shared/support/addresses/forest-ellipsis.mjs";
import {
	TABLE_VIEWPORTS,
	COLLECT_OPENING_HAND,
	WHOLE_PIXEL,
	FLASH_PLATE_DEAL_SEEDS,
	MULTIPLAYER_SEATS,
	LAST_CARD_PLATE_SEEDS,
	LADDER_PLATE_SEEDS,
	WRAPPING_FLASH_SEAT_NAME,
	CROWDED_HAND_SIZE,
	PHONE_HAND_STEP,
	COMPACT_CARD_TARGET,
	CARD_TARGET,
	CORNER_INSET,
	DESKTOP_VIEWPORT,
} from "./forest-case-values.mjs";
import {
	move,
	enabled,
	exists,
	QUESTION,
	settledHands,
} from "./forest-page-observations.mjs";
import {
	startPublicGame,
	restore,
	readSaved,
} from "./forest-checkpoint-actions.mjs";
import { forestEngine } from "./forest-ending-proof.mjs";
import { measureTableSlots } from "./table-slot-measurements.mjs";

const checkTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "Cost allows Start only when the selection can deal the game",
		views: TABLE_VIEWPORTS,
		run: async () => {
			for (const [game, rule] of Object.entries(ruleBook.games)) {
				for (const seats of rule.seats) {
					const offer = resolveSelectedOffer({
						rule,
						cards: forest.cards,
						seats,
						areas: ["cost"],
						services: rule.defaultListEntries,
					});
					await page.open(
						`?screen=setup&step=game&game=${game}&seats=${seats}&areas=cost`,
					);
					const setup = await page.read(() => ({
						start: !document.querySelector("#start").disabled,
						counts: [
							...document.querySelectorAll(
								".length-choices input:not(:disabled)",
							),
						].map((input) => Number(input.value)),
						reason: document.querySelector(".start-reason").checkVisibility(),
					}));
					assert.equal(setup.start, isOfferReady(offer), `${game} ${seats}`);
					if (game === "collect") {
						assert.deepEqual(setup.counts, offer.menu);
						if (!setup.start) {
							assert.equal(setup.reason, true);
							await page.click(".area-chips .chip[data-area=all]");
							await page.press(
								"#start",
								() => document.querySelector("#main").dataset.screen === "play",
							);
							await page.until(
								() => !document.querySelector("#table[data-moving]"),
								"Collect completes its six-card deal",
							);
							assert.ok(
								await page.read(
									(size) =>
										[
											...document.querySelectorAll(".seat:not([hidden]) .hand"),
										].every(
											(hand) =>
												hand.querySelectorAll("li[data-card]").length === size,
										),
									COLLECT_OPENING_HAND,
								),
							);
						}
					}
				}
			}
		},
	});
};

const registerLastCardKeepsActorQuestionCases = ({ test, page }) => {
	test("Last card keeps the actor with the question and Continue", async () => {
		await page.open("?screen=table&game=last-card&state=question");
		const ring = ".seat[aria-current=true]";
		const responder = await page.read(
			(selector) => document.querySelector(selector)?.dataset.seat,
			ring,
		);
		assert.ok(responder, "The question keeps the seat in turn marked");
		const portrait = await page.read(
			(portraitRing) =>
				document.querySelector(`${portraitRing} .portrait`).outerHTML,
			ring,
		);
		await page.press(move("pick"), enabled, move("confirm"));
		await page.press(move("confirm"), exists, move("next"));
		const actor = JSON.parse(
			(await page.active(move("next"))).dataset.move,
		).seat;
		assert.equal(actor, responder);
		// the signs of the turn (outline, open hand, pool) stay on the seat whose question it is until the answer's window has closed; the window's
		// line still names the owner of Next
		assert.equal(
			await page.read(
				(selector) => document.querySelector(selector)?.dataset.seat,
				ring,
			),
			responder,
		);
		assert.ok(
			await page.read(
				(actingSeat) =>
					document
						.querySelector(".question-turn")
						.textContent.includes(
							document.querySelector(`.seat[data-seat="${actingSeat}"] .who b`)
								.textContent,
						),
				actor,
			),
		);
		assert.equal(
			await page.read(
				() => document.querySelector(".question-portraits .portrait").outerHTML,
			),
			portrait,
		);
	});

	for (const game of ["ladder", "flash"])
		test(
			game +
				" keeps the named actor and pins Right and Missed below the reading",
			async () => {
				const missed = `${QUESTION} [data-verdict-pick=wrong]`;
				await page.open(
					"?screen=table&game=" +
						game +
						"&state=answer-shown" +
						(game === "ladder" ? "&answers=aloud" : ""),
				);
				await page.active(".question-content .answer-line");
				const marks = await page.read(() => {
					const footer = document.querySelector(".question-actions");
					const body = document.querySelector(".question-body");
					const buttons = [...footer.querySelectorAll("button")];
					const actor = document.querySelector(".seat[aria-current=true]");
					if (body.scrollHeight === body.clientHeight)
						body.style.maxBlockSize = `${body.clientHeight / 2}px`;
					const reading = document.querySelector(".question-content");
					const top = reading.getBoundingClientRect().top;
					const before = buttons.map(
						(button) => button.getBoundingClientRect().top,
					);
					body.scrollTop = body.scrollHeight;
					return {
						before,
						after: buttons.map((button) => button.getBoundingClientRect().top),
						distance: body.scrollTop,
						moved: top - reading.getBoundingClientRect().top,
						labels: buttons.map((button) => button.textContent),
						actor: actor.dataset.seat,
						verdictSeat: JSON.parse(buttons[0].dataset.move).seat,
					};
				});
				assert.deepEqual(marks.labels, ["Missed", "Right"]);
				assert.equal(marks.actor, marks.verdictSeat);
				assert.deepEqual(marks.after, marks.before);
				assert.ok(Math.abs(marks.moved - marks.distance) <= WHOLE_PIXEL);
				assert.ok(
					marks.distance > 0,
					"The question body scrolls when the answer exceeds the available height",
				);
				await page.press(missed, exists, move("next"));
				assert.equal(
					(await page.active(".question-verdict")).text.trim(),
					"Missed",
				);
			},
		);
};

const checkTestAtViews2 = ({ testAtViews, page }) => {
	testAtViews({
		name: "Last card brings a focused overlapping card wholly into reach at a desktop",
		views: [DESKTOP_VIEWPORT],
		run: async () => {
			for (const address of [
				"?screen=table&game=last-card&state=your-turn",
				"?screen=table&game=last-card&state=your-turn&seats=2",
			]) {
				await page.open(address);
				const last = await page.read((selector) => {
					const buttons = [...document.querySelectorAll(selector)];
					return buttons.at(-1)?.closest("li")?.dataset.card;
				}, ".seat.is-turn .hand button[data-move]");
				assert.ok(last);
				const target = `.seat.is-turn .hand li[data-card="${last}"] button`;
				await page.focus(target);
				await page.until(
					(selector, inset) => {
						const button = document.querySelector(selector);
						const { left, top, right, bottom } = button.getBoundingClientRect();
						return [
							[(left + right) / 2, (top + bottom) / 2],
							[left + inset, top + inset],
							[right - inset, top + inset],
							[left + inset, bottom - inset],
							[right - inset, bottom - inset],
						].every(([x, y]) =>
							button.contains(document.elementFromPoint(x, y)),
						);
					},
					`${address}: all five points on the focused card must be reachable`,
					target,
					CORNER_INSET,
				);
			}
		},
	});
};

const prepareName = ({ game, seats, page, flashSeeds }) => {
	const name = `${game} has disjoint slots and fully reachable controls with ${seats} seats`;
	const prepare = async () => {
		await page.open();
		const flashSeed = flashSeeds[seats];
		const seeds = {
			"last-card": LAST_CARD_PLATE_SEEDS,
			ladder: LADDER_PLATE_SEEDS,
			flash: flashSeeds,
		};
		const seed = seeds[game]?.[seats] ?? 1;
		await page.read((gameSeed) => {
			crypto.getRandomValues = (values) => values.fill(gameSeed);
		}, seed);
		const firstSeatName =
			flashSeed === undefined ? undefined : WRAPPING_FLASH_SEAT_NAME;
		const position = await startPublicGame({
			page,
			game,
			seats,
			options: {
				firstSeatName,
			},
		});
		assert.equal(position.seats.length, seats);
		const hand = position.zones[`hand:${position.turnSeat}`];
		if (game === "last-card") {
			for (const id of position.zones.deck.splice(
				0,
				CROWDED_HAND_SIZE - hand.length,
			)) {
				hand.push(id);
				applyQuestionBinding(position, id, () => 0);
			}
			assert.equal(hand.length, CROWDED_HAND_SIZE);
			assert.ok(
				forestEngine(game).isCheckpointValid(position),
				"the full hand must be a valid checkpoint",
			);
			await restore(page, position);
		}
		await page.until(
			() => !document.querySelector("#table .dealing-card"),
			"The opening deal did not settle",
		);
		const saved = await readSaved(page);
		const playable = forestEngine(game)
			.listLegalActions(saved)
			.filter((action) => hand?.includes(action.id));
		return { playable, hand, position };
	};
	return { name, prepare };
};

const checkViewTableViewportsTestAtViewsName = ({
	testAtViews,
	name,
	page,
	game,
	seats,
	prepare,
}) => {
	for (const view of TABLE_VIEWPORTS)
		testAtViews({
			name,
			views: [view],
			run: async ({ width, mobile }, { playable, hand, position }) => {
				await page.until(
					(wide) =>
						document
							.querySelector(".seat:not([hidden])")
							.hasAttribute("data-place") === wide,
					"The hands did not settle at the new width",
					!mobile,
				);
				await page.read(() => window.scrollTo({ top: 0, behavior: "instant" }));
				// a focused card lifts above its neighbour, so the hands at rest are measured with the focus off the cards
				await page.read(() => document.activeElement?.blur());
				await page.read(settledHands);
				const exposed = mobile ? PHONE_HAND_STEP : COMPACT_CARD_TARGET;
				const result = await page.read(
					measureTableSlots,
					CARD_TARGET,
					exposed,
					CORNER_INSET,
					WHOLE_PIXEL,
					!mobile,
					game === "flash" && mobile,
					readForestEllipsis,
				);
				assert.deepEqual(
					result,
					{
						clipped: [],
						overlaps: [],
						misses: [],
						blocked: [],
						cut: [],
						cardsCut: [],
						seeThrough: [],
						cards: playable.length,
						faces: hand?.length ?? 0,
						plates: seats,
						centre: true,
						current: 1,
						flights: 0,
						horizontal: 0,
					},
					width +
						" wide, deal " +
						position.seed +
						": " +
						JSON.stringify(result),
				);
			},
			options: { prepare },
		});
};

export const registerSetupActorAndHandCases = ({ testAtViews, page, test }) => {
	checkTestAtViews({ testAtViews, page });

	registerLastCardKeepsActorQuestionCases({ test, page });

	for (const game of ["last-card", "collect", "ladder", "flash"]) {
		const flashSeeds = game === "flash" ? FLASH_PLATE_DEAL_SEEDS : {};
		for (const seats of MULTIPLAYER_SEATS) {
			const { name, prepare } = prepareName({ game, seats, page, flashSeeds });
			checkViewTableViewportsTestAtViewsName({
				testAtViews,
				name,
				page,
				game,
				seats,
				prepare,
			});
		}
	}

	checkTestAtViews2({ testAtViews, page });
};
