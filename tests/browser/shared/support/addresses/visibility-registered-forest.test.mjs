// The readiness of a registered Cloud Forest state is judged at the width its address asks for.
import assert from "node:assert/strict";
import { it } from "node:test";

import {
	buildForestAt,
	painted,
} from "./fixtures/registered-visibility-fixture.mjs";
import { reachedState } from "./registered.mjs";

const forestAt = buildForestAt(reachedState);

it("the Collect deck ending shows two shared first places with exact list entries", () => {
	const address =
		"cloudforest/index.html?screen=end&game=collect&seats=4&finish=decks-empty&places=two-share-first";
	const collect = ({
		score,
		right,
		scoreText,
		rightText,
		endGame = "collect",
		identifiesSeats = true,
		reason = "The last deck ran out.",
	} = {}) =>
		forestAt(address, {
			screen: "end",
			elements: {
				"#end": { dataset: { game: endGame } },
				"#table": { dataset: { game: "collect" } },
				"#end .end-owl": { textContent: reason },
				"#end-again": painted,
				"#end-other": painted,
			},
			list: {
				"#end .end-seat": [
					["1", "1", "3", "3"],
					["3", "1", "3", "3"],
					["2", "3", "2", "2"],
					["4", "4", "1", "1"],
				].map(([seat, place, entries, answers]) => ({
					dataset: {
						seat: identifiesSeats ? seat : undefined,
						place,
						score: score ?? entries,
						right: right ?? answers,
					},
					querySelector: (selector) =>
						({
							".end-seat-name": { textContent: `Player ${seat}` },
							".end-seat-score": {
								...painted,
								textContent:
									(scoreText ?? entries) +
									(entries === "1" ? " entry filled" : " entries filled"),
							},
							".end-seat-right": {
								...painted,
								textContent: `${rightText ?? answers} right`,
							},
						})[selector] ?? null,
				})),
			},
		});
	assert.equal(collect(), true);
	assert.equal(collect({ score: "99" }), false);
	assert.equal(collect({ reason: "The list is complete." }), false);
	assert.equal(collect({ right: "99" }), false);
	assert.equal(collect({ scoreText: "99" }), false);
	assert.equal(collect({ rightText: "99" }), false);
	assert.equal(collect({ endGame: null, score: "99" }), false);
	assert.equal(collect({ identifiesSeats: false }), false);
});

it("the specified game and seats reach setup and the ready table", () => {
	const setup = (game, seats) =>
		forestAt(
			"cloudforest/index.html?screen=setup&step=game&game=collect&seats=3",
			{
				screen: "setup",
				elements: {
					'#set[data-page="2"]': painted,
					"#set": { dataset: { game, seats } },
				},
			},
		);
	const ready = (engine, seats, gameState) =>
		forestAt(
			"cloudforest/index.html?screen=table&game=collect&state=your-turn&seats=3",
			{
				elements: {
					"#table": { dataset: { game: engine, seats, gameState: gameState } },
				},
			},
		);
	assert.equal(setup("collect", "3"), true);
	assert.equal(setup("collect", "4"), false);
	assert.equal(setup("ladder", "3"), false);
	assert.equal(ready("collect", "3", "ready"), true);
	assert.equal(ready("collect", "2", "ready"), false);
	assert.equal(ready("collect", "3", "pick"), false);
	assert.equal(ready("ladder", "3", "ready"), false);
});

it("the selected seat acts and the requested pause cover stays distinct", () => {
	const table = (address, { gameState, seat, cover }) =>
		forestAt(`cloudforest/index.html${address}`, {
			elements: {
				"#table": {
					dataset: { game: "last-card", gameState: gameState, cover },
				},
				"#table .seat.is-turn": { dataset: { seat: seat } },
			},
		});
	assert.equal(
		table("?screen=table&game=last-card&state=your-turn&turn=2", {
			gameState: "choose",
			seat: "2",
		}),
		true,
	);
	assert.equal(
		table("?screen=table&game=last-card&state=your-turn&turn=2", {
			gameState: "choose",
			seat: "1",
		}),
		false,
	);
	assert.equal(
		table("?screen=table&game=last-card&state=question&pause=pressed", {
			gameState: "played",
			cover: "paused",
		}),
		true,
	);
	assert.equal(
		table("?screen=table&game=last-card&state=question&pause=pressed", {
			gameState: "played",
			cover: "away",
		}),
		false,
	);
});

