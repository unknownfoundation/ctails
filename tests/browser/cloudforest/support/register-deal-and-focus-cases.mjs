import assert from "node:assert/strict";
import { SUITS, FOUR_SEATS, TABLE_VIEWPORTS } from "./forest-case-values.mjs";
import { startPublicGame, PLAY_ON } from "./forest-checkpoint-actions.mjs";
import { shownWaitingHand } from "./forest-page-observations.mjs";

const registerLastCardOffersSuitButtonsCases = ({ test, page }) => {
	test("Last card offers the suit buttons and suspends hand controls during a suit choice", async () => {
		await page.open("?screen=table&game=last-card&state=suit-choice");
		assert.equal(
			await page.read(
				() => document.querySelector("#table .seat.is-turn .hand").inert,
			),
			true,
		);
		assert.equal(
			await page.read(
				() =>
					[...document.querySelectorAll(".suits button")].filter(
						(button) => !button.disabled,
					).length,
			),
			SUITS,
		);
		await page.pointer('.suits button[data-suit="leaf"]');
		await page.until(
			() => document.querySelector("#table").dataset.gameState === "choose",
			"The suit choice did not finish",
		);
		assert.equal(
			await page.read(
				() => document.querySelector("#table .seat.is-turn .hand").inert,
			),
			false,
		);
	});

	test("each opening deal shows its first mover, animates all cards and leaves the dealt faces in place", async () => {
		for (const game of ["last-card", "collect", "ladder", "flash"]) {
			await page.open();
			const position = await startPublicGame({ page, game, seats: FOUR_SEATS });
			const cards =
				game === "flash"
					? position.zones.laid.length
					: position.seats.reduce(
							(sum, { id }) => sum + position.zones[`hand:${id}`].length,
							0,
						);
			assert.ok(cards > 0, `${game} opening receipts`);
			const first = await page.read(
				() =>
					document.querySelector("#table .seat[aria-current=true]").dataset
						.seat,
			);
			assert.equal(first, position.starter, game);
			await page.until(
				(count) =>
					document.querySelectorAll("#table .dealing-card").length === count,
				`The opening did not animate all ${cards} cards for ${game}`,
				cards,
			);
			await page.until(
				() => !document.querySelector("#table .dealing-card"),
				`The opening deal did not finish for ${game}`,
			);
			const board = game === "flash";
			const visible = board
				? ".flash-board .card"
				: ".seat[aria-current=true] .hand .card";
			const settled = await page.read((selector) => {
				const faces = [...document.querySelectorAll(selector)];
				return {
					count: faces.length,
					visible: faces.every((face) =>
						face.checkVisibility({
							opacityProperty: true,
							visibilityProperty: true,
						}),
					),
				};
			}, visible);
			assert.deepEqual(
				settled,
				{
					count: board ? cards : position.zones[`hand:${first}`].length,
					visible: true,
				},
				game,
			);
		}
	});
};

const registerWaitingHandDisclosesCardsPhoneCases = ({
	test,
	page,
	testAtViews,
}) => {
	test("waiting hand discloses its cards on a phone and the acting hand stays in its slot", async () => {
		await page.open("?screen=table&game=last-card&state=your-turn");
		const waiting = "#table .seat:not(.is-turn):not([hidden])";
		const toggle = `${waiting} .hand-toggle`;
		assert.equal(
			await page.read(
				(selector) => document.querySelector(selector).checkVisibility(),
				`${waiting} .hand`,
			),
			false,
		);
		const before = await page.read(
			() =>
				document.querySelector(".seat.is-turn .hand").getBoundingClientRect()
					.top + scrollY,
		);
		await page.press(toggle, shownWaitingHand, waiting);
		assert.ok(
			await page.read(
				(selector) =>
					Boolean(document.querySelector(`${selector} .hand .card`)),
				waiting,
			),
		);
		assert.equal(
			await page.read(
				() =>
					document.querySelector(".seat.is-turn .hand").getBoundingClientRect()
						.top + scrollY,
			),
			before,
		);
		await page.press(
			toggle,
			(selector) =>
				document.querySelector(selector).getAttribute("aria-expanded") ===
				"false",
			toggle,
		);
	});

	testAtViews({
		name: "Ladder keeps the four rung bars at rest, during a question, after a verdict and through Pause",
		views: TABLE_VIEWPORTS,
		run: async ({ width }) => {
			for (const state of [
				"your-turn",
				"question",
				"rung-up",
				"rung-down",
				"rung-same",
				"time-up",
				"question&pause=pressed",
			]) {
				const query = `?screen=table&game=ladder&state=${state}`;
				await page.open(
					state === "rung-down" ? `${query}&seats=${FOUR_SEATS}` : query,
				);
				const reading = await page.read(() => {
					const slots = [
						...document.querySelectorAll(".seat:not([hidden]) .rung-bar"),
					];
					return {
						all: slots.length,
						visible: slots.every((slot) => {
							const progress = slot.querySelector("progress"),
								rect = progress.getBoundingClientRect();
							return (
								slot.checkVisibility() &&
								rect.width > 0 &&
								rect.height > 0 &&
								progress.value <= progress.max &&
								slot.closest(".plate").querySelector(".score").textContent ===
									`Rung ${progress.value} of ${progress.max}`
							);
						}),
						board: Boolean(document.querySelector(".ladders")),
						source: document
							.querySelector(".deck")
							.checkVisibility({ visibilityProperty: true }),
					};
				});
				assert.deepEqual(
					reading,
					{ all: FOUR_SEATS, visible: true, board: false, source: true },
					`${state} ${width}`,
				);
			}
		},
	});
};

