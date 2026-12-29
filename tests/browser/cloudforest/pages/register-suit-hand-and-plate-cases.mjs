import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { openTable, setHandCount } from "../support/table-page.mjs";

const checkOtherGameReviews = async ({
	games,
	ready,
	address,
	width,
	liveBindings,
	check,
}) => {
	for (const [index, game] of games.slice(1).entries()) {
		await openTable({
			page: liveBindings.page,
			query: address(game, ready[index + 1]),
			width,
		});
		await check(game);
	}
};

const registerJokerAndSpeechCases = ({
	registerCase,
	liveBindings,
	read,
	table,
	owlAndSpeech,
	games,
	address,
	ready,
}) => {
	registerCase({
		id: "joker-suit-sign",
		title:
			"gives every suit its sign in the joker\u2019s corner and keeps its name accessible",
		query: "?screen=table&game=last-card&state=suit-choice",
		check: async (width) => {
			for (const [index, suit] of [
				"mushroom",
				"cone",
				"leaf",
				"acorn",
			].entries()) {
				if (index)
					await openTable({
						page: liveBindings.page,
						query: "?screen=table&game=last-card&state=suit-choice",
						width,
					});
				const namingSeat = await read(
					() => document.querySelector(".seat.is-turn").dataset.seat,
				);
				await read(
					(cardSuit) =>
						document.querySelector(`.suits [data-suit="${cardSuit}"]`).click(),
					suit,
				);
				await liveBindings.page.settle();
				const badge = await read(() => {
					const card = document.querySelector(".pile-stack .top-card .card");
					const sign = card.querySelector(".corner .sign");
					const label = card.closest(".pile").getAttribute("aria-label");
					const face = card.getBoundingClientRect(),
						box = sign.getBoundingClientRect();
					return {
						kind: card.dataset.kind,
						named: sign.dataset.suit,
						size: [box.width, box.height],
						inside:
							box.top >= face.top &&
							box.left >= face.left &&
							box.right <= face.left + face.width / 2,
						visible: sign.checkVisibility({ visibilityProperty: true }),
						marks: document.querySelectorAll(".follow-mark").length,
						label,
					};
				});
				assert.equal(badge.kind, "joker", suit);
				assert.equal(badge.named, suit);
				assert.ok(badge.size[0] > 0 && badge.size[0] === badge.size[1], suit);
				assert.equal(badge.visible && badge.inside, true, suit);
				assert.equal(
					badge.marks,
					0,
					"no second mark beside the joker\u2019s corner",
				);
				assert.ok(badge.label.toLowerCase().endsWith(suit), badge.label);
				const hand = await read(() => {
					const seat = document.querySelector(".seat.is-turn");
					return {
						seat: seat.dataset.seat,
						cards: [...seat.querySelectorAll(".hand li[data-card]")].map(
							(row) => {
								const face = row.querySelector(".card");
								return {
									suit: face.dataset.suit,
									enabled: !row.querySelector("button").disabled,
								};
							},
						),
					};
				});
				assert.notEqual(hand.seat, namingSeat);
				assert.ok(hand.cards.length > 0);
				for (const card of hand.cards)
					assert.equal(
						card.enabled,
						card.suit === suit || card.suit === "joker",
						suit,
					);
			}
		},
	});
	registerCase({
		id: "speech-beside-owl",
		title: "keeps the speech beside its owl",
		query: table,
		check: async (width) => {
			assert.equal(await read(owlAndSpeech), true);
			await checkOtherGameReviews({
				games,
				ready,
				address,
				width,
				liveBindings,
				check: async (game) =>
					assert.equal(await read(owlAndSpeech), true, game),
			});
		},
	});
};

