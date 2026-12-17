// The owners' table, rules and setup cases use the shared scene and its live controls.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { compactStylesheet } from "../../../scripts/shared/testing/compact-stylesheet.mjs";
import { ownerClock } from "../../browser/cloudforest/table/owner-clock.mjs";
import {
	parseScript,
	readScriptNodes,
	readString,
	readMemberName,
} from "../../../scripts/shared/syntax/read-program.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { runForestModules } from "./module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/setup/managers/areas.mjs";
import "../../../src/cloudforest/features/table/managers/card-presses.mjs";
import "../../../src/cloudforest/features/table/managers/clock-display.mjs";
import "../../../src/cloudforest/features/table/managers/focus.mjs";
import "../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import pileMarkup from "../../../src/cloudforest/features/table/views/pile.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { TABLE_LAYOUT } from "../../../src/cloudforest/pages/page-settings.mjs";
import { layoutTable } from "../../../src/cloudforest/features/table/managers/table-layout.mjs";
import { parse, listMarkupNodes } from "../../../src/shared/build/html.mjs";

initializePageInputs();

const app = new URL("../../../src/cloudforest/", import.meta.url);
const read = (path) => {
	const source = readFileSync(resolveSourceUrl(new URL(path, app)), "utf8");
	return path.endsWith(".css") ? compactStylesheet(source) : source;
};
const games = ["last-card", "collect", "ladder", "flash"];

it("OW.08 rule illustrations have no card or icon shadow", () => {
	assert.match(
		read("features/rules/views/rules.css"),
		/\.rule-picture :is\([^}]+\{[^}]*box-shadow:\s*none;[^}]*filter:\s*none/,
	);
});

it("OW.09 card throw uses a short, soft sound without an upward sweep", () => {
	const [turn] = readSourceRecord(read("config/sounds.mjs")).sounds.turn;
	assert.equal(turn.kind, "soft");
	assert.ok(turn.level < 1.2 && turn.band < 900);
	assert.equal(turn.length, "--snd-tick");
	assert.equal(turn.sweepTo, undefined);
});

it("OW.10 elapsed game time shows each second in HH:MM:SS", () => {
	const readings = [];
	const context = {
		gameData: { shared: { timer: { signals: [], lastTicks: [] } } },
		table: {},
		$: () => ({}),
		MILLISECONDS_PER_SECOND: 1000,
		SECONDS_PER_MINUTE: 60,
	};
	runForestModules(
		["features/table/managers/clock-display.mjs"],
		"\npaintElapsed=(_element,reading,duration)=>capture(reading,duration);" +
			"\npaintTableClock({activeMs:751000}); paintTableClock({activeMs:752000});",
		{
			...context,
			capture: (reading, duration) => {
				if (/H/.test(duration)) readings.push(reading);
			},
		},
	);
	// the heading and the pause show the one reading of the game's time
	assert.deepEqual(readings, ["00:12:31", "00:12:31", "00:12:32", "00:12:32"]);
});

it("FW.09 the elapsed clock probe paints the same reading in the table and Pause", () => {
	const { paint, title, pause } = ownerClock();
	paint({ activeMs: 1860000 });
	for (const time of [title, pause])
		assert.deepEqual(
			[time.textContent, time.dateTime],
			["00:31:00", "PT0H31M0S"],
		);
});

it("OW.11 the revealed answer keeps the highlight and the footer gap", () => {
	const css = read("features/table/views/question.css");
	assert.doesNotMatch(
		css,
		/\[data-revealed\][^{]*h2\.ask[^}]+background:\s*transparent/,
	);
	assert.match(
		css,
		/\.question-window \.question-actions\s*\{[^}]*padding-block-start:\s*var\(--window-row-gap\)/,
	);
});

