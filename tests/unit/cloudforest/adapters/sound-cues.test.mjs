// Forest browser actions trigger a scheduled score. The audio nodes record calls without a speaker.
import { CHECKPOINT_INTERVAL_MS } from "../../../../src/cloudforest/config/checkpoint.mjs";
import { setup } from "../../../fixtures/cloudforest/compose-pages-fixture.mjs";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildSoundScript } from "../../../../scripts/shared/browser-bundles/build-sound-script.mjs";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../scripts/shared/config/delivery-support.mjs";
import {
	ROOT,
	resolveSourceUrl,
} from "../../../../scripts/shared/testing/roots.mjs";
import { startBoardPage } from "../../../../src/cloudforest/adapters/board-page.mjs";
import {
	bindSoundCues,
	loadAudioContext,
	writeSoundCue,
} from "../../../../src/cloudforest/adapters/sound-cues.mjs";
import {
	deck,
	config as sharedConfig,
} from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { buildTableEngine as tableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import {
	bindTableMotion,
	startSlotFlights,
	startTableMotionState,
} from "../../../../src/cloudforest/features/table/managers/table-motion.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { dealFlights } from "../../../fixtures/cloudforest/deal-flights.mjs";
import {
	card,
	makeSeats,
	readFixtureGameRules as rules,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";
import { readTableProofSource as readOwnedSource } from "../../../support/cloudforest/read-table-page-source.mjs";

readPageInputs();

const config = readSourceRecord(
	readFileSync(resolveSourceUrl("src/cloudforest/config/sounds.mjs")),
);

const playToAnEmptyHand = () => {
	const cards = Array.from({ length: 8 }, (_, index) =>
		card(`card-${index}`, { band: index < 5 ? "ace" : "middle" }),
	);
	const seats = makeSeats(2);
	const rule = {
		...rules("last-card"),
		id: "last-card",
		enabled: true,
		handSize: 1,
	};
	const shared = {
		...sharedConfig,
		deck,
		handSize: 1,
		timer: { ...sharedConfig.timer, choices: [180], signals: [60, 30, 10] },
	};
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards,
		areaOrder: ["one"],
		game: lastCardGame,
		rule,
		shared,
		seeded: buildSeededRandom,
		fingerprint: "fixture",
	});
	let { table, events } = engine.start(
		{ game: "last-card", seats, way: "aloud", answerSeconds: 180 },
		{ seed: 7, now: 0, tableId: "sound" },
	);
	const dealt = events
		.filter((event) => event.type === "cardDealt")
		.map((event) => event.id);
	assert.equal(dealt.length, 2);
	while (!table.endReason) {
		const actions = engine.listLegalActions(table);
		const action = [
			"draw",
			"play",
			"show",
			"mark",
			"next",
			"remove",
			"nameSuit",
		]
			.map((type) =>
				actions.find(
					(a) => a.type === type && (type !== "mark" || a.outcome === "right"),
				),
			)
			.find(Boolean);
		assert.ok(action, table.phase);
		({ table, events } = engine.applyTableAction(table, {
			...action,
			tableId: table.tableId,
			revision: table.revision,
			now: 0,
		}));
		assert.ok(table.completedTurns <= seats.length);
	}
	assert.equal(events.filter((event) => event.type === "ended").length, 1);
	assert.equal(table.report.reason, "empty-hand");
	return { dealt, standings: table.report.places };
};

