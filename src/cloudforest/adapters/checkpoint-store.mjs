// The head runs before styles so a restoring table never flashes the catalogue.
import { readStoredProgress } from "../../shared/adapters/read-stored-progress.mjs";
import { applyRestoredTime } from "../engine/restore-time.mjs";
import {
	CURRENT_GAME_KEY,
	RETIRED_GAME_KEYS,
	findSnapshotKey,
	listSnapshotKeys,
	isSnapshot,
} from "../engine/checkpoint-keys.mjs";
import {
	findSnapshotVersion,
	isSamePosition,
} from "../engine/checkpoint-version.mjs";
export function renderSavedGameOpeningScript() {
	return (
		"(" +
		hasSavedGame.toString() +
		")(window," +
		JSON.stringify(CURRENT_GAME_KEY) +
		"," +
		JSON.stringify(listSnapshotKeys()) +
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
}) {
	const snapshotKeys = new Set(listSnapshotKeys());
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
		const key = readStorage().getItem(CURRENT_GAME_KEY);
		if (!snapshotKeys.has(key)) return { key, table: null };
		const game = key.split(".").at(-1);
		const progress = readStoredProgress({
			store: readStorage(),
			key,
			version: findSnapshotVersion(game),
			fingerprint,
			valid: (value) => isSnapshot(value, key),
		});
		return {
			key,
			table: progress.state === "current" ? progress.record : null,
		};
	}

	function readCurrentCheckpoint() {
		if (keepsPosition) {
			try {
				lastDurable = memory = readHead().table;
			} catch {
				keepsPosition = false;
				showStorageWarning();
			}
		}
		return memory;
	}

	function clearRetiredCheckpoints(keep) {
		try {
			const storage = readStorage();
			for (const key of [...snapshotKeys, ...RETIRED_GAME_KEYS]) {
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
			if (!keepsPosition && !isSamePosition(lastDurable, readHead().table))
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
		const table = readCurrentCheckpoint();
		if (expected !== undefined && !isSamePosition(table, expected))
			return { table: null, events: [], changed: true };
		const restored = table && structuredClone(table);
		let incompatible = false,
			key = restored && findSnapshotKey(restored.game);
		if (restored) {
			const { covers } = restored;
			try {
				if (Array.isArray(covers) && covers.includes("leave")) {
					// Validate uniqueness before merging the two reasons for a pause.
					if (new Set(covers).size !== covers.length)
						throw new Error("Duplicate covers in saved game");
					restored.covers = covers.includes("pause")
						? covers.filter((reason) => reason !== "leave")
						: covers.map((reason) => (reason === "leave" ? "pause" : reason));
				}
				incompatible = !check(restored);
			} catch {
				incompatible = true;
			}
		} else if (keepsPosition) {
			try {
				key = readStorage().getItem(CURRENT_GAME_KEY);
				incompatible = key !== null;
			} catch {
				keepsPosition = false;
				showStorageWarning();
				return { table: null, events: [] };
			}
		}
		if (incompatible) {
			clear();
			lost?.(
				snapshotKeys.has(key) || RETIRED_GAME_KEYS.includes(key)
					? key.split(".").at(-1)
					: null,
			);
			return { table: null, events: [] };
		}
		if (keepsPosition)
			clearRetiredCheckpoints(table ? findSnapshotKey(table.game) : null);
		if (restored) {
			applyRestoredTime(restored);
			return { table: restored, events: [] };
		}
		return { table: null, events: [] };
	}

	function resolveCheckpointConflict(expected) {
		if (isSamePosition(readCurrentCheckpoint(), expected)) return null;
		return {
			table: expected
				? { ...expected, covers: ["pause"], runningSince: null }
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
		const previousKey = lastDurable && findSnapshotKey(lastDurable.game);
		const key = findSnapshotKey(table.game);
		memory = { ...table, runningSince: null };
		delete memory.answerDeadline;
		if (!keepsPosition) return transition;
		try {
			const storage = readStorage();
			storage.setItem(key, JSON.stringify(memory));
			if (previousKey !== key) storage.setItem(CURRENT_GAME_KEY, key);
			lastDurable = memory;
		} catch {
			keepsPosition = false;
			showStorageWarning();
			return transition;
		}
		if (previousKey !== key) clearRetiredCheckpoints(key);
		return transition;
	}

	function start(engine, draft, inputs, accepted) {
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

	return {
		readCurrentCheckpoint,
		loadPlayCheckpoint: (check = isCheckpointValid, expected) =>
			lock(() => loadLockedCheckpoint(check, expected)),
		start,
		saveCheckpointTransition,
		clearTableCheckpoint,
		observes: (key) =>
			key === null || key === CURRENT_GAME_KEY || snapshotKeys.has(key),
		matches: (expected) => isSamePosition(readCurrentCheckpoint(), expected),
	};
}

function hasSavedGame(origin, pointer, keys) {
	try {
		return keys.includes(origin.localStorage.getItem(pointer));
	} catch {
		return false;
	}
}
