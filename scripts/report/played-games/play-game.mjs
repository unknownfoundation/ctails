// Drive the live table and verify each accepted transition before choosing another action.
import { isDeepStrictEqual } from "node:util";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	findClockwiseSeat,
	formatHandZone,
} from "../../../src/cloudforest/features/table/engine/hands.mjs";
import { applyRestoredTime } from "../../../src/cloudforest/engine/restore-time.mjs";
import { createGamePlayer } from "./game-player.mjs";
import { createSeatActivity } from "./seat-activity.mjs";

const SEED_RANGE = 0x100000000;
const MINIMUM_STEPS_PER_TURN = 3;
const streams = (seed, index, timeoutEvery) => {
	const split = buildSeededRandom((seed + index) % SEED_RANGE);
	const next = () => Math.floor(split() * SEED_RANGE);
	return {
		gameSeed: next(),
		choices: buildSeededRandom(next()),
		answers: buildSeededRandom(next()),
		timeouts: next() % timeoutEvery,
	};
};

const expectedNext = (table, before) => {
	const { game, rules, seats } = table;
	const { actor, direction, verdict } = before;
	if (table.finishingRound) {
		const first = seats.findIndex((s) => s.id === table.starter);
		const order = [...seats.slice(first), ...seats.slice(0, first)].map(
			(s) => s.id,
		);
		return order
			.slice(order.indexOf(actor) + 1)
			.find((id) => !table.finishingRound.reached.includes(id));
	}
	if (game !== "last-card")
		return findClockwiseSeat(
			table,
			actor,
			game === "collect" ? rules.shared.starterAdvance : 1,
		);
	const kind = verdict?.outcome === "right" ? verdict.kind : null;
	if (kind === "ace" && seats.length === rules.game.aceReplaySeatCount)
		return actor;
	const advance =
		rules.shared.starterAdvance +
		(kind === "jack" ? rules.game.jackSkipCount : 0);
	return findClockwiseSeat(
		table,
		actor,
		(seats.length + advance * direction * (kind === "ace" ? -1 : 1)) %
			seats.length,
	);
};

// A pass moves in the table's direction without carrying over the previous answer's effect.
const passedNext = (table, before) => {
	const { game, rules, seats } = table;
	if (game !== "last-card") return findClockwiseSeat(table, before.actor, 1);
	return findClockwiseSeat(
		table,
		before.actor,
		(seats.length + rules.shared.starterAdvance * before.direction) %
			seats.length,
	);
};

const verifyPhysicalPosition = (table, { openingCount, fail }) => {
	const { zones, ledger, stock, cardPlaces, question, turnSeat } = table;
	const physical = Object.values(zones)
		.flat()
		.concat(ledger ? [] : stock);
	const unique = new Set(physical);
	if (unique.size !== physical.length)
		fail("physical ownership", "one zone per card", physical);
	if (ledger) {
		if (
			Object.keys(cardPlaces).length !== unique.size ||
			physical.some((id) => !Object.hasOwn(cardPlaces, id))
		) {
			fail("physical zones", "all cards owned once", physical);
		}
		const recorded = ledger.discarded + ledger.attempts.length;
		if (recorded !== openingCount)
			fail("ledger openings", openingCount, recorded);
		if (
			question &&
			(!unique.has(question.placeId) ||
				ledger.attempts.at(-1)?.questionId !== question.id ||
				ledger.attempts.at(-1)?.placeId !== question.placeId ||
				ledger.attempts.at(-1)?.seat !== turnSeat)
		) {
			fail("question binding", "held place, question and actor", question);
		}
	} else if (
		table.results.length + Number(Boolean(question && !question.judged)) !==
		openingCount
	) {
		fail("board openings", openingCount, table.results.length);
	}
};