it("OW.12 Ladder uses the owl’s table place, and on a wide screen its speech is placed as Last card’s", () => {
	const css = read("features/table/views/table.css");
	assert.doesNotMatch(css, /data-engine="ladder"\] \.table-owl\s*\{/);
	assert.doesNotMatch(css, /--ladder-w/);
});

it("OW.13 every game can replay the timed speech by pressing the owl", () => {
	const nodes = (path) =>
		[...readScriptNodes(parseScript(read(path), path))].map(({ node }) => node);
	const presses = [
		"features/table/managers/card-names.mjs",
		"features/table/managers/card-presses.mjs",
		"features/table/managers/creature-motion.mjs",
	].flatMap(nodes);
	const calls = (branch, name) =>
		[...readScriptNodes(branch)].some(
			({ node }) => node.type === "CallExpression" && node.callee.name === name,
		);
	assert.ok(
		presses.some(
			(node) =>
				node.type === "IfStatement" &&
				node.test.type === "CallExpression" &&
				readMemberName(node.test.callee) === "contains" &&
				readString(node.test.arguments[0]) === "c-owl" &&
				calls(node.consequent, "showTableSpeech"),
		),
	);
	const speech = nodes("features/table/managers/owl-prompt.mjs");
	assert.ok(
		speech.some(
			(node) =>
				node.type === "CallExpression" &&
				readMemberName(node.callee) === "animate" &&
				node.callee.object.name === "speech" &&
				node.arguments[1]?.properties.some(
					(property) =>
						property.key.name === "fill" &&
						readString(property.value) === "forwards",
				),
		),
	);
	// OX.23 shares the branch click's cue with an automatic showing of the speech.
	assert.ok(
		speech.some(
			(node) =>
				node.type === "IfStatement" &&
				node.test.name === "soundOn" &&
				[...readScriptNodes(node.consequent)].some(
					({ node: call }) =>
						call.type === "CallExpression" &&
						call.callee.name === "play" &&
						readString(call.arguments[0]) === "critter",
				),
		),
	);
});

it("OW.14 the wide table uses the same hedgehog and mushroom places across every game and seat count", () => {
	const box = { width: 1440, height: 850 };
	const scenes = games.flatMap((game) =>
		[2, 3, 4].map((seatCount) => {
			const counts = Array(seatCount).fill(6);
			const { hedgehog, mushroom } = layoutTable(TABLE_LAYOUT, {
				game,
				seatCount,
				box,
				turn: 0,
				counts,
				boardPlaces: 20,
			}).creatures;
			return { hedgehog, mushroom };
		}),
	);
	assert.ok(scenes.every(({ hedgehog, mushroom }) => hedgehog && mushroom));
	assert.deepEqual(
		scenes,
		scenes.map(() => scenes[0]),
	);
	assert.doesNotMatch(read("assets/drawings/stump.svg"), /moss-shade/);
});

it("OW.15 Ladder’s caption has the same width before and during the lift", () => {
	const css = read("features/table/views/seat.css");
	assert.match(
		css,
		/data-engine="ladder"\] \.seat \.hand:not\(\[data-hand-scroll\]\) > li:not\(:last-child\) \.caption/,
	);
});

it("OW.16 the three hand games use the same laid tilt under overlap", () => {
	const hands = [["outer", "interior", "last"], ["waiting"]];
	const box = { width: 1440, height: 847 };
	const poses = ["ladder", "collect", "last-card"].map(
		(game) =>
			layoutTable(TABLE_LAYOUT, {
				game,
				box,
				seatCount: 2,
				turn: 0,
				counts: [3, 1],
				hands,
			}).seats[0].row.poses,
	);
	assert.deepEqual(poses[0], poses[1]);
	assert.deepEqual(poses[1], poses[2]);
	assert.equal(poses[0][0].rotate, 0);
	assert.ok(
		Math.abs(poses[0][1].rotate) > 0 && Math.abs(poses[0][1].rotate) <= 2,
	);
});

