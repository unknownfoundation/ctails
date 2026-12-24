// The head runs before styles so a restoring table never flashes the catalogue.
import { COVER_REASON_PAUSE } from "../consts/game-vocabulary.mjs";
import { readStoredProgress } from "../../shared/adapters/read-stored-progress.mjs";
import { MILLISECONDS_PER_DAY } from "../../shared/consts/time.mjs";
import { CHECKPOINT_RETENTION_DAYS } from "../config/checkpoint.mjs";
import { applyRestoredTime } from "../engine/restore-time.mjs";
import {
	CURRENT_GAME_KEY,
	RETIRED_GAME_KEYS,
	RETIRED_TABLE_CHECKPOINT_KEYS,
	findCheckpointKey,
	listCheckpointKeys,
	isCheckpointForKey,
} from "../engine/checkpoint-keys.mjs";
import {
	findCheckpointVersion,
	isSamePosition,
} from "../engine/checkpoint-version.mjs";
const RETENTION_MS = CHECKPOINT_RETENTION_DAYS * MILLISECONDS_PER_DAY;

export function renderSavedGameOpeningScript() {
	return (
		"(" +
		hasSavedGame.toString() +
		")(window," +
		JSON.stringify(CURRENT_GAME_KEY) +
		"," +
		JSON.stringify(listCheckpointKeys()) +
		")"
	);
}

export function buildCheckpointStore({
	store,
	origin,
	exclusive,
	notice,
	lost,
	fingerprint,
	isCheckpointValid,
	readClock,
}) {
	const checkpointKeys = new Set(listCheckpointKeys());
	const readStorage = () => store ?? origin.localStorage;
	// Compare and replace the selected checkpoint under one origin-wide lock.
	const lock =
		exclusive ??
		((operation) =>
			origin.navigator.locks
				? origin.navigator.locks.request(CURRENT_GAME_KEY, operation)
				: operation());
	let memory = null,
		lastDurable = null,
		keepsPosition = true,
		reportedFailure = false;

	function showStorageWarning() {
		if (reportedFailure) return;
		reportedFailure = true;
		notice?.();
	}

	function readHead() {
		const storage = readStorage();
		const key = storage.getItem(CURRENT_GAME_KEY);
		if (!checkpointKeys.has(key)) {
			const newlyRetired = RETIRED_TABLE_CHECKPOINT_KEYS.includes(key);
			return { key, table: null, shouldRecover: key !== null && !newlyRetired };
		}
		const game = key.split(".").at(-1);
		const progress = readStoredProgress({
			store: storage,
			key,
			version: findCheckpointVersion(game),
			fingerprint,
			valid: (value) =>
				isCheckpointForKey(value, key) &&
				Number.isFinite(value.savedAt) &&
				value.savedAt >= 0,
		});
		if (progress.state !== "current")
			return { key, table: null, shouldRecover: true };
		const { savedAt, ...table } = progress.record;
		return {
			key,
			table: readClock() - savedAt > RETENTION_MS ? null : table,
			shouldRecover: false,
		};
	}

	function readCurrentCheckpoint(recover = false) {
		if (keepsPosition) {
			try {
				const { key, table, shouldRecover } = readHead();
				lastDurable = memory = table;
				if (key !== null && !table) {
					readStorage().removeItem(CURRENT_GAME_KEY);
					clearRetiredCheckpoints(null);
					if (recover && shouldRecover) showLostGame(key);
				}
			} catch {
				keepsPosition = false;
				showStorageWarning();
			}
		}
		return memory;
	}

	function showLostGame(key) {
		lost?.(
			checkpointKeys.has(key) || RETIRED_GAME_KEYS.includes(key)
				? key.split(".").at(-1)
				: null,
		);
	}

	function clearRetiredCheckpoints(keep) {
		try {
			const storage = readStorage();
			for (const key of [...checkpointKeys, ...RETIRED_GAME_KEYS]) {
				if (key !== keep && storage.getItem(key) !== null)
					storage.removeItem(key);
			}
		} catch {
			showStorageWarning();
		}
	}

	function clear() {
		memory = null;
		try {
			// A volatile visit may end its own earlier durable game, even after a refused write.
			if (!(keepsPosition || isSamePosition(lastDurable, readHead().table)))
				return;
			readStorage().removeItem(CURRENT_GAME_KEY);
			lastDurable = null;
		} catch {
			keepsPosition = false;
			showStorageWarning();
			return;
		}
		clearRetiredCheckpoints(null);
	}

	function loadLockedCheckpoint(check, expected) {
		const table = readCurrentCheckpoint(true);
		if (expected !== undefined && !isSamePosition(table, expected))
			return { table: null, events: [], changed: true };
		const { restored, incompatible, key } = buildRestoredCheckpoint(
			table,
			check,
		);
		if (incompatible) {
			clear();
			showLostGame(key);
			return { table: null, events: [] };
		}
		if (keepsPosition)
			clearRetiredCheckpoints(table ? findCheckpointKey(table.game) : null);
		if (restored) {
			applyRestoredTime(restored);
			return { table: restored, events: [] };
		}
		return { table: null, events: [] };
	}

	const operations = buildCheckpointOperations({
		readCurrentCheckpoint,
		clear,
		lock,
		readStorage,
		readClock,
		readLastDurableKey: () =>
			lastDurable && findCheckpointKey(lastDurable.game),
		applyMemory: (value) => {
			memory = value;
		},
		hasDurablePosition: () => keepsPosition,
		applyLastDurable: (value) => {
			lastDurable = value;
		},
		refuseStorage: () => {
			keepsPosition = false;
			showStorageWarning();
		},
		clearRetiredCheckpoints,
	});

	return {
		readCurrentCheckpoint: () => lock(() => readCurrentCheckpoint(true)),
		loadPlayCheckpoint: (check = isCheckpointValid, expected) =>
			lock(() => loadLockedCheckpoint(check, expected)),
		...operations,
		observes: (key) =>
			key === null || key === CURRENT_GAME_KEY || checkpointKeys.has(key),
		matches: (expected) =>
			lock(() => isSamePosition(readCurrentCheckpoint(), expected)),
	};
}

