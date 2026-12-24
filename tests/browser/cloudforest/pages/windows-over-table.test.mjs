// With classic scrollbars, a question must not resize the table or its resting cards.
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { browser, sleep } from "../../shared/support/browser-session.mjs";
import {
	pressNext,
	startGame,
	waitForReadyTable,
} from "../support/live-table.mjs";

const prepareLabel = ({ index, frame, first }) => {
	const label = `frame ${index} (question ${frame.open}, ${frame.face})`;
	assert.ok(
		Math.abs(first.width - frame.width) <= ROUNDING,
		`${label}: table width ${first.width} → ${frame.width}`,
	);
	for (const [name, box] of Object.entries(first.pieces))
		sameBox(box, frame.pieces[name], `${label} ${name}`);
	assert.equal(frame.slots.length, first.slots.length);
	for (const [slotIndex, slot] of frame.slots.entries()) {
		assert.equal(slot.id, first.slots[slotIndex].id);
		sameBox(first.slots[slotIndex].box, slot.box, `${label} ${slot.id}`);
	}
	return { label };
};

const checkOldFirstHandsHandFrame = ({ first, frame, label, stepState }) => {
	for (const old of first.hands) {
		const hand = frame.hands.find((seatHand) => seatHand.id === old.id);
		assert.ok(hand, `${label} seat ${old.id}`);
		// A hand may close up after playing a card, and the outgoing/incoming hands change size at handover (B).
		// Compare every unchanged hand, including the actor until its membership changes.
		if (
			hand.acting !== old.acting ||
			hand.cards.map((card) => card.id).join() !==
				old.cards.map((card) => card.id).join()
		)
			continue;
		for (const [cardIndex, card] of hand.cards.entries()) {
			sameBox(
				old.cards[cardIndex].box,
				card.box,
				`${label} seat ${hand.id} ${card.id}`,
			);
			sameBox(old.cards[cardIndex].face, card.face, `${label} face ${card.id}`);
			// The active card can rise on focus; sideways spacing and every waiting place must stand.
			const axes = hand.acting ? 1 : 2;
			sameBox(
				old.cards[cardIndex].centre.slice(0, axes),
				card.centre.slice(0, axes),
				`${label} resting place ${card.id}`,
			);
			stepState.compared++;
		}
	}
};

const ROUNDING = 1;

const SEED = 11;

const seats = 3;

const VIEWS = [
	[1024, 768],
	[1440, 900],
];

const GAMES = ["last-card", "ladder", "collect", "flash"];

// Offset boxes measure layout, not a face's deliberate tilt or the lift of a selected card.
const watchTable = () => {
	const box = (element) => {
		let x = 0,
			y = 0;
		for (let node = element; node; node = node.offsetParent) {
			x += node.offsetLeft;
			y += node.offsetTop;
		}
		return [x, y, element.offsetWidth, element.offsetHeight];
	};
	// A desktop fan uses CSS translation for its layout. The centre of the tilted slot
	// gives its actual place without counting rotation as a size change.
	const centre = (element) => {
		const rect = element.getBoundingClientRect();
		return [
			rect.x + scrollX + rect.width / 2,
			rect.y + scrollY + rect.height / 2,
		];
	};
	const read = () => {
		const table = document.querySelector("#table");
		const question = document.querySelector("#question-window");
		const hands = [...table.querySelectorAll(".seat:not([hidden])")].map(
			(seat) => ({
				id: seat.dataset.seat,
				acting: seat.classList.contains("is-turn"),
				cards: [
					...seat.querySelectorAll(".hand > li:not(.gone,.drawn):has(.card)"),
				].map((slot) => ({
					id: slot.dataset.card,
					box: box(slot),
					centre: centre(slot),
					face: box(slot.querySelector(".card")).slice(2),
				})),
			}),
		);
		const pieces = Object.fromEntries(
			[".deck .stack", ".pile-stack", ".flash-board"].flatMap((selector) => {
				const element = table.querySelector(selector);
				return element?.offsetWidth ? [[selector, box(element)]] : [];
			}),
		);
		return {
			width: table.getBoundingClientRect().width,
			open: question.open,
			face: table.dataset.questionFace,
			hands,
			pieces,
			slots: [...table.querySelectorAll(".flash-board > li")].map((slot) => ({
				id: slot.dataset.card,
				box: box(slot),
			})),
		};
	};
	window.tableFrames = [read()];
	const tick = () => {
		window.tableFrames.push(read());
		window.watchTableFrame = requestAnimationFrame(tick);
	};
	window.watchTableFrame = requestAnimationFrame(tick);
	return true;
};