it("OW.18 the game button opens the first setting directly and keeps a separate Rules link", () => {
	assert.match(
		read("features/setup/managers/setup.mjs"),
		/setGame\(game\);\s*openSet\(1, opener\)/,
	);
	// the rules are a page of their own, reached by a link on the game's card
	assert.match(read("features/setup/views/game-choice.mjs"), /class="g-rules"/);
	assert.doesNotMatch(
		read("features/rules/views/rules.mjs"),
		/class="action-button r-next"/,
	);
});

it("OW.19 the gold outline of the deck button and the front of the stack have the same transform", () => {
	const css = read("features/table/views/card.css");
	assert.match(
		css,
		/\.stack :is\(\.cb:nth-child\(3\), #draw-card\)\s*\{[^}]*translate/,
	);
});

it("FR.09 T.05 Collect's cream frame insets the service artwork inside the profile-sized box", () => {
	const cards = read("features/table/views/card.css");
	const collectFrame =
		/\[data-engine="collect"\] \.card \.caption \.ib \{([^}]+)\}/.exec(
			cards,
		)[1];
	const faceFrame = /(?:^|}) \.ib \{([^}]+)\}/.exec(cards)[1];
	const inset =
		/padding: ([^;]+);/.exec(collectFrame) ??
		/padding: ([^;]+);/.exec(faceFrame);
	assert.equal(inset[1], "calc(var(--s-1) / 2)");
	assert.match(collectFrame, /inline-size: var\(--collect-icon-size\);/);
	assert.match(
		read("features/table/views/seat.css"),
		/--collect-icon-size: calc\(var\(--seat-service-icon\) \+ var\(--s-1\)\);/,
	);
	assert.match(
		cards,
		/\.caption \.ib :is\(img, svg\) \{ inline-size: 100%; block-size: 100%; \}/,
	);
});

it("the visible owl reads the scene prompt even when handed retired deck fields", () => {
	const speech = {
		children: [],
		replaceChildren(...children) {
			this.children = children;
		},
		append(child) {
			this.children.push(child);
		},
	};
	const prompt = { parentElement: { classList: { contains: () => true } } };
	const tableScene = { plates: { one: { keys: [2] } } };
	const paint = runForestModules(
		["features/table/managers/owl-prompt.mjs"],
		"\npaintTableOwl",
		{
			tableScene,
			SHORT_OWL_LINE: ".owl-line",
			table: {},
			$: (selector) => (selector === ".owl-line" ? speech : prompt),
			boardNames: () => ({ one: "One" }),
			findActor: () => null,
			playingGame: { standings: () => [{ seat: "one", keys: [2] }] },
			word: (key, fields) =>
				key === "owl.detail.lastDeck" ? "Last deck." : (fields?.detail ?? key),
			GAME_LAST_CARD: "last-card",
			GAME: { ladder: "ladder" },
			gameData: {
				shared: {
					owlVariants: {
						draw: ["{name}: {detail}"],
						choose: ["{name}: {detail}"],
					},
				},
				owlBoardLines: {
					"table.draw": ["Draw a card."],
					"table.choose": ["Choose a card."],
					"table.ladder": ["Choose a card."],
				},
			},
			OWL_SEED_OFFSET: 0,
			seeded: () => () => 0,
			holdTurnLight: false,
			playElement: (_tag, _class, textContent = "") => ({
				textContent,
				append(...parts) {
					this.textContent += parts.join("");
				},
			}),
		},
	);
	for (const [game, key, words] of [
		["last-card", "draw", "Draw a card."],
		["last-card", "choose", "Choose a card."],
		["ladder", "choose", "Choose a card."],
	]) {
		tableScene.owl = {
			key,
			index: 0,
			fields: {
				seat: "one",
				shortVariant: 0,
				shortKey: game === "ladder" ? game : key,
			},
		};
		paint(
			{
				game,
				seed: 4,
				seats: [{ id: "one", animals: ["fox"] }],
				lastCard: {},
				ladder: { drawn: 0 },
				covers: [],
				completedTurns: 6,
				deckNote: { decksLeft: 1, until: 7 },
				owl: { state: { key, index: 0, fields: { seat: "one" } } },
			},
			[],
			"focus",
		);
		assert.deepEqual(
			speech.children
				.map((child) => child.textContent)
				.filter((text) => text === words || text === "Last deck."),
			[words],
		);
		assert.doesNotMatch(prompt.textContent, /Last deck\.$/);
	}
});