it("reaches a requested setup dialog only after the table script is ready", () => {
	const address =
		"cloudforest/index.html?screen=setup&step=players&game=last-card&dialog=about";
	const elements = {
		"#about": painted,
		'#set[data-page="1"]': painted,
		"#set": { dataset: { game: "last-card", seats: "2" } },
	};
	const setup = (options) =>
		forestAt(address, { screen: "setup", elements, ...options });
	assert.equal(setup({}), true);
	assert.equal(setup({ scripted: false }), false);
	assert.equal(setup({ opening: true }), false);
	assert.equal(setup({ elements: { ...elements, "#about": null } }), false);
	assert.equal(
		setup({
			elements: {
				...elements,
				".page-notice[data-kind=error]:popover-open": painted,
			},
		}),
		false,
	);
});

it("the plain and blocked-storage addresses show their own setup controls", () => {
	const elements = { ".game-open[data-game=last-card]": painted };
	const setup = (query, controls) =>
		forestAt(`cloudforest/index.html${query}`, {
			screen: "setup",
			elements: controls,
		});
	assert.equal(setup("", elements), true);
	assert.equal(
		setup(
			"?screen=table&game=last-card&state=your-turn&notice=progress-lost",
			elements,
		),
		false,
	);
	assert.equal(
		setup("?screen=home&notice=storage-unavailable", elements),
		false,
	);
	assert.equal(
		setup("?screen=home&notice=storage-unavailable", {
			...elements,
			'.page-notice:popover-open [data-label="notice.store"]': painted,
		}),
		true,
	);
	assert.equal(setup("?screen=home&notice=other-tab", elements), false);
	assert.equal(
		setup("?screen=home&notice=other-tab", {
			...elements,
			'.page-notice:popover-open [data-label="notice.tabs"]': painted,
		}),
		true,
	);
	assert.equal(
		forestAt(
			"cloudforest/index.html?screen=table&game=last-card&state=your-turn&notice=progress-lost",
			{
				screen: "play",
				elements: {
					"#table": { dataset: { game: "last-card", gameState: "choose" } },
					'.page-notice:popover-open [data-label="notice.lost"]': painted,
				},
			},
		),
		true,
	);
	assert.equal(
		forestAt(
			"cloudforest/index.html?screen=table&game=last-card&state=your-turn&notice=progress-lost",
			{
				screen: "play",
				elements: {
					"#table": { dataset: { game: "last-card", gameState: "choose" } },
					"#table[data-opening-deal]": painted,
					'.page-notice:popover-open [data-label="notice.lost"]': painted,
				},
			},
		),
		false,
	);
	assert.equal(setup("?screen=home", elements), true);
});

it("the Ladder choose review shows its real turn and its playing table", () => {
	const check = (turn, seat) =>
		forestAt(
			`cloudforest/index.html?screen=table&game=ladder&state=your-turn&turn=${turn}`,
			{
				elements: {
					"#table": { dataset: { game: "ladder", gameState: "choose" } },
					"#table .seat.is-turn": { dataset: { seat: seat } },
				},
			},
		);
	assert.equal(check("2", "2"), true);
	assert.equal(check("2", "1"), false);
});

it("a rules address needs its own game and visible rules", () => {
	const rules = (extra) =>
		forestAt("cloudforest/rules-ladder.html", {
			elements: {
				main: { dataset: { game: "ladder" } },
				"main h1": { ...painted, textContent: "Ladder" },
				"main .rules-page": painted,
				...extra,
			},
		});
	assert.equal(rules({}), true);
	assert.equal(rules({ main: { dataset: { game: "collect" } } }), false);
	assert.equal(rules({ "main h1": { ...painted, textContent: "" } }), false);
	assert.equal(rules({ "main .rules-page": null }), false);
});

it("a question needs a painted prompt and controls", () => {
	const prompt = "#question-window #question-heading";
	const controls =
		"#question-window :is(.question-actions button, .choices button, .letters li)";
	const question = (extra) =>
		forestAt(
			"cloudforest/index.html?screen=table&game=collect&state=question",
			{
				elements: {
					[prompt]: { ...painted, textContent: "Name the service" },
					[controls]: painted,
					"#table": { dataset: { game: "collect", gameState: "question" } },
					...extra,
				},
			},
		);
	assert.equal(question({}), true);
	assert.equal(question({ [prompt]: { ...painted, textContent: "" } }), false);
	assert.equal(question({ [controls]: null }), false);
});

it("a late Flash answer shows its verdict with zero points", () => {
	const reached = (points, state = "late") =>
		forestAt(
			`cloudforest/index.html?screen=table&game=flash&state=${state === "late" ? "time-up" : state}`,
			{
				elements: {
					"#table": { dataset: { game: "flash", gameState: state } },
					"#question-window #question-heading": {
						...painted,
						textContent: "The answer",
					},
					"#question-window :is(.question-actions button, .choices button, .letters li)":
						painted,
					"#question-window .effect":
						points === null
							? null
							: { ...painted, textContent: `${points} points` },
				},
			},
		);
	assert.equal(reached(0), true);
	assert.equal(reached(1), false);
	assert.equal(reached(null, "question"), true);
});
