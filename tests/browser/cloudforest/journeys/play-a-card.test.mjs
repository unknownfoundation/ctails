// Follow a real change of seat, including keyboard activation of the preceding action.
import assert from "node:assert/strict";
import { test, usingBrowser } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { startGame, pressNext } from "../support/live-table.mjs";
import { openTable } from "../support/table-page.mjs";

const waitForNextSeat = async (page, currentCurrent) => {
	const first = await page.js(currentCurrent);
	let next = first;
	for (let press = 0; press < 30 && (!next || next === first); press++) {
		if (!(await pressNext(page, { settled: true }))) break;
		next = await page.js(currentCurrent);
	}
	return { first, next };
};

const checkOk = async ({ cards, stepState }) => {
	assert.ok(
		await stepState.page.js(`document.activeElement===(${livePicks})()[0]`),
		"first playable card has focus",
	);
	assert.ok(
		await stepState.page.js(
			"document.activeElement.checkVisibility({visibilityProperty:true}) && !document.activeElement.closest('[inert]')",
		),
	);
	assert.equal(cards[0].ring, "none");
	await stepState.page.key("Shift");
	await stepState.page.settle();
	const [focused] = await stepState.page.js(appearances);
	assert.equal(focused.raised, true);
	assert.notEqual(focused.ring, "none");
};

const registerPassingTurnLeavesCardRestCases = ({
	createPassingTurnLeavesCardRestCase,
	stepState,
}) => {
	const createTabbingPlayableCardRaisesShowsRingCase =
		({ query, game }) =>
		async () => {
			await openTable({ page: stepState.page, query, width: 1440 });
			await stepState.page.send("Input.dispatchMouseEvent", {
				type: "mouseMoved",
				x: 0,
				y: 0,
			});
			const focus =
				"document.activeElement.matches('.pick:enabled:focus-visible:not([data-quiet-focus])')";
			for (let tab = 0; tab < 100 && !(await stepState.page.js(focus)); tab++)
				await stepState.page.key("Tab");
			await stepState.page.settle();
			assert.ok(
				await stepState.page.js(focus),
				`${game} keyboard reaches a playable card`,
			);
			const id = await stepState.page.js(
				"document.activeElement.closest('li').dataset.card",
			);
			assert.deepEqual(
				(await stepState.page.js(appearances))
					.filter((card) => card.raised)
					.map((card) => card.id),
				[id],
			);
			assert.ok(
				await stepState.page.js(
					"parseFloat(getComputedStyle(document.activeElement).outlineWidth)>0",
				),
			);
		};
	const createPlayableCardActingPlateHaveSameCase =
		({ query, game }) =>
		async () => {
			await openTable({ page: stepState.page, query, width: 1440 });
			const { gold, plate, cards, decks } = await stepState.page.js(
				`(${playableEdges})()`,
			);
			assert.deepEqual(plate, gold);
			assert.ok(cards.length > 0, `${game} has a playable card`);
			for (const edge of cards) {
				if (game === "flash")
					assert.equal(
						edge[1],
						"none",
						"Flash's board cards carry no playable edge",
					);
				else assert.deepEqual(edge, gold, `${game} playable card edge`);
			}
			// the deck is no action while a card is to be played; it is pressed only for the refill that a right answer owes
			assert.deepEqual(
				decks,
				[],
				`${game} offers no deck action before an answer`,
			);
		};
	for (const [game, query] of Object.entries(games)) {
		test(
			`passing the turn leaves every card at rest in ${game}`,
			createPassingTurnLeavesCardRestCase({ game }),
		);
		test(
			`tabbing to a playable card raises it and shows its ring in ${game}`,
			createTabbingPlayableCardRaisesShowsRingCase({ query, game }),
		);
		test(
			"every playable card and the acting plate have the same gold edge in " +
				game +
				(game === "flash" ? ", and the board carries none" : ""),
			createPlayableCardActingPlateHaveSameCase({ query, game }),
		);
	}
};