it("setup opens on the configured two seats in every game that allows two, a replay and an address keeping theirs", () => {
	const openingSeats = runForestModules(
		["features/setup/managers/areas.mjs"],
		"openingSeats",
		{},
		{ skipInitializers: ["features/setup/managers/areas.mjs"] },
	);
	const preferred = readSourceRecord(read("config/site.mjs")).seats.chosen;
	assert.equal(preferred, "2");
	for (const allow of [
		["1", "2", "3", "4"],
		["2", "3", "4"],
	])
		assert.equal(openingSeats({ allow, preferred }), "2");
	assert.equal(openingSeats({ allow: ["1"], preferred }), "1");
	assert.equal(
		openingSeats({ allow: ["1", "2", "3", "4"], asked: "4", preferred }),
		"4",
	);
	assert.equal(
		openingSeats({ allow: ["2", "3", "4"], asked: "1", preferred }),
		"2",
	);
	assert.equal(
		openingSeats({ allow: ["1", "2"], replay: { seats: [{}] }, preferred }),
		"1",
	);
});

it("one moss cloud stands at the stump’s top-left and one, the front one, at the right", () => {
	const moss = [
		...listMarkupNodes(parse(read("assets/drawings/stump.svg"))),
	].find((node) => node.attributes?.class === "moss");
	const clouds = [...listMarkupNodes(moss)].filter(
		(node) => node.name === "use",
	);
	const x = clouds.map((cloud) =>
		Number(/translate\((\d+) /.exec(cloud.attributes.transform)[1]),
	);
	assert.equal(x.filter((left) => left < 600).length, 1);
	assert.deepEqual(
		clouds
			.filter((_cloud, index) => x[index] > 600)
			.map((cloud) => cloud.attributes.class),
		["m-front"],
	);
});

it("Escape with nothing open over the table pauses it and from the pause plays on; another window keeps Escape", () => {
	const sent = [];
	const run = (
		covers,
		{ endReason = null, hidden = false, phase = "choose" } = {},
	) => {
		sent.length = 0;
		const toggle = runForestModules(
			["features/table/managers/card-presses.mjs"],
			"toggleTablePause",
			{
				playing: { table: { covers, endReason, phase } },
				table: { hidden },
				tablePauseButton: {},
				rememberTableFocus() {},
				sendPlay: (type) => sent.push(type),
				resumePlaying: () => sent.push("resume"),
			},
			{ skipInitializers: ["features/table/managers/card-presses.mjs"] },
		);
		return [toggle(), [...sent]];
	};
	assert.deepEqual(run([]), [true, ["pause"]]);
	assert.deepEqual(run(["pause"]), [true, ["resume"]]);
	assert.deepEqual(run([], { phase: "suit" }), [false, []]);
	assert.deepEqual(run(["pause"], { phase: "suit" }), [true, ["resume"]]);
	assert.deepEqual(run([], { endReason: "empty-hand" }), [false, []]);
	assert.deepEqual(run([], { hidden: true }), [false, []]);
});

it("RM.03 Escape pause and resume return focus to the same card after the hand repaints", () => {
	const secondId = "second-card";
	const card = (id) => ({ closest: () => ({ dataset: { card: id } }) });
	const active = card(secondId),
		remounted = card(secondId);
	const document = { activeElement: active };
	const position = { covers: [], endReason: null };
	const restored = [];
	const sandbox = {
		pageDocument: document,
		playing: { table: position },
		table: { hidden: false },
		tablePauseButton: {},
		questionWindow: { hidden: true },
		HAND_CARD_ITEM: ".hand > li",
		QUESTION_CONTROLS: "button",
		$$: () => [card("first-card"), remounted],
		visiblePlayTarget: (element) => Boolean(element),
		sendPlay: () => {
			position.covers = ["pause"];
			document.activeElement = {};
		},
		resumePlaying: () => {
			position.covers = [];
		},
	};
	const pressEscape = runForestModules(
		[
			"features/table/managers/focus.mjs",
			"features/table/managers/card-presses.mjs",
		],
		`
    visiblePlayTarget=element=>Boolean(element);
    focusPlay=element=>record(element);
    () => {
      toggleTablePause();
      toggleTablePause();
      if (tablePauseFocus) restoreTableFocus();
    }
  `,
		{ ...sandbox, record: (element) => restored.push(element) },
		{ skipInitializers: ["features/table/managers/card-presses.mjs"] },
	);
	pressEscape();
	assert.equal(restored[0], remounted);
	assert.deepEqual(position.covers, []);
});

it("the lantern casts only a contact shadow, centred under its base and whole inside its drawing", () => {
	const symbol = read("assets/drawings/sprite.svg").match(
		/<symbol id="lantern" viewBox="0 0 (\d+) (\d+)">(.*?)<\/symbol>/s,
	);
	const width = Number(symbol[1]);
	const [, cx, rx] = symbol[3]
		.match(/<ellipse class="ln-shade" cx="([\d.]+)" cy="[\d.]+" rx="([\d.]+)"/)
		.map(Number);
	const base = symbol[3]
		.match(/<rect class="ln-metal" x="([\d.]+)" y="73" width="([\d.]+)"/)
		.slice(1)
		.map(Number);
	assert.equal(cx, base[0] + base[1] / 2);
	assert.ok(cx - rx >= 0 && cx + rx <= width);
});

it("the corner’s suit sign is filled in its card’s colour with white lines and stands off the tab’s lower edge", () => {
	const sprite = read("assets/drawings/sprite.svg");
	for (const suit of ["leaf", "cone", "acorn", "mushroom"]) {
		const symbol = sprite.match(
			new RegExp('<symbol id="s-' + suit + '".*?</symbol>', "s"),
		)[0];
		assert.ok(
			symbol.includes('class="suit-shape" data-suit="' + suit + '"'),
			suit,
		);
	}
	const css = read("features/table/views/card.css");
	assert.match(
		css,
		/\.suit-shape \{ fill: var\(--c\); stroke: var\(--paper\); \}/,
	);
	assert.match(css, /\.last-card-face \.corner \{[^}]*padding-block-end:/);
});

it("Flash’s kinds wear the suit of their colour: what a cone, how a leaf, when an acorn, which a mushroom", () => {
	const sprite = read("assets/drawings/sprite.svg");
	for (const [kind, suit] of [
		["what", "cone"],
		["how", "leaf"],
		["when", "acorn"],
		["which", "mushroom"],
	]) {
		assert.match(
			sprite,
			new RegExp(
				'<symbol id="s-' +
					kind +
					'" viewBox="0 0 24 24"><use href="#s-' +
					suit +
					'"/></symbol>',
			),
			kind,
		);
	}
	const css = read("features/table/views/card.css");
	for (const [kind, suit] of [
		["what", "cone"],
		["how", "leaf"],
		["when", "acorn"],
		["which", "mushroom"],
	]) {
		assert.match(
			css,
			new RegExp(
				'\\[data-suit="' + suit + '"\\] \\{ --c: var\\(--' + kind + "\\);",
			),
			suit,
		);
	}
});

it("a joker’s corner is a star alone, on Last card and Collect, while its spoken name stays Joker", async () => {
	const words = readSourceRecord(read("locales/card.mjs"));
	assert.equal(words.jokerMark, "★");
	const { renderLastCardFace: lastCardFace } = await import(
		resolveSourceUrl(new URL("features/table/views/last-card-face.mjs", app))
	);
	const { collectFace } = await import(
		resolveSourceUrl(new URL("features/table/views/collect-face.mjs", app))
	);
	const word = (key) =>
		({ "card.jokerMark": "★", "card.joker": "Joker" })[key] ?? key;
	const formatHtmlText = (text) => String(text);
	const last = lastCardFace(
		{ id: "j1", rank: "joker", kind: "joker", artId: "moth" },
		{
			deck: { playSuits: ["cone", "leaf"] },
			rule: {},
			word,
			suitWord: () => "card.jokerArt.moth",
			escape: formatHtmlText,
		},
	);
	const collect = collectFace(
		{ id: "j2", kind: "joker", rank: "joker", artId: "moth" },
		{ word, suitWord: () => "", escape: formatHtmlText },
	);
	for (const face of [last, collect]) {
		const corner = face.match(
			/<span class="corner">(.*?)<\/span><span class="field">/,
		)[1];
		assert.match(corner, /^<b class="rk"[^>]*>★<\/b>$/);
	}
});

it("the deck count stays inside the front back and the follow disc belongs to the pile", () => {
	const nodes = [...listMarkupNodes(parse(pileMarkup()))];
	const parentOf = (label) =>
		nodes.find((node) => node.attributes?.class?.split(" ").includes(label))
			.parent.attributes.class;
	assert.equal(parentOf("deck-left"), "stack");
	assert.ok(!nodes.some((node) => node.attributes?.class?.includes("sp-suit")));
});

it("every owl line is set in one face and weight: the cloud sets it, and no line inside sets its own", () => {
	const css = read("features/table/views/table.css");
	// the table's owl and the pause's owl speak in one bubble, set in one place
	assert.match(
		css,
		/:is\(\.table-speech > p, \.pause-bubble\) \{[^}]*font: 700 /,
	);
	for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^}]*)\}/g)) {
		if (/\.(owl-line|owl-prompt|owl-words)\b/.test(selector))
			assert.doesNotMatch(body, /font(-weight|-family)?:/, selector.trim());
	}
});