const sameBox = (was, is, label) => {
	assert.ok(is?.length === was.length, `${label} is present`);
	assert.ok(
		was.every((value, index) => Math.abs(value - is[index]) <= ROUNDING),
		`${label} moved from ${was} to ${is}`,
	);
};

let page;

test.describe("A question leaves the table in place", () => {
	test.beforeAll(async () => {
		page = await browser(Number(process.env.FOREST_BROWSER_PORT ?? 9692), {
			steady: true,
			hideScrollbars: false,
		});
	});
	test.afterAll(async () => {
		await page?.close();
	});
	const createClassicScrollbarCase =
		({ game, width, height }) =>
		async () => {
			await startGame(page, {
				game,
				seats,
				width,
				height,
				seed: SEED,
			});
			await waitForReadyTable(page);
			// The opening deal has ended, but its finite fan transition may still be moving.
			// Begin with the hands at rest; the question and closing motion run normally.
			await page.settle();
			await sleep(250);
			const gutter = await page.js(
				"({space:innerWidth-document.documentElement.clientWidth,overflow:document.documentElement.scrollHeight-innerHeight})",
			);
			assert.ok(
				gutter.space > 0 && gutter.overflow > 0,
				`a classic scrollbar occupies room: ${JSON.stringify(gutter)}`,
			);
			assert.equal(await page.js(`(${watchTable})()`), true);
			let opened = false,
				closed = false;
			for (let presses = 0; presses < 12; presses++) {
				assert.ok(await pressNext(page), "the game offers a next press");
				const open = await page.js(
					'document.querySelector("#question-window").open',
				);
				opened ||= open;
				if (opened && !open) {
					closed = true;
					break;
				}
			}
			await sleep(350);
			const frames = await page.js(
				"cancelAnimationFrame(window.watchTableFrame); window.tableFrames",
			);
			assert.ok(
				opened && closed && frames.length > 5,
				"a complete question was watched",
			);
			assert.ok(
				frames.some((frame) => frame.open && frame.face === "question"),
				"the question face was watched",
			);
			assert.ok(
				frames.some((frame) => frame.open && frame.face === "answer"),
				"the answer face was watched",
			);
			assert.equal(frames.at(-1).open, false);
			assert.deepEqual(page.errors(), []);
			const first = frames[0];
			assert.ok(
				game === "flash"
					? first.slots.length > 0 && first.pieces[".flash-board"]
					: first.hands.length === seats &&
							first.hands.every((hand) => hand.cards.length) &&
							first.pieces[".deck .stack"] &&
							first.pieces[".pile-stack"],
				"the table has its cards and furniture",
			);
			let compared = 0;
			const readCompared = () => {
				return compared;
			};
			const writeCompared = (value) => {
				compared = value;
			};
			for (const [index, frame] of frames.entries()) {
				const { label } = prepareLabel({ index, frame, first });
				checkOldFirstHandsHandFrame({
					first,
					frame,
					label,
					stepState: Object.defineProperties(
						{},
						{
							compared: {
								get: readCompared,
								set: writeCompared,
								enumerable: true,
								configurable: true,
							},
						},
					),
				});
			}
			assert.ok(
				game === "flash" || compared > frames.length,
				"resting hand cards compared throughout",
			);
			process.stdout.write(
				`${
					game +
					" " +
					width +
					": " +
					frames.length +
					" frames, " +
					compared +
					" resting hand card comparisons; gutter " +
					gutter.space +
					" px"
				}\n`,
			);
		};
	for (const [width, height] of VIEWS)
		for (const game of GAMES) {
			test(
				`${game} at ${width} with a classic scrollbar`,
				createClassicScrollbarCase({ game, width, height }),
			);
		}
});