const score = ({ muted, dealt = [] }) => {
	const events = [];
	const param = () => ({
		setValueAtTime: () => undefined,
		exponentialRampToValueAtTime: () => undefined,
	});
	const node = () => ({ connect: () => undefined, stop: () => undefined });
	class AudioContext {
		currentTime = 2;
		sampleRate = 80;
		state = "running";
		destination = {};
		createDynamicsCompressor() {
			return {
				...node(),
				threshold: param(),
				knee: param(),
				ratio: param(),
				attack: param(),
				release: param(),
			};
		}
		createGain() {
			return { ...node(), gain: param() };
		}
		createBuffer(_channels, length) {
			return { getChannelData: () => new Float32Array(length) };
		}
		createBiquadFilter() {
			const frequency = param();
			const filter = { ...node(), frequency, Q: param() };
			Object.defineProperty(frequency, "value", {
				set: (pitch) => {
					if (filter.type === "bandpass") events.push(["band", pitch]);
				},
			});
			return filter;
		}
		createBufferSource() {
			return { ...node(), start: (when) => events.push(["noise", when]) };
		}
		createOscillator() {
			return {
				...node(),
				frequency: {
					...param(),
					setValueAtTime: (pitch) => events.push(["pitch", pitch]),
				},
				start: (when) => events.push(["tone", when]),
			};
		}
	}
	const timers = new Map();
	let timerId = 0;
	const tick = 0;
	const flights = dealFlights({ hands: dealt.map((id) => ({ id })) });
	const window = {
		addEventListener: () => undefined,
		AudioContext,
		matchMedia: () => ({ matches: false }),
		clearTimeout: (id) => timers.delete(id),
		setTimeout(callback, delay) {
			const id = ++timerId;
			timers.set(id, { callback, at: tick + delay });
			return id;
		},
	};
	const document = {
		documentElement: {},
		querySelector: () => null,
		addEventListener: () => undefined,
	};
	const settings = config;
	const context = {
		window,
		document,
		URLSearchParams,
		localStorage: { getItem: () => (muted ? "off" : null) },
		location: { search: "" },
		getComputedStyle: () => ({
			getPropertyValue: (token) => settings.lengths?.[token] ?? "10ms",
		}),
		Math: Object.create(Math),
	};
	context.Math.random = () => 0.75;
	runInNewContext(
		buildSoundScript(
			{ title: "Fixture score", from: "Forest", settings, api: "forestSound" },
			ROOT,
			{
				bundle: BUNDLE_SETTINGS,
				support: DELIVERY_SUPPORT,
				environment: process.env,
			},
		),
		context,
	);

	return {
		async deal() {
			const descriptors = new Map(
				["document", "window", "getComputedStyle"].map((name) => [
					name,
					Object.getOwnPropertyDescriptor(globalThis, name),
				]),
			);
			try {
				globalThis.document = flights.page;
				globalThis.window = window;
				globalThis.getComputedStyle = () => ({
					getPropertyValue: (token) =>
						({
							"--motion-preference": "full",
							"--table-hand-width": "100px",
							"--deal-tilt": "0deg",
							"--easing-out": "ease-out",
						})[token] ?? "100ms",
				});
				startBoardPage({ params: {} });
				bindSoundCues();
				bindTableMotion({ readReducedMotion: () => false });
				startTableMotionState();
				loadAudioContext();
				await startSlotFlights({ ids: dealt, kind: "deal" });
				return events.splice(0);
			} finally {
				for (const [name, descriptor] of descriptors) {
					if (descriptor) Object.defineProperty(globalThis, name, descriptor);
					else Reflect.deleteProperty(globalThis, name);
				}
			}
		},

		cue(name, after) {
			window.CTales.forestSound.play(name, after);
			return events.splice(0);
		},
	};
};

it("silently accepts a cue when the family player is absent", (test) => {
	setup("", test);
	globalThis.window.CTales = {};
	bindSoundCues();
	assert.doesNotThrow(() => writeSoundCue("sheet"));
});

it("plays each dealt card and the winner cue and honours mute", async () => {
	const position = playToAnEmptyHand();
	const enabled = score({ ...position, muted: false });
	const oneCard = (
		await score({ muted: false, dealt: ["only-card"] }).deal()
	).filter(([kind]) => kind === "noise");
	assert.equal(oneCard.length, 1);
	assert.equal(
		(await enabled.deal()).filter(([kind]) => kind === "noise").length,
		position.dealt.length,
	);
	const pitched = (rows) =>
		rows.filter(([kind]) => kind === "pitch" || kind === "tone");
	const winner = pitched(enabled.cue("win"));
	assert.ok(winner.some(([kind]) => kind === "tone"));
	const muted = score({ ...position, muted: true });
	assert.deepEqual(await muted.deal(), []);
	assert.deepEqual(muted.cue("win"), []);
	const pitches = (rows) =>
		rows.filter(([kind]) => kind === "pitch").map((row) => row[1]);
	assert.deepEqual(
		pitches(enabled.cue("wrong")).filter(
			(pitch) => pitch === 293.66 || pitch === 220,
		),
		[293.66, 220],
	);
});

{
	const read = readOwnedSource;

	it("card throw uses a short, soft sound without an upward sweep", () => {
		const [turn] = readSourceRecord(read("config/sounds.mjs")).sounds.turn;
		assert.equal(turn.kind, "soft");
		assert.ok(turn.levelRatio < 1.2 && turn.bandHz < 900);
		assert.equal(turn.length, "--sound-tick");
		assert.equal(turn.sweepToHz, undefined);
	});
}

it("follows a preference changed by the family sound owner", (test) => {
	let enabled = true;
	const heard = [];
	setup("", test);
	globalThis.window.CTales.forestSound = {
		isOn: () => enabled,
		play: (name) => heard.push(name),
	};
	bindSoundCues();
	writeSoundCue("sheet");
	enabled = false;
	writeSoundCue("sheet");
	enabled = true;
	writeSoundCue("turn");
	assert.deepEqual(heard, ["sheet", "turn"]);
});