it("every owl line, the deal’s and any without a short form included, is shown in the one visible line with the seat\u2019s portrait for its name", () => {
	const visible = {
			replaceChildren(...nodes) {
				this.nodes = nodes;
			},
		},
		prompt = {};
	const t = {
		starter: "a",
		seats: [
			{ id: "a", animals: ["fox"] },
			{ id: "b", animals: ["owl"] },
		],
		question: { seats: ["b"] },
	};
	const page = runForestModules(
		["features/table/managers/owl-prompt.mjs"],
		"\nshowTableSpeech=()=>{};({paintDealOwl,paintShortOwl})",
		{
			table: {},
			SHORT_OWL_LINE: ".owl-line",
			$: (selector) => (selector === ".owl-line" ? visible : prompt),
			tableScene: { dealOwl: { key: "dealing", index: 0 } },
			boardNames: () => ({ a: "Fox" }),
			gameData: {
				shared: {
					owlVariants: {
						dealing: ["{name} deals."],
						question: ["{answerer} answers."],
					},
				},
				owlBoardLines: {},
			},
			playElement: (tag, cls, textContent) => ({ tag, cls, textContent }),
		},
	);
	page.paintDealOwl(t);
	assert.deepEqual(
		visible.nodes.map((node) => node.src ?? node.textContent),
		["../shared/animals/fox.svg", " deals."],
	);
	page.paintShortOwl(
		t,
		{ key: "question", index: 0, fields: {} },
		{ actor: "a", fields: { answerer: "Owl" } },
	);
	assert.deepEqual(
		visible.nodes.map((node) => node.src ?? node.textContent),
		["../shared/animals/owl.svg", " answers."],
	);
	assert.equal(visible.nodes[0].alt, "Owl");
});