const registerTouchHandoverFocusesLeavesHandCases = ({ stepState }) => {
	const createTouchHandoverFocusesLeavesHandRestCase =
		({ state, target }) =>
		async (t) => {
			await openTable({
				page: stepState.page,
				query: `?screen=table&game=last-card&state=${state}`,
				width: 360,
			});
			await stepState.page.send("Emulation.setTouchEmulationEnabled", {
				enabled: true,
			});
			t.after(() =>
				stepState.page.send("Emulation.setTouchEmulationEnabled", {
					enabled: false,
				}),
			);
			const previous = await stepState.page.js(
				"document.querySelector('.seat.is-turn').dataset.seat",
			);
			await tap(stepState.page, "#question-window [data-game-go=next]");
			const focused =
				state === "king-answered"
					? "document.activeElement.matches('#draw-card:enabled')"
					: `document.activeElement===(${livePicks})()[0]`;
			const handedOver = `(${current}) && (${current})!==${JSON.stringify(previous)} &&
        (${focused}) && document.activeElement.checkVisibility()`;
			for (
				let wait = 0;
				wait < 100 && !(await stepState.page.js(handedOver));
				wait++
			)
				await sleep(50);
			assert.ok(
				await stepState.page.js(handedOver),
				`the new seat has focus on the ${target}`,
			);
			const cards =
				await stepState.page.js(`[...document.querySelectorAll('.seat.is-turn .hand .pick')].filter(button=>button.checkVisibility())
        .map(button=>({disabled:button.disabled,...(${cardAppearance})(button)}))`);
			assert.ok(cards.length > 0);
			if (state === "king-answered")
				assert.ok(cards.every((card) => card.disabled));
			for (const card of cards) {
				assert.equal(card.raised, false);
				assert.equal(card.shadow, card.restingShadow);
				assert.equal(card.ring, "none");
			}
		};
	for (const [state, target] of [
		["king-answered", "deck"],
		["right", "first playable card"],
	]) {
		test(
			"a touch handover focuses the " +
				target +
				" after " +
				state +
				" and leaves the hand at rest",
			usingBrowser(
				createTouchHandoverFocusesLeavesHandRestCase({ state, target }),
			),
		);
	}
	const createFirstTapRaisesOutlinesPickedHandCase =
		({ game, width }) =>
		async () => {
			await openTable({ page: stepState.page, query: games[game], width });
			await stepState.page.send("Emulation.setTouchEmulationEnabled", {
				enabled: true,
			});
			const firstCard = ".seat.is-turn .hand .pick:enabled";
			const id = await tap(stepState.page, firstCard);
			const picked = await stepState.page.js(
				"document.querySelector('.hand > li.picked')?.dataset.card",
			);
			assert.equal(picked, id);
			const card = (await stepState.page.js(appearances)).find(
				(targetCard) => targetCard.id === id,
			);
			assert.equal(card.raised, true);
			assert.deepEqual(card.edge, card.raisedEdge);
			assert.equal(card.shadow, card.raisedShadow);
			const questionHidden =
				"document.querySelector('#question-window').hidden";
			assert.ok(await stepState.page.js(questionHidden));
			assert.equal(await tap(stepState.page, firstCard), id);
			for (
				let wait = 0;
				wait < 50 && (await stepState.page.js(questionHidden));
				wait++
			)
				await sleep(40);
			assert.equal(await stepState.page.js(questionHidden), false);
		};
	for (const width of [360, 1440]) {
		for (const game of ["last-card", "collect"])
			test(
				"the first tap raises and outlines the picked hand card in " +
					game +
					" at " +
					width,
				createFirstTapRaisesOutlinesPickedHandCase({ game, width }),
			);
	}
};

const games = {
	"last-card": "?screen=table&game=last-card&state=your-turn",
	ladder: "?screen=table&game=ladder&state=your-turn",
	collect: "?screen=table&game=collect&state=your-turn",
	flash: "?screen=table&game=flash&state=your-turn",
};

const current =
	"document.querySelector('#question-window').hidden && document.querySelector('.seat[aria-current=true]')?.dataset.seat";

const playableEdges = () => {
	const edge = (node) => {
		const style = getComputedStyle(node);
		return [style.outlineColor, style.outlineStyle, style.outlineWidth];
	};
	const plate = document.querySelector(".seat[aria-current=true] .plate");
	const buttons = [
		...document.querySelectorAll("#table button:enabled"),
	].filter((button) => button.checkVisibility() && !button.closest("[inert]"));
	const faces = buttons
		.filter((button) => button.classList.contains("pick"))
		.map((button) => button.querySelector(".card"));
	const decks = buttons.filter((button) => button.matches("#draw-card"));
	const sample = document.createElement("span");
	sample.style.outline = "var(--edge-play) solid var(--gold)";
	plate.append(sample);
	const gold = edge(sample);
	sample.remove();
	return {
		gold,
		plate: edge(plate),
		cards: faces.map(edge),
		decks: decks.map(edge),
	};
};

