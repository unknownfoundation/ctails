// Follow a real change of seat, including keyboard activation of the preceding action.
import assert from "node:assert/strict";
import { test, usingBrowser } from "../../shared/register-case.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { sleep } from "../../shared/browser-session.mjs";
import { startGame, pressNext } from "./live-table.mjs";
import { openTable } from "./table-page.mjs";

const games = {
	"last-card": "?state=choose",
	ladder: "?game=ladder&state=choose",
	collect: "?game=collect&state=ready",
	flash: "?game=flash&state=pick",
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
	if (!exposed.length) throw Error("No exposed part of " + selector);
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
	let page;
	openTablePreview((preview) => {
		page = preview;
	});
	for (const [game, query] of Object.entries(games)) {
		test(
			"S1.07 passing the turn leaves every card at rest in " + game,
			async () => {
				await startGame(page, {
					game,
					seats: 2,
					width: 1440,
					height: 900,
					seed: 17,
				});
				await page.send("Input.dispatchMouseEvent", {
					type: "mouseMoved",
					x: 0,
					y: 0,
				});
				for (
					let wait = 0;
					wait < 150 &&
					(await page.js(
						"document.querySelector('#table').hasAttribute('data-moving')",
					));
					wait++
				)
					await sleep(40);
				const first = await page.js(current);
				let next = first;
				for (let press = 0; press < 30 && (!next || next === first); press++) {
					if (!(await pressNext(page, { settled: true }))) break;
					next = await page.js(current);
				}
				assert.ok(
					first && next && next !== first,
					game + " passed to another seat with its hand ready",
				);
				// The new hand paints before the outgoing turn light finishes and focus is handed over.
				const ready = `(() => {const first=(${livePicks})()[0];return !first || first===document.activeElement})()`;
				for (let wait = 0; wait < 50 && !(await page.js(ready)); wait++)
					await sleep(40);
				const allAtRest =
					await page.js(`[...document.querySelectorAll('.hand .card,.flash-board .card')].filter(face=>face.checkVisibility())
        .every(face=>[face,face.closest('li')].every(node=>!(parseFloat(getComputedStyle(node).translate.split(' ')[1])<0)))`);
				assert.ok(allAtRest, "every visible card stays at rest");
				const cards = await page.js(appearances);
				assert.deepEqual(
					cards
						.filter((card) => card.raised || card.shadow !== card.restingShadow)
						.map((card) => card.id),
					[],
				);
				if (cards.length) {
					assert.ok(
						await page.js(`document.activeElement===(${livePicks})()[0]`),
						"first playable card has focus",
					);
					assert.ok(
						await page.js(
							"document.activeElement.checkVisibility({visibilityProperty:true}) && !document.activeElement.closest('[inert]')",
						),
					);
					assert.equal(cards[0].ring, "none");
					await page.key("Shift");
					await page.settle();
					const [focused] = await page.js(appearances);
					assert.equal(focused.raised, true);
					assert.notEqual(focused.ring, "none");
				} else {
					assert.ok(
						await page.js(
							"document.activeElement.matches('#draw-card:enabled')",
						),
					);
				}
			},
		);
		test(
			"S1.07 tabbing to a playable card raises it and shows its ring in " +
				game,
			async () => {
				await openTable(page, query, 1440);
				await page.send("Input.dispatchMouseEvent", {
					type: "mouseMoved",
					x: 0,
					y: 0,
				});
				const focus =
					"document.activeElement.matches('.pick:enabled:focus-visible:not([data-quiet-focus])')";
				for (let tab = 0; tab < 100 && !(await page.js(focus)); tab++)
					await page.key("Tab");
				await page.settle();
				assert.ok(
					await page.js(focus),
					game + " keyboard reaches a playable card",
				);
				const id = await page.js(
					"document.activeElement.closest('li').dataset.card",
				);
				assert.deepEqual(
					(await page.js(appearances))
						.filter((card) => card.raised)
						.map((card) => card.id),
					[id],
				);
				assert.ok(
					await page.js(
						"parseFloat(getComputedStyle(document.activeElement).outlineWidth)>0",
					),
				);
			},
		);
		test(
			"S1.08 every playable card and the acting plate have the same gold edge in " +
				game +
				(game === "flash" ? ", and the board carries none" : ""),
			async () => {
				await openTable(page, query, 1440);
				const { gold, plate, cards, decks } = await page.js(
					"(" + playableEdges + ")()",
				);
				assert.deepEqual(plate, gold);
				assert.ok(cards.length > 0, game + " has a playable card");
				for (const edge of cards) {
					if (game === "flash")
						assert.equal(
							edge[1],
							"none",
							"Flash's board cards carry no playable edge",
						);
					else assert.deepEqual(edge, gold, game + " playable card edge");
				}
				// the deck is no action while a card is to be played; it is pressed only for the refill that a right answer owes
				assert.deepEqual(
					decks,
					[],
					game + " offers no deck action before an answer",
				);
			},
		);
	}
	for (const [state, target] of [
		["king", "deck"],
		["right", "first playable card"],
	]) {
		test(
			"a touch handover focuses the " +
				target +
				" after " +
				state +
				" and leaves the hand at rest",
			usingBrowser(async (t) => {
				await openTable(page, "?state=" + state, 360);
				await page.send("Emulation.setTouchEmulationEnabled", {
					enabled: true,
				});
				t.after(() =>
					page.send("Emulation.setTouchEmulationEnabled", { enabled: false }),
				);
				const previous = await page.js(
					"document.querySelector('.seat.is-turn').dataset.seat",
				);
				await tap(page, "#question-window [data-game-go=next]");
				const focused =
					state === "king"
						? "document.activeElement.matches('#draw-card:enabled')"
						: `document.activeElement===(${livePicks})()[0]`;
				const handedOver = `(${current}) && (${current})!==${JSON.stringify(previous)} &&
        (${focused}) && document.activeElement.checkVisibility()`;
				for (let wait = 0; wait < 100 && !(await page.js(handedOver)); wait++)
					await sleep(50);
				assert.ok(
					await page.js(handedOver),
					"the new seat has focus on the " + target,
				);
				const cards =
					await page.js(`[...document.querySelectorAll('.seat.is-turn .hand .pick')].filter(button=>button.checkVisibility())
        .map(button=>({disabled:button.disabled,...(${cardAppearance})(button)}))`);
				assert.ok(cards.length > 0);
				if (state === "king") assert.ok(cards.every((card) => card.disabled));
				for (const card of cards) {
					assert.equal(card.raised, false);
					assert.equal(card.shadow, card.restingShadow);
					assert.equal(card.ring, "none");
				}
			}),
		);
	}
	for (const width of [360, 1440]) {
		for (const game of ["last-card", "collect"])
			test(
				"the first tap raises and outlines the picked hand card in " +
					game +
					" at " +
					width,
				async () => {
					await openTable(page, games[game], width);
					await page.send("Emulation.setTouchEmulationEnabled", {
						enabled: true,
					});
					const firstCard = ".seat.is-turn .hand .pick:enabled";
					const id = await tap(page, firstCard);
					const picked = await page.js(
						"document.querySelector('.hand > li.picked')?.dataset.card",
					);
					assert.equal(picked, id);
					const card = (await page.js(appearances)).find(
						(card) => card.id === id,
					);
					assert.equal(card.raised, true);
					assert.deepEqual(card.edge, card.raisedEdge);
					assert.equal(card.shadow, card.raisedShadow);
					const questionHidden =
						"document.querySelector('#question-window').hidden";
					assert.ok(await page.js(questionHidden));
					assert.equal(await tap(page, firstCard), id);
					for (
						let wait = 0;
						wait < 50 && (await page.js(questionHidden));
						wait++
					)
						await sleep(40);
					assert.equal(await page.js(questionHidden), false);
				},
			);
	}
});