it("every suit sign, the deck\u2019s badge and the owl\u2019s cloud included, is filled in its suit\u2019s colour with white lines", () => {
	assert.match(
		read("features/table/views/card.css"),
		/\.suit-shape \{ fill: var\(--c\); stroke: var\(--paper\); \}/,
	);
});

it("S1.07 the hand rise follows hover or visible keyboard focus", () => {
	const css = read("features/table/views/seat.css");
	assert.doesNotMatch(css, /[^{}]*:focus-within[^{}]*\{[^}]*--raise/);
	assert.match(
		css,
		/:hover,\s*:has\(\.pick:focus-visible\)\)[^{]*\{[^}]*--raise/,
	);
});

it("the shared seat stylesheet leaves the deck controls to their owning stylesheet", () => {
	assert.doesNotMatch(read("features/table/views/seat.css"), /#draw-card\b/);
	const deckControls = read("features/table/views/collect.css");
	assert.match(deckControls, /#draw-card:focus-visible/);
	assert.match(deckControls, /#draw-card:enabled[^{}]*\{[^}]*--edge-play/);
});

it("S1.08 enabled faces in a hand and the current plate use the playable edge; an action card's rim steps inside it; Flash's board carries none", () => {
	const css = read("features/table/views/seat.css");
	for (const selector of [
		".pick:enabled > .card",
		'.seat[aria-current="true"] .plate',
	]) {
		assert.ok(
			css
				.split("}")
				.some(
					(rule) =>
						rule.split("{").at(-2)?.includes(selector) &&
						rule.includes("outline: var(--edge-play) solid var(--gold)"),
				),
			selector,
		);
	}
	assert.match(
		css,
		/\.pick:enabled > \.last-card-face:has\(\.effect-corner\)::before \{ inset: var\(--edge-play\); \}/,
	);
	assert.match(
		read("features/table/views/flash.css"),
		/\.table\[data-game="flash"\] \.card \{ outline: none; \}/,
	);
});

it("S1.14 free-standing signs inherit their suit fill and white line", () => {
	const css = read("features/table/views/card.css");
	for (const [file, suits] of [
		["sprite", ["cone", "leaf", "acorn", "mushroom"]],
	]) {
		const drawing = read("assets/drawings/" + file + ".svg");
		for (const suit of suits) {
			const symbol = drawing.match(
				new RegExp('<symbol id="s-' + suit + '".*?</symbol>', "s"),
			)[0];
			assert.ok(
				symbol.includes('class="suit-shape" data-suit="' + suit + '"'),
				file + " " + suit,
			);
		}
	}
	assert.match(
		css,
		/\.suit-shape \{ fill: var\(--c\); stroke: var\(--paper\); \}/,
	);
	assert.match(read("features/table/views/pile.mjs"), /data-suit=.*suitShape/);
	assert.match(
		read("features/ending/managers/award-timing.mjs") +
			read("features/ending/managers/ending.mjs"),
		/rank.dataset.suit = suit;[\s\S]*?class="sign"/,
	);
});

it("draws the moth and the firefly as the ladybird and the crow are drawn: in lines, with a gem of each of the four suits", () => {
	const sprite = read("assets/drawings/sprite.svg");
	for (const joker of ["moth", "firefly", "ladybird", "crow"]) {
		const symbol =
			new RegExp(
				'<symbol id="gi-' + joker + '"[^>]*>([\\s\\S]*?)</symbol>',
			).exec(sprite)?.[1] ?? "";
		assert.ok(symbol, joker + " is drawn");
		for (const suit of ["what", "when", "which", "how"])
			assert.match(
				symbol,
				new RegExp("var\\(--" + suit + "[,)]"),
				joker + " carries the " + suit + " gem",
			);
		assert.match(
			symbol,
			/stroke="currentColor"|stroke-linecap/,
			joker + " is drawn in lines",
		);
	}
});