function hasSavedGame(origin, pointer, keys) {
	try {
		return keys.includes(origin.localStorage.getItem(pointer));
	} catch {
		return false;
	}
}

function buildRestoredCovers(covers) {
	// Validate uniqueness before merging the two reasons for a pause.
	if (new Set(covers).size !== covers.length)
		throw new Error("Duplicate covers in saved game");
	return covers.includes(COVER_REASON_PAUSE)
		? covers.filter((reason) => reason !== "leave")
		: covers.map((reason) =>
				reason === "leave" ? COVER_REASON_PAUSE : reason,
			);
}

function buildRestoredCheckpoint(table, check) {
	const restored = table && structuredClone(table);
	const key = restored && findCheckpointKey(restored.game);
	if (!restored) return { restored, incompatible: false, key };
	const { covers } = restored;
	try {
		if (Array.isArray(covers) && covers.includes("leave"))
			restored.covers = buildRestoredCovers(covers);
		return { restored, incompatible: !check(restored), key };
	} catch {
		return { restored, incompatible: true, key };
	}
}

function buildCheckpointOperations({
	readCurrentCheckpoint,
	clear,
	lock,
	readStorage,
	readClock,
	readLastDurableKey,
	applyMemory,
	hasDurablePosition,
	applyLastDurable,
	refuseStorage,
	clearRetiredCheckpoints,
}) {
	function resolveCheckpointConflict(expected) {
		if (isSamePosition(readCurrentCheckpoint(), expected)) return null;
		return {
			table: expected
				? { ...expected, covers: [COVER_REASON_PAUSE], runningSince: null }
				: null,
			events: [{ type: "newerTableFound" }],
		};
	}

	function saveTransition(transition) {
		const { table, events } = transition;
		if (!table) return transition;
		if (events.some((event) => ["ended", "abandoned"].includes(event.type))) {
			clear();
			return transition;
		}
		const previousKey = readLastDurableKey();
		const key = findCheckpointKey(table.game);
		const memory = { ...table, runningSince: null };
		// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
		delete memory.answerDeadline;
		applyMemory(memory);
		if (!hasDurablePosition()) return transition;
		try {
			const storage = readStorage();
			storage.setItem(key, JSON.stringify({ ...memory, savedAt: readClock() }));
			if (previousKey !== key) storage.setItem(CURRENT_GAME_KEY, key);
			applyLastDurable(memory);
		} catch {
			refuseStorage();
			return transition;
		}
		if (previousKey !== key) clearRetiredCheckpoints(key);
		return transition;
	}

	function start({ engine, draft, inputs, accepted }) {
		return lock(() => {
			readCurrentCheckpoint();
			const transition = saveTransition(engine.start(draft, inputs));
			if (transition.table) accepted?.(transition.table);
			return transition;
		});
	}

	function saveCheckpointTransition(expected, next) {
		return lock(() => {
			const lost = resolveCheckpointConflict(expected);
			if (lost) return lost;
			const transition = typeof next === "function" ? next() : next;
			return isSamePosition(transition.table, expected)
				? transition
				: saveTransition(transition);
		});
	}

	function clearTableCheckpoint(expected, accepted) {
		return lock(() => {
			const lost = resolveCheckpointConflict(expected);
			if (lost) return lost;
			clear();
			accepted?.();
			return { table: null, events: [] };
		});
	}

	return { start, saveCheckpointTransition, clearTableCheckpoint };
}