const checkTestAtViews = ({ testAtViews, page }) => {
	testAtViews({
		name: "Pause and Play on and Escape each return focus to the same card",
		views: TABLE_VIEWPORTS,
		run: async () => {
			for (const game of ["last-card", "collect", "ladder", "flash"]) {
				await page.open(`?screen=table&game=${game}&state=your-turn`);
				const card =
					game === "flash"
						? ".flash-board button[data-move]"
						: ".seat.is-turn .pick:has([data-playable])";
				await page.focus(card);
				const id = await page.read(
					() =>
						document.activeElement.closest("li")?.dataset.card ??
						document.activeElement.className,
				);
				await page.click("#pause");
				await page.until(
					() => Boolean(document.querySelector("#table").dataset.cover),
					"Expected table to pause",
				);
				await page.press(
					PLAY_ON,
					() => !document.querySelector("#table").dataset.cover,
				);
				assert.equal(
					await page.read(
						() =>
							document.activeElement.closest("li")?.dataset.card ??
							document.activeElement.className,
					),
					id,
					game,
				);
			}
			await page.open("?screen=table&game=ladder&state=your-turn");
			const second = await page.read(() => {
				const card = document.querySelectorAll(
					".seat.is-turn .pick:has([data-playable])",
				)[1];
				card?.focus();
				return card?.closest("li").dataset.card;
			});
			assert.ok(second, "Expected a second playable Ladder card");
			await page.key("Escape");
			await page.until(
				() => Boolean(document.querySelector("#table").dataset.cover),
				"Escape did not pause the table",
			);
			await page.key("Escape");
			await page.until(
				() => !document.querySelector("#table").dataset.cover,
				"Escape did not resume the table",
			);
			assert.equal(
				await page.read(
					() => document.activeElement.closest("li")?.dataset.card,
				),
				second,
			);
		},
	});
};

export const registerDealAndFocusCases = ({ test, page, testAtViews }) => {
	registerLastCardOffersSuitButtonsCases({ test, page });

	registerWaitingHandDisclosesCardsPhoneCases({ test, page, testAtViews });

	test("Last card draws a place only after seats differ and keeps the joker controls clear", async () => {
		await page.open("?screen=table&game=last-card&state=your-turn&seats=2");
		// the deck and the clock's plate carry count badges of the same class, which are no seat's place
		assert.equal(
			await page.read(
				() =>
					document.querySelectorAll("#table .plate .place-mark:not([hidden])")
						.length,
			),
			0,
		);
		await page.open("?screen=table&game=last-card&state=suit-choice");
		const result = await page.read(() => {
			const suits = [...document.querySelectorAll(".suits button")].filter(
				(button) => !button.disabled,
			);
			return {
				count: suits.length,
				hits: suits.every((button) => {
					const { left, right, top, bottom } = button.getBoundingClientRect();
					return button.contains(
						document.elementFromPoint((left + right) / 2, (top + bottom) / 2),
					);
				}),
			};
		});
		assert.ok(result.count >= 2);
		assert.equal(result.hits, true);
	});

	checkTestAtViews({ testAtViews, page });
};