const registerLongHandScrollCases = ({
	registerCase,
	table,
	liveBindings,
	read,
}) => {
	registerCase({
		id: "long-hand-scroll",
		title:
			"scrolls long hands from the start of their lane, keeping the acting hand larger",
		query: table,
		check: async (width) => {
			if (width === 1440) {
				for (const seat of ["1", "2", "3", "4"])
					await setHandCount(liveBindings.page, { seat, count: 12 });
				await liveBindings.page.settle();
				const hands = await read(() =>
					[...document.querySelectorAll(".seat .hand")].map((hand) => {
						const box = hand.getBoundingClientRect();
						return {
							scrolls: hand.hasAttribute("data-hand-scroll"),
							turn: hand.closest(".seat").classList.contains("is-turn"),
							face: parseFloat(
								getComputedStyle(hand.querySelector("li .card")).width,
							),
							startsInLane:
								hand.firstElementChild.getBoundingClientRect().left >=
								box.left - 1,
						};
					}),
				);
				assert.equal(hands.length, 4);
				assert.ok(
					hands.every((hand) => hand.scrolls),
					`a hand of twelve scrolls at every seat: ${JSON.stringify(hands)}`,
				);
				const acting = hands.filter((hand) => hand.turn),
					waiting = hands.filter((hand) => !hand.turn);
				assert.equal(acting.length, 1);
				assert.equal(
					new Set(waiting.map((hand) => hand.face)).size,
					1,
					`one waiting card size: ${JSON.stringify(hands)}`,
				);
				assert.ok(
					Math.abs(
						acting[0].face - waiting[0].face * tableLayout.turnCardShare,
					) <= 0.5,
					JSON.stringify(hands),
				);
				assert.ok(hands.every((hand) => hand.startsInLane));
			} else
				assert.equal(
					await read(() =>
						document.querySelector(".seat.is-turn .hand").checkVisibility(),
					),
					true,
				);
		},
	});
};

const registerOverflowHandDragCases = ({
	registerCase,
	table,
	read,
	liveBindings,
	dragCoordinates,
}) => {
	registerCase({
		id: "overflow-hand-drag",
		title: "swipes and drags only an overflowing hand",
		query: table,
		check: async (width) => {
			const state = () =>
				read(() => {
					const hand = document.querySelector(".seat.is-turn .hand");
					return {
						scroll: hand.scrollLeft,
						rail: hand.hasAttribute("data-hand-scroll"),
						width: hand.scrollWidth,
						client: hand.clientWidth,
					};
				});
			assert.equal((await state()).rail, false);
			if (width === 1440) return;
			await setHandCount(liveBindings.page, { seat: "turn", count: 12 });
			assert.equal((await state()).rail, true);
			const [start, end, y] = await read(dragCoordinates);
			await liveBindings.page.send("Emulation.setTouchEmulationEnabled", {
				enabled: false,
			});
			await liveBindings.page.send("Input.dispatchMouseEvent", {
				type: "mousePressed",
				x: start,
				y,
				button: "left",
				buttons: 1,
				clickCount: 1,
			});
			const pressedAt = (await state()).scroll;
			await liveBindings.page.send("Input.dispatchMouseEvent", {
				type: "mouseMoved",
				x: end,
				y,
				button: "left",
				buttons: 1,
			});
			const draggedTo = (await state()).scroll;
			await liveBindings.page.send("Input.dispatchMouseEvent", {
				type: "mouseReleased",
				x: end,
				y,
				button: "left",
				buttons: 0,
				clickCount: 1,
			});
			assert.ok(draggedTo > pressedAt, "mouse drag moves the rail");
			await read(() => {
				document.querySelector(".seat.is-turn .hand").scrollLeft = 0;
			});
			await liveBindings.page.send("Emulation.setTouchEmulationEnabled", {
				enabled: true,
				maxTouchPoints: 1,
			});
			try {
				await liveBindings.page.send("Input.dispatchTouchEvent", {
					type: "touchStart",
					touchPoints: [{ x: start, y }],
				});
				await liveBindings.page.send("Input.dispatchTouchEvent", {
					type: "touchMove",
					touchPoints: [{ x: Math.round((start + end) / 2), y }],
				});
				await liveBindings.page.send("Input.dispatchTouchEvent", {
					type: "touchMove",
					touchPoints: [{ x: end, y }],
				});
				await liveBindings.page.send("Input.dispatchTouchEvent", {
					type: "touchEnd",
					touchPoints: [],
				});
				assert.ok((await state()).scroll > 0, "touch swipe moves the rail");
			} finally {
				await liveBindings.page.send("Emulation.setTouchEmulationEnabled", {
					enabled: false,
				});
			}
		},
	});
};

