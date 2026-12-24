// Read and write the current checkpoint under an origin-wide lock.

import { readStoredProgress } from "../../shared/adapters/read-stored-progress.mjs";
import { MILLISECONDS_PER_DAY } from "../../shared/consts/time.mjs";
import { CHECKPOINT_RETENTION_DAYS } from "../config/checkpoint.mjs";
import { EVENT_ABANDONED, EVENT_ENDED } from "../consts/game-vocabulary.mjs";
import {
	CHECKPOINT_VERSION,
	isSamePosition,
} from "../engine/checkpoint-version.mjs";
import {
	buildCheckpointConflict,
	applyRestoredTime,
} from "../engine/restore-time.mjs";
import {
	CURRENT_GAME_KEY,
	findCheckpointKey,
	listCheckpointKeys,
	RETIRED_GAME_KEYS,
} from "./checkpoint-keys.mjs";
import { isCheckpointForKey } from "./checkpoint-shape.mjs";

const RETENTION_MS = CHECKPOINT_RETENTION_DAYS * MILLISECONDS_PER_DAY;

const buildRestoredCheckpoint = (table, check) => {
	const restored = table && structuredClone(table);
	const key = restored && findCheckpointKey(restored.game);
	if (!restored) return { restored, incompatible: false, key };
	return { restored, incompatible: !check(restored), key };
};

const buildCheckpointOperations = ({
	readCurrentCheckpoint,
	clear,
	runLockedCheckpointOperation,
	readStorage,
	readClock,
	readLastDurableKey,
	applyMemory,
	hasDurablePosition,
	applyLastDurable,
	refuseStorage,
	clearRetiredCheckpoints,
}) => {
	const isCurrentCheckpoint = (expected) =>
		isSamePosition(readCurrentCheckpoint(), expected);

	const saveTransition = (transition) => {
		const { table, events } = transition;
		if (!table) return transition;
		if (
			events.some((event) =>
				[EVENT_ENDED, EVENT_ABANDONED].includes(event.type),
			)
		) {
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
	};

	const saveOpeningCheckpoint = ({ start, accepted }) => {
		return runLockedCheckpointOperation(() => {
			readCurrentCheckpoint();
			const transition = saveTransition(start());
			if (transition.table) accepted?.(transition.table);
			return transition;
		});
	};

	const saveCheckpointTransition = (expected, next) => {
		return runLockedCheckpointOperation(() => {
			if (!isCurrentCheckpoint(expected))
				return buildCheckpointConflict(expected);
			const transition = typeof next === "function" ? next() : next;
			return isSamePosition(transition.table, expected)
				? transition
				: saveTransition(transition);
		});
	};

	const clearTableCheckpoint = (expected, accepted) => {
		return runLockedCheckpointOperation(() => {
			if (!isCurrentCheckpoint(expected))
				return buildCheckpointConflict(expected);
			clear();
			accepted?.();
			return { table: null, events: [] };
		});
	};

	return {
		saveOpeningCheckpoint,
		saveCheckpointTransition,
		clearTableCheckpoint,
	};
};

export const hasSavedGame = (origin, pointer, keys) => {
	try {
		return keys.includes(origin.localStorage.getItem(pointer));
	} catch {
		return false;
	}
};

export const buildCheckpointStore = ({
	store,
	origin,
	notice,
	lost,
	fingerprint,
	readClock,
}) => {
	const checkpointKeys = new Set(listCheckpointKeys());
	const readStorage = () => store ?? origin.localStorage;
	// Compare and replace the selected checkpoint under one origin-wide lock.
	const runLockedCheckpointOperation = (operation) =>
		origin.navigator.locks.request(CURRENT_GAME_KEY, operation);
	let memory = null,
		lastDurable = null,
		keepsPosition = true,
		reportedFailure = false;
	const writeStorageWarning = () => {
		if (reportedFailure) return;
		reportedFailure = true;
		notice?.();
	};
	const readHead = () => {
		const storage = readStorage();
		const key = storage.getItem(CURRENT_GAME_KEY);
		if (!checkpointKeys.has(key)) {
			return { key, table: null, shouldRecover: key !== null };
		}
		const progress = readStoredProgress({
			store: storage,
			key,
			version: CHECKPOINT_VERSION,
			fingerprint,
			valid: (value) => isCheckpointForKey(value, key),
		});
		if (progress.state !== "current")
			return { key, table: null, shouldRecover: true };
		const { savedAt, ...table } = progress.record;
		return {
			key,
			table: readClock() - savedAt > RETENTION_MS ? null : table,
			shouldRecover: false,
		};
	};
	const writeLostGameNotice = (key) => {
		lost?.(
			checkpointKeys.has(key) || RETIRED_GAME_KEYS.includes(key)
				? key.split(".").at(-1)
				: null,
		);
	};
	const clearRetiredCheckpoints = (keep) => {
		try {
			const storage = readStorage();
			for (const key of [...checkpointKeys, ...RETIRED_GAME_KEYS]) {
				if (key !== keep && storage.getItem(key) !== null)
					storage.removeItem(key);
			}
		} catch {
			writeStorageWarning();
		}
	};
	const readCurrentCheckpoint = (recover = false) => {
		if (keepsPosition) {
			try {
				const { key, table, shouldRecover } = readHead();
				lastDurable = memory = table;
				if (key !== null && !table) {
					readStorage().removeItem(CURRENT_GAME_KEY);
					clearRetiredCheckpoints(null);
					if (recover && shouldRecover) writeLostGameNotice(key);
				}
			} catch {
				keepsPosition = false;
				writeStorageWarning();
			}
		}
		return memory;
	};
	const clear = () => {
		memory = null;
		try {
			// A volatile visit may end its own earlier durable game, even after a refused write.
			if (!(keepsPosition || isSamePosition(lastDurable, readHead().table)))
				return;
			readStorage().removeItem(CURRENT_GAME_KEY);
			lastDurable = null;
		} catch {
			keepsPosition = false;
			writeStorageWarning();
			return;
		}
		clearRetiredCheckpoints(null);
	};
	const loadLockedCheckpoint = (check, expected) => {
		const table = readCurrentCheckpoint(true);
		if (expected !== undefined && !isSamePosition(table, expected))
			return { table: null, events: [], changed: true };
		const { restored, incompatible, key } = buildRestoredCheckpoint(
			table,
			check,
		);
		if (incompatible) {
			clear();
			writeLostGameNotice(key);
			return { table: null, events: [] };
		}
		if (keepsPosition)
			clearRetiredCheckpoints(table ? findCheckpointKey(table.game) : null);
		if (restored) {
			applyRestoredTime(restored);
			return { table: restored, events: [] };
		}
		return { table: null, events: [] };
	};
	const operations = buildCheckpointOperations({
		readCurrentCheckpoint,
		clear,
		runLockedCheckpointOperation,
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
			writeStorageWarning();
		},
		clearRetiredCheckpoints,
	});
	return {
		readCurrentCheckpoint: () =>
			runLockedCheckpointOperation(() => readCurrentCheckpoint(true)),
		loadPlayCheckpoint: (check, expected) =>
			runLockedCheckpointOperation(() => loadLockedCheckpoint(check, expected)),
		...operations,
		observes: (key) =>
			key === null || key === CURRENT_GAME_KEY || checkpointKeys.has(key),
		matches: (expected) =>
			runLockedCheckpointOperation(() =>
				isSamePosition(readCurrentCheckpoint(), expected),
			),
	};
};
