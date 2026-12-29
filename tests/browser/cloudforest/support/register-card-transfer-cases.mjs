import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	DRAW_FLIGHT,
	FLIGHT_SHADOW,
	FOLD_TIME,
	KING_PHONE_STEPS,
	PHONE_HAND_STEP,
	PHONE_RAIL_WIDTH,
	TABLE_VIEWPORTS,
	TURN_STAGES,
	VERDICT_TIME,
} from "./forest-case-values.mjs";
import { TABLE } from "./forest-checkpoint-actions.mjs";
import {
	enabled,
	exists,
	move,
	QUESTION,
	shown,
} from "./forest-page-observations.mjs";

const prepareFirst = async ({ page, state }) => {
	const first = ".seat.is-turn button.pick:has([data-playable])";
	const next = move("next");
	await page.open(`?screen=table&game=last-card&state=${state}`);
	await page.read(() => {
		const original = Element.prototype.animate;
		const light = document.querySelector(".turn-light");
		const table = document.querySelector("#table");
		const pools = document.querySelector(".action-lights");
		const lightColour = getComputedStyle(
			document.querySelector(".glow"),
		).backgroundColor;
		const readLight = () => ({
			actor: table.querySelector(".seat.is-turn")?.dataset.seat,
			hand: getComputedStyle(light).backgroundColor === lightColour,
			deck: [...pools.querySelectorAll('[data-key="deck"]')].some(
				(pool) => getComputedStyle(pool).backgroundColor === lightColour,
			),
		});
		const trace = { motions: [], fades: [], initial: readLight() };
		window.turnTrace = trace;
		window.readTurnLight = readLight;
		table.addEventListener("transitionrun", (event) => {
			if (
				event.target.matches(".turn-light,.action-light") &&
				event.propertyName === "opacity"
			) {
				trace.fades.push(event.propertyName);
			}
		});
		Element.prototype.animate = {
			animate(...args) {
				const motion = original.apply(this, args);
				if (
					this.matches(".turn-light,.action-light") &&
					(Array.isArray(args[0]) ? args[0] : [args[0]]).some((frame) =>
						Object.hasOwn(frame, "opacity"),
					)
				) {
					trace.fades.push("opacity");
				}
				if (
					!this.matches(
						".top-card.in-flight,.dealing-card,#question-window,#question-window .question-body",
					)
				)
					return motion;
				const row = {
					at: performance.now(),
					window: document.querySelector("#question-window").open,
					target: this.className,
					duration: motion.effect.getTiming().duration,
					delay: motion.effect.getTiming().delay,
					easing: motion.effect.getTiming().easing,
					shadow: getComputedStyle(this.querySelector(".card") ?? this)
						.boxShadow,
					size: [this.offsetWidth, this.offsetHeight],
					light: readLight(),
					keys: [...new Set(args[0].flatMap(Object.keys))].filter(
						(key) => key !== "offset",
					),
				};
				trace.motions.push(row);
				if (this.matches(".dealing-card")) {
					row.lightWhileMoving = [row.light];
					const sample = () => {
						if (motion.playState !== "running") return;
						row.lightWhileMoving.push(readLight());
						requestAnimationFrame(sample);
					};
					requestAnimationFrame(sample);
				}
				motion.finished.then(() => {
					row.end = performance.now();
				});
				return motion;
			},
		}.animate;
	});
	return { first, next };
};

const prepareStateChoosePageFocusFirst = async ({
	state,
	page,
	first,
	next,
}) => {
	if (state === "your-turn") {
		await page.focus(first);
		await page.key("Enter");
		await page.until(
			shown,
			"?screen=table&game=last-card&state=your-turn did not open a question",
			QUESTION,
		);
		const question = await page.read(() => {
			const panel = document.querySelector(".question-panel");
			const choices = [...panel.querySelectorAll(".choice-item button")];
			const pair = panel.querySelector('[data-label="question.pickCount"]');
			return { count: choices.length, required: pair ? 2 : 1 };
		});
		assert.ok(question.count >= 2);
		for (let pick = 1; pick <= question.required; pick++) {
			await page.click(`${QUESTION} .choice-item:nth-child(${pick}) button`);
		}
		await page.until(
			enabled,
			"the needed picks enable Choose",
			`${QUESTION} .confirm`,
		);
		await page.press(`${QUESTION} .confirm`, exists, next);
		assert.equal((await page.active(TABLE)).dataset.verdict, "wrong");
		await page.until(
			(duration) =>
				window.turnTrace.motions.some(
					(row) =>
						row.duration === duration &&
						row.end &&
						row.target === "question-body",
				),
			"The verdict fade did not finish",
			VERDICT_TIME,
		);
	}
	await page.read(() => {
		window.turnTrace.continueAt = performance.now();
	});
	await page.press(
		next,
		() => !document.querySelector("#question-window").open,
	);
	const count = state === "king-answered" ? 2 : 1;
	const owing = await page.until(
		() =>
			!document.querySelector("#table[data-moving]") && window.readTurnLight(),
		"The question did not leave the owed deck press",
	);
	assert.deepEqual(
		await page.read(() =>
			window.turnTrace.motions.filter((row) => row.target === "dealing-card"),
		),
		[],
	);
	for (let press = 1; press <= count; press++) {
		await page.press(
			"#draw-card",
			(n) =>
				window.turnTrace.motions.filter(
					(row) => row.target === "dealing-card" && row.end,
				).length === n,
			press,
		);
	}
	const nextLight = await page.until(
		() =>
			!document.querySelector("#table[data-moving]") && window.readTurnLight(),
		"The last transfer did not settle",
	);
	const trace = await page.read(() => window.turnTrace);
	const draws = trace.motions.filter((row) => row.target === "dealing-card");
	const fold = trace.motions.find((row) => row.duration === FOLD_TIME);
	assert.ok(
		fold?.end >= trace.continueAt,
		"The question must fold after Continue",
	);
	return { count, owing, nextLight, trace, draws, fold };
};