const verifyPosition = (table, actions, { answers, openingCount, fail }) => {
	const {
		seats,
		turnSeat,
		seatTimes,
		activeMs,
		answerCounts,
		question,
		zones,
	} = table;
	if (!seats.some(({ id }) => id === turnSeat))
		fail("turn actor", "occupied seat", turnSeat);
	const wrongAction = actions.find(
		({ seat }) => seat !== undefined && seat !== turnSeat,
	);
	if (wrongAction) fail("legal actor", turnSeat, wrongAction);
	if (table.endReason && actions.length) fail("ended actions", [], actions);
	const time = Object.values(seatTimes).reduce((sum, ms) => sum + ms, 0);
	if (activeMs !== time) fail("active time", time, activeMs);
	if (
		question &&
		(question.seats.length !== 1 || question.seats[0] !== turnSeat)
	) {
		fail("answering actor", turnSeat, question.seats);
	}
	for (const { id } of seats) {
		const expected = answers[id],
			actual = answerCounts[id];
		if (
			expected.rightAnswers !== actual?.rightAnswers ||
			expected.missedAnswers !== actual?.missedAnswers
		) {
			fail("answer counts", expected, actual);
		}
	}
	verifyPhysicalPosition(table, { openingCount, fail });
	if (
		table.collect &&
		seats.some(
			({ id }) =>
				zones[formatHandZone(id)].length !==
				table.rules.game.handSize -
					Number(
						table.phase === "owing" &&
							!table.endReason &&
							table.turnSeat === id,
					),
		)
	) {
		fail(
			"Collect hands",
			"full hands except the mover awaiting the deck after a right answer",
			seats.map(({ id }) => zones[formatHandZone(id)].length),
		);
	}
};

// A resume sets a new clock origin. The remaining answer time still has to match.
const comparable = ({
	revision,
	runningSince,
	answerDeadline,
	checkpointMs,
	owl,
	...play
}) => {
	return play;
};

const interruptedPosition = ({
	engine,
	table,
	mode,
	now,
	delay,
	apply,
	fail,
}) => {
	const { applyTableAction: applyAction } = engine;
	let paused = apply(applyAction, table, {
		selected: { type: "pause" },
		now,
	}).table;
	if (mode === "restore") {
		paused = JSON.parse(JSON.stringify({ ...paused, runningSince: null }));
		if (!engine.isCheckpointValid(paused))
			fail("checkpoint restore", "valid saved position", paused.phase);
		applyRestoredTime(paused);
	}
	const resumed = apply(applyAction, paused, {
		selected: { type: "resume" },
		now: now + delay,
	}).table;
	if (!isDeepStrictEqual(comparable(resumed), comparable(table))) {
		fail("interruption", "unchanged play and active time", {
			phase: resumed.phase,
			activeMs: resumed.activeMs,
		});
	}
	return resumed;
};

const resolveExpectedTurnSeat = (table, before, { increment, passed }) => {
	// A supply stop at the incoming seat keeps the goal reason during a finishing round.
	const endsAtNextSeat =
		!table.collect &&
		increment &&
		(table.phase === "choose" || table.phase === "owing") &&
		(table.endReason === "decks-spent" ||
			(table.endReason && table.finishingRound?.toPlay.length));
	if (table.endReason && !endsAtNextSeat) return before.actor;
	if (passed) return passedNext(table, before);
	return increment ? expectedNext(table, before) : before.actor;
};

const verifyTurnTransition = (
	table,
	events,
	{ before, action, engine, turnBound, progress, fail },
) => {
	const increment = table.completedTurns - before.completed;
	if (table.completedTurns > turnBound)
		fail("turn bound", turnBound, table.completedTurns);
	if (increment !== 0 && increment !== 1)
		fail("completed turns", "zero or one new turn", increment);
	const pass = events.find((event) => event.type === "turnPassed");
	const passed = pass !== undefined;
	if (passed) {
		const handedBack = { ...table, turnSeat: before.actor, phase: "choose" };
		// the table's own tools (pause, rules) belong to no seat and are no play
		const playable = engine
			.listLegalActions(handedBack)
			.filter(
				({ type, seat }) => seat === before.actor && type !== "draw",
			).length;
		if (action.type !== "draw" || pass.seat !== before.actor || playable) {
			fail("turn pass", "a draw that left the drawing seat no play", {
				action: action.type,
				seat: pass.seat,
				playable,
			});
		}
		if (increment !== 1) fail("turn pass", "one completed turn", increment);
		progress.passedTurns++;
	}
	const expected = resolveExpectedTurnSeat(table, before, {
		increment,
		passed,
	});
	if (table.turnSeat !== expected) fail("turn order", expected, table.turnSeat);
	return increment;
};

const recordQuestionOpened = (
	table,
	event,
	{ before, progress, admitted, askedThisPass, fail },
) => {
	if (askedThisPass.size === admitted.size) askedThisPass.clear();
	if (!admitted.has(event.id))
		fail("admitted question", "question in the admitted pool", event.id);
	if (table.lastCard || table.ladder) {
		if (event.id !== before.bound)
			fail("question binding", before.bound, event.id);
	} else if (askedThisPass.has(event.id))
		fail("fresh question pass", "unused question in this pass", event.id);
	if (event.seats[0] !== before.actor || event.id !== table.question?.id) {
		fail(
			"opened question",
			{ seat: before.actor, id: table.question?.id },
			event,
		);
	}
	const returned = progress.openingCount >= admitted.size;
	askedThisPass.add(event.id);
	progress.openingCount++;
	progress.lastOpeningStep = progress.step;
	return returned;
};

