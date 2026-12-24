// The head runs before styles so a restoring table never flashes the catalogue.
import { readStoredProgress } from "../../shared/adapters/read-stored-progress.mjs";
import { restoreTime } from "../engine/restore-time.mjs";
import {
	CURRENT_GAME_KEY,
	RETIRED_GAME_KEYS,
	snapshotKey,
	listSnapshotKeys,
	isSnapshot,
} from "../engine/checkpoint-keys.mjs";
import {
	snapshotVersion,
	samePosition,
} from "../engine/checkpoint-version.mjs";
export function savedGameOpeningScript() {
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

export function savedGame({
	store,
	origin,
	exclusive,
	notice,
	lost,
	fingerprint,
	validate,
}) {
	const snapshotKeys = new Set(listSnapshotKeys());
	const access = () => store ?? origin.localStorage;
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

	function warn() {
		if (reportedFailure) return;
		reportedFailure = true;
		notice?.();
	}

	function readHead() {
		const key = access().getItem(CURRENT_GAME_KEY);
		if (!snapshotKeys.has(key)) return { key, table: null };
		const game = key.split(".").at(-1);
		const progress = readStoredProgress({
			store: access(),
			key,
			version: snapshotVersion(game),
			fingerprint,
			valid: (value) => isSnapshot(value, key),
		});
		return {
			key,
			table: progress.state === "current" ? progress.record : null,
		};
	}

	function head() {
		if (keepsPosition) {
			try {
				lastDurable = memory = readHead().table;
			} catch {
				keepsPosition = false;
				warn();
			}
		}
		return memory;
	}

	function prune(keep) {
		try {
			const storage = access();
			for (const key of [...snapshotKeys, ...RETIRED_GAME_KEYS]) {
				if (key !== keep && storage.getItem(key) !== null)
					storage.removeItem(key);
			}
		} catch {
			warn();
		}
	}

	function clear() {
		memory = null;
		try {
			// A volatile visit may end its own earlier durable game, even after a refused write.
			if (!keepsPosition && !samePosition(lastDurable, readHead().table))
				return;
			access().removeItem(CURRENT_GAME_KEY);
			lastDurable = null;
		} catch {
			keepsPosition = false;
			warn();
			return;
		}
		prune(null);
	}

	function restoreLocked(check, expected) {
		const table = head();
		if (expected !== undefined && !samePosition(table, expected))
			return { table: null, events: [], changed: true };
		const restored = table && structuredClone(table);
		let incompatible = false,
			key = restored && snapshotKey(restored.game);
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
				key = access().getItem(CURRENT_GAME_KEY);
				incompatible = key !== null;
			} catch {
				keepsPosition = false;
				warn();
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
		if (keepsPosition) prune(table ? snapshotKey(table.game) : null);
		if (restored) {
			restoreTime(restored);
			return { table: restored, events: [] };
		}
		return { table: null, events: [] };
	}

	function conflict(expected) {
		if (samePosition(head(), expected)) return null;
		return {
			table: expected
				? { ...expected, covers: ["pause"], runningSince: null }
				: null,
			events: [{ type: "newerTableFound" }],
		};
	}

	function persist(transition) {
		const { table, events } = transition;
		if (!table) return transition;
		if (events.some((event) => ["ended", "abandoned"].includes(event.type))) {
			clear();
			return transition;
		}
		const previousKey = lastDurable && snapshotKey(lastDurable.game);
		const key = snapshotKey(table.game);
		memory = { ...table, runningSince: null };
		delete memory.answerDeadline;
		if (!keepsPosition) return transition;
		try {
			const storage = access();
			storage.setItem(key, JSON.stringify(memory));
			if (previousKey !== key) storage.setItem(CURRENT_GAME_KEY, key);
			lastDurable = memory;
		} catch {
			keepsPosition = false;
			warn();
			return transition;
		}
		if (previousKey !== key) prune(key);
		return transition;
	}

	function start(engine, draft, inputs, accepted) {
		return lock(() => {
			head();
			const transition = persist(engine.start(draft, inputs));
			if (transition.table) accepted?.(transition.table);
			return transition;
		});
	}

	function commit(expected, next) {
		return lock(() => {
			const lost = conflict(expected);
			if (lost) return lost;
			const transition = typeof next === "function" ? next() : next;
			return samePosition(transition.table, expected)
				? transition
				: persist(transition);
		});
	}

	function home(expected, accepted) {
		return lock(() => {
			const lost = conflict(expected);
			if (lost) return lost;
			clear();
			accepted?.();
			return { table: null, events: [] };
		});
	}

	return {
		peek: head,
		restore: (check = validate, expected) =>
			lock(() => restoreLocked(check, expected)),
		start,
		commit,
		home,
		observes: (key) =>
			key === null || key === CURRENT_GAME_KEY || snapshotKeys.has(key),
		matches: (expected) => samePosition(head(), expected),
	};
}

function hasSavedGame(origin, pointer, keys) {
	try {
		return keys.includes(origin.localStorage.getItem(pointer));
	} catch {
		return false;
	}
}