const checkOk = ({ draws, fold, trace, count, owing, nextLight, state }) => {
	assert.ok(
		draws.every(
			(row) =>
				!row.window &&
				row.at >= fold.end &&
				row.shadow === FLIGHT_SHADOW &&
				row.size.every((length) => length > 0) &&
				row.easing === "cubic-bezier(0.16, 1, 0.3, 1)" &&
				row.keys.every((key) => ["opacity", "transform"].includes(key)),
		),
		`The transfer must start after the question folds ${JSON.stringify(trace)}`,
	);
	assert.equal(draws.length, count);
	assert.deepEqual(
		draws.map((row) => [row.duration, row.delay]),
		Array(count).fill(DRAW_FLIGHT),
	);
	assert.ok(
		draws.every((row, i) => i === 0 || row.at >= draws[i - 1].end),
		"each separate press starts a new flight",
	);
	assert.ok(
		owing.deck && !owing.hand,
		"only the owed deck press is lit between the fold and the draw",
	);
	assert.ok(
		nextLight.hand && !nextLight.deck,
		"only the ready hand is lit after the last transfer",
	);
	assert.notEqual(
		nextLight.actor,
		trace.initial.actor,
		"the next seat takes the turn",
	);
	const receiver =
		state === "your-turn" ? trace.initial.actor : nextLight.actor;
	assert.equal(owing.actor, receiver, "the card is owed by the receiving seat");
	assert.ok(
		draws.every(
			(row) =>
				row.lightWhileMoving.length > 1 &&
				row.lightWhileMoving.every(
					(sample) => sample.actor === receiver && (sample.hand || sample.deck),
				),
		),
		"the receiving seat stays in turn with its hand or deck lit throughout each press",
	);
	assert.ok(
		trace.motions.every(
			(row) =>
				row.easing === "cubic-bezier(0.16, 1, 0.3, 1)" &&
				row.keys.every((key) => ["opacity", "transform"].includes(key)),
		),
		JSON.stringify(trace),
	);
	assert.deepEqual(trace.fades, [], "the table pools change without fading");
	if (state === "your-turn") {
		assert.equal(trace.motions[0].shadow, FLIGHT_SHADOW);
		assert.deepEqual(
			trace.motions.map((row) => row.duration),
			TURN_STAGES,
		);
		assert.ok(
			trace.motions
				.slice(1)
				.every((row, index) => row.at >= trace.motions[index].end),
			"A turn stage began before the previous stage finished " +
				JSON.stringify(trace),
		);
	}
};

export const registerCardTransferCases = ({ testAtViews, page }) => {
	for (const state of ["your-turn", "king-answered"])
		testAtViews({
			name:
				"?screen=table&game=last-card&state=" +
				state +
				" transfers one card per press after the question folds",
			views: TABLE_VIEWPORTS,
			run: async ({ mobile }) => {
				const { first, next } = await prepareFirst({ page, state });
				const { count, owing, nextLight, trace, draws, fold } =
					await prepareStateChoosePageFocusFirst({ state, page, first, next });
				checkOk({ draws, fold, trace, count, owing, nextLight, state });
				if (mobile && state === "king-answered") {
					const rail = await page.read(() => {
						const hand = document.querySelector(".seat.is-turn .hand");
						const cards = [...hand.children].map((card) =>
							card.getBoundingClientRect(),
						);
						const steps = cards
							.slice(1)
							.map((card, index) => card.left - cards[index].left);
						hand.scrollLeft = hand.scrollWidth;
						return {
							width: hand.clientWidth,
							scroll: hand.scrollWidth,
							steps,
							scrolled: hand.scrollLeft,
							lastFace:
								hand.lastElementChild.querySelector(".card").offsetWidth,
						};
					});
					const lastFace = tableLayout.hand.stackedCardWidth;
					const scroll = lastFace + KING_PHONE_STEPS.length * PHONE_HAND_STEP;
					assert.deepEqual(
						rail,
						{
							width: PHONE_RAIL_WIDTH,
							scroll,
							steps: KING_PHONE_STEPS,
							scrolled: scroll - PHONE_RAIL_WIDTH,
							lastFace,
						},
						"King opens the eight-card rail",
					);
				}
			},
		});
};