// Read the face and its slot: hand rows lift the slot, board cards lift the face.
const cardAppearance = (button) => {
	const face = button.querySelector(".card"),
		row = button.closest("li");
	const faceStyle = getComputedStyle(face);
	const sample = document.createElement("span");
	// a risen card keeps the playable edge it has at rest: only its shadow rises
	sample.style.cssText =
		"outline:var(--edge-play) solid var(--gold);box-shadow:var(--shadow-risen)";
	face.append(sample);
	const style = getComputedStyle(sample);
	const edge = (node) => [
		node.outlineColor,
		node.outlineStyle,
		node.outlineWidth,
	];
	const raisedEdge = edge(style),
		raisedShadow = style.boxShadow;
	sample.style.boxShadow = "var(--shadow-lying)";
	const restingShadow = style.boxShadow;
	sample.remove();
	const lifted = (node) =>
		parseFloat(getComputedStyle(node).translate.split(" ")[1]) < 0;
	return {
		id: row.dataset.card,
		raised: lifted(face) || lifted(row),
		shadow: faceStyle.boxShadow,
		edge: edge(faceStyle),
		raisedEdge,
		raisedShadow,
		restingShadow,
		ring: getComputedStyle(button).outlineStyle,
	};
};

const livePicks = () => {
	return [...document.querySelectorAll("#table .pick:enabled")].filter(
		(button) =>
			!button.closest("[inert]") &&
			button.checkVisibility({ visibilityProperty: true }),
	);
};

const appearances = `(${livePicks})().map(${cardAppearance})`;

const reachablePoint = (selector) => {
	const button = document.querySelector(selector);
	button.scrollIntoView({
		block: "center",
		inline: "center",
		behavior: "instant",
	});
	const box = button.getBoundingClientRect(),
		y = box.top + box.height / 2;
	const exposed = [];
	for (
		let x = Math.ceil(Math.max(0, box.left));
		x < Math.min(innerWidth, box.right);
		x++
	) {
		if (button.contains(document.elementFromPoint(x, y))) exposed.push(x);
	}
	if (!exposed.length) throw Error(`No exposed part of ${selector}`);
	return {
		x: exposed[Math.floor(exposed.length / 2)],
		y,
		id: button.closest("li")?.dataset.card,
	};
};

const tap = async (page, selector) => {
	const { x, y, id } = await page.js(
		`(${reachablePoint})(${JSON.stringify(selector)})`,
	);
	await page.send("Input.dispatchTouchEvent", {
		type: "touchStart",
		touchPoints: [{ x, y }],
	});
	await page.send("Input.dispatchTouchEvent", {
		type: "touchEnd",
		touchPoints: [],
	});
	await page.settle();
	return id;
};

test.describe("Playable cards at the table", () => {
	const previewSession = { page: undefined };
	openTablePreview((preview) => {
		previewSession.page = preview;
	});
	const createPassingTurnLeavesCardRestCase =
		({ game }) =>
		async () => {
			await startGame(previewSession.page, {
				game,
				seats: 2,
				width: 1440,
				height: 900,
				seed: 17,
			});
			await previewSession.page.send("Input.dispatchMouseEvent", {
				type: "mouseMoved",
				x: 0,
				y: 0,
			});
			for (
				let wait = 0;
				wait < 150 &&
				(await previewSession.page.js(
					"document.querySelector('#table').hasAttribute('data-moving')",
				));
				wait++
			)
				await sleep(40);
			const { first, next } = await waitForNextSeat(
				previewSession.page,
				current,
			);
			assert.ok(
				first && next && next !== first,
				`${game} passed to another seat with its hand ready`,
			);
			// The new hand paints before the outgoing turn light finishes and focus is handed over.
			const ready = `(() => {const first=(${livePicks})()[0];return !first || first===document.activeElement})()`;
			for (
				let wait = 0;
				wait < 50 && !(await previewSession.page.js(ready));
				wait++
			)
				await sleep(40);
			const allAtRest =
				await previewSession.page.js(`[...document.querySelectorAll('.hand .card,.flash-board .card')].filter(face=>face.checkVisibility())
        .every(face=>[face,face.closest('li')].every(node=>!(parseFloat(getComputedStyle(node).translate.split(' ')[1])<0)))`);
			assert.ok(allAtRest, "every visible card stays at rest");
			const cards = await previewSession.page.js(appearances);
			assert.deepEqual(
				cards
					.filter((card) => card.raised || card.shadow !== card.restingShadow)
					.map((card) => card.id),
				[],
			);
			if (cards.length) {
				await checkOk({
					cards,
					stepState: previewSession,
				});
			} else {
				assert.ok(
					await previewSession.page.js(
						"document.activeElement.matches('#draw-card:enabled')",
					),
				);
			}
		};
	registerPassingTurnLeavesCardRestCases({
		createPassingTurnLeavesCardRestCase,
		stepState: previewSession,
	});
	registerTouchHandoverFocusesLeavesHandCases({
		stepState: previewSession,
	});
});