const registerCloudPlateAndChoiceCases = ({
	registerCase,
	table,
	read,
	portraitLights,
	games,
	liveBindings,
	address,
	ready,
}) => {
	registerCase({
		id: "cloud-proportion-shadow",
		title: "keeps the cloud drawing proportional and casts a shadow",
		query: table,
		check: async () => {
			const drawings = await read(() => {
				const dropsShadow = (cloud) =>
					getComputedStyle(cloud).filter.startsWith("drop-shadow(");
				return {
					separate: [
						...document.querySelectorAll(".hedgehog-cloud,.grove"),
					].map((cloud) => ({
						name: cloud.getAttribute("class"),
						proportional: cloud.getAttribute("preserveAspectRatio") !== "none",
						shadow: dropsShadow(cloud),
					})),
					moss: [...document.querySelectorAll(".moss use")].map((cloud) => {
						const drawing = cloud.getBBox(),
							rendered = cloud.getBoundingClientRect();
						const scaleX = rendered.width / drawing.width,
							scaleY = rendered.height / drawing.height;
						return {
							x: cloud.transform.baseVal.getItem(0).matrix.e,
							scaleX,
							scaleY,
							shadow: dropsShadow(cloud),
						};
					}),
				};
			});
			assert.ok(
				drawings.separate.length &&
					drawings.separate.every(
						(cloud) => cloud.proportional && cloud.shadow,
					),
				JSON.stringify(drawings.separate),
			);
			assert.ok(
				drawings.moss.length &&
					drawings.moss.every(
						(cloud) =>
							Math.abs(cloud.scaleX / cloud.scaleY - 1) < 0.02 && cloud.shadow,
					),
				JSON.stringify(drawings.moss),
			);
		},
	});
	registerCase({
		id: "active-plate-light",
		title: "lights the active plate in yellow and keeps portraits alike",
		query: table,
		check: async (width) => {
			assert.ok((await read(portraitLights)).every(Boolean));
			await checkOtherGameReviews({
				games,
				ready,
				address,
				width,
				liveBindings,
				check: async (game) =>
					assert.ok((await read(portraitLights)).every(Boolean), game),
			});
		},
	});
	registerCase({
		id: "game-choice-shadow",
		title: "gives the game choices the window’s shadow",
		query: "?screen=setup&step=players&game=last-card",
		check: async (width) => {
			const shadow = await read(() => {
				const sample = document.createElement("span");
				sample.style.boxShadow = "var(--window-shadow-on-veil)";
				document.body.append(sample);
				const value = getComputedStyle(sample).boxShadow;
				sample.remove();
				return value;
			});
			await openTable({
				page: liveBindings.page,
				query: "?screen=home",
				width,
			});
			assert.deepEqual(
				await read(() => [
					...new Set(
						[...document.querySelectorAll(".games .game")].map(
							(game) => getComputedStyle(game).boxShadow,
						),
					),
				]),
				[shadow],
			);
		},
	});
};

export const registerSuitHandAndPlateCases = ({
	registerCase,
	read,
	table,
	owlAndSpeech,
	games,
	address,
	ready,
	dragCoordinates,
	portraitLights,
	liveBindings,
}) => {
	registerJokerAndSpeechCases({
		registerCase,
		liveBindings,
		read,
		table,
		owlAndSpeech,
		games,
		address,
		ready,
	});
	registerLongHandScrollCases({ registerCase, table, liveBindings, read });
	registerOverflowHandDragCases({
		registerCase,
		table,
		read,
		liveBindings,
		dragCoordinates,
	});
	registerCloudPlateAndChoiceCases({
		registerCase,
		table,
		read,
		portraitLights,
		games,
		liveBindings,
		address,
		ready,
	});
};