const recordAcceptedEvents = (
	table,
	events,
	{ before, progress, admitted, askedThisPass, answers, fail },
) => {
	let returned = false;
	for (const event of events) {
		if (event.type === "questionOpened") {
			returned = recordQuestionOpened(table, event, {
				before,
				progress,
				admitted,
				askedThisPass,
				fail,
			});
		}
		if (event.type === "verdict") {
			if (
				event.seatOutcomes.length !== 1 ||
				event.seatOutcomes[0].seat !== before.actor
			) {
				fail("verdict actor", before.actor, event.seatOutcomes);
			}
			const [{ seat, outcome }] = event.seatOutcomes;
			answers[seat][outcome === "right" ? "rightAnswers" : "missedAnswers"]++;
		}
	}
	const answeredTurns = table.completedTurns - progress.passedTurns;
	if (
		progress.openingCount < answeredTurns ||
		progress.openingCount > answeredTurns + 1
	) {
		fail(
			"openings per turn",
			"one per completed turn with a question and at most one pending",
			progress.openingCount,
		);
	}
	return returned;
};

const applyGameStep = (
	position,
	selected,
	{
		action,
		cell,
		settings,
		progress,
		stress,
		engine,
		activity,
		apply,
		advance,
		fail,
	},
) => {
	let table = position;
	let comparison;
	if (
		stress &&
		progress.step %
			(cell.stress === "cover"
				? settings.coverFrequencyCount
				: settings.restoreFrequencyCount) ===
			0
	) {
		comparison = apply(engine.applyTableAction, table, {
			selected: action,
			now: table.runningSince + selected.elapsed,
		});
		activity.interrupted(cell.stress);
		table = interruptedPosition({
			engine,
			table,
			mode: cell.stress,
			now: table.runningSince,
			delay: settings.interruptionMs,
			apply,
			fail,
		});
	}
	const next = apply(advance, table, {
		selected: action,
		now: table.runningSince + selected.elapsed,
	});
	if (
		comparison &&
		!(
			isDeepStrictEqual(comparable(next.table), comparable(comparison.table)) &&
			isDeepStrictEqual(next.events, comparison.events)
		)
	)
		fail("continued play", "same accepted action after interruption", action);
	return next;
};

const verifyGameEnd = (
	table,
	{ cell, rule, endReasons, answers, evidence, fail },
) => {
	if (table.endReason) {
		if (!endReasons.includes(table.endReason))
			fail("end reason", endReasons, table.endReason);
		const report = table.report;
		if (
			report?.reason !== table.endReason ||
			report.completedTurns !== table.completedTurns ||
			report.activeMs !== table.activeMs ||
			!isDeepStrictEqual(
				report.places.map((row) => row.seat).sort(),
				table.seats.map(({ id }) => id).sort(),
			) ||
			report.places.some(
				({ seat, turnMs, rightAnswers, missedAnswers }) =>
					turnMs !== table.seatTimes[seat] ||
					rightAnswers !== answers[seat].rightAnswers ||
					missedAnswers !== answers[seat].missedAnswers,
			)
		) {
			fail(
				"end report",
				"one standing and complete counts for every seat",
				report,
			);
		}
		if (cell.game === "flash") {
			const key = `forSeats${cell.seats}`;
			const total = rule.boardSizeBySeats[key] * rule.boardCountBySeats[key];
			if (
				table.completedTurns !== total ||
				Object.values(evidence.turns).some(
					(turns) => turns !== total / cell.seats,
				)
			) {
				fail(
					"Flash turns",
					{ total, perSeat: total / cell.seats },
					evidence.turns,
				);
			}
		}
	}
};

const playTurns = (
	opening,
	{
		legal: openingActions,
		progress,
		settings,
		player,
		guard,
		engine,
		cell,
		stress,
		activity,
		apply,
		advance,
		fail,
		turnBound,
		admitted,
		askedThisPass,
		answers,
	},
) => {
	let table = opening;
	let legal = openingActions;
	while (!table.endReason && progress.step < settings.stepLimitCount) {
		progress.step++;
		progress.action = null;
		progress.state = table.phase;
		let selected;
		try {
			selected = player(table, legal);
		} catch (error) {
			fail("player action", "an offered gameplay action", error.message);
		}
		const action = selected.action ?? null;
		progress.action = action;
		if (progress.step - progress.lastOpeningStep > guard)
			fail("step guard", guard, progress.step - progress.lastOpeningStep);
		if (!legal.includes(action))
			fail("legal action", "an offered gameplay action", action);
		const before = {
			actor: table.turnSeat,
			completed: table.completedTurns,
			direction: table.lastCard?.direction,
			bound: table.cardQuestions?.[action.id],
			verdict: table.results.at(-1),
		};
		const next = applyGameStep(table, selected, {
			action,
			cell,
			settings,
			progress,
			stress,
			engine,
			activity,
			apply,
			advance,
			fail,
		});
		table = next.table;
		progress.expectedActiveMs += selected.elapsed;
		if (table.activeMs !== progress.expectedActiveMs)
			fail("active clock", progress.expectedActiveMs, table.activeMs);
		const increment = verifyTurnTransition(table, next.events, {
			before,
			action,
			engine,
			turnBound,
			progress,
			fail,
		});
		const returned = recordAcceptedEvents(table, next.events, {
			before,
			progress,
			admitted,
			askedThisPass,
			answers,
			fail,
		});
		legal = engine.listLegalActions(table);
		verifyPosition(table, legal, {
			answers,
			openingCount: progress.openingCount,
			fail,
		});
		activity.advance(table, next.events, {
			...before,
			completed: increment,
			returned,
		});
		if (increment && !table.endReason) activity.entry(table, legal);
	}
	return table;
};

export const playGame = (
	cell,
	prepared,
	{
		settings,
		seed,
		gameIndex,
		turnBound = prepared.rule.deckChoices
			? settings.stepLimitCount
			: Math.floor(settings.stepLimitCount / MINIMUM_STEPS_PER_TURN),
	},
) => {
	const { engine, draft, cards, rule, endReasons } = prepared;
	const random = streams(seed, gameIndex, settings.timeoutEveryCount);
	const { gameSeed } = random;
	const replay = { game: cell.game, cell: cell.id, seed, gameSeed, gameIndex };
	const progress = {
		step: 0,
		action: null,
		state: "start",
		openingCount: 0,
		passedTurns: 0,
		lastOpeningStep: 0,
		expectedActiveMs: 0,
	};
	let table;
	const fail = (invariant, expected, actual) => {
		const details = {
			...replay,
			step: progress.step,
			state: progress.state,
			action: progress.action,
			invariant,
			expected,
			actual,
		};
		throw Object.assign(new Error(invariant), { details });
	};
	const stress = cell.stress !== "plain";
	const advance = stress ? engine.applyTableAction : engine.advanceCandidate;
	const player = createGamePlayer(cell, cards, { settings, ...random });
	const apply = (move, position, { selected, now }) => {
		const { revision, tableId } = position;
		const token = { ...selected, tableId, revision, now };
		try {
			const result = move(position, token);
			if (result.table.revision !== revision + 1)
				fail("accepted revision", revision + 1, result.table.revision);
			return result;
		} catch (error) {
			if (error.details) throw error;
			fail("engine step", "accepted transition", error.message);
		}
	};

	let start;
	try {
		start = (stress ? engine.start : engine.startCandidate)(draft, {
			tableId: `played-${gameSeed}`,
			seed: gameSeed,
			now: 0,
		});
	} catch (error) {
		fail("start", "playable setup", error.message);
	}
	table = start.table;
	if (!table) fail("start", "playable setup", null);
	const activity = createSeatActivity(table, cards);
	const admitted = new Set(table.pool ?? Object.keys(table.ledger.questions));
	const askedThisPass = new Set();
	const answers = structuredClone(table.answerCounts);
	const legal = engine.listLegalActions(table);
	verifyPosition(table, legal, {
		answers,
		openingCount: progress.openingCount,
		fail,
	});
	activity.entry(table, legal);
	const guard =
		settings.decisionStepAllowancePerQuestionCount +
		settings.housekeepingStepsPerSeatCount * table.seats.length;
	table = playTurns(table, {
		legal,
		progress,
		settings,
		player,
		guard,
		engine,
		cell,
		stress,
		activity,
		apply,
		advance,
		fail,
		turnBound,
		admitted,
		askedThisPass,
		answers,
	});
	const evidence = activity.finish(table);
	const firstPlace = table.rules.shared.firstPlace;
	verifyGameEnd(table, { cell, rule, endReasons, answers, evidence, fail });
	return {
		...replay,
		step: progress.step,
		reason: table.endReason,
		completedTurns: table.completedTurns,
		activeMs: table.activeMs,
		winners:
			table.report?.places
				.filter((row) => row.place === firstPlace)
				.map((row) => row.seat) ?? [],
		turnBound,
		activity: evidence,
	};
};
