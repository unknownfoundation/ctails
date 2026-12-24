// One record keeps typed names and the current table's setup, including through the result.
import { readStoredProgress } from "../../shared/adapters/read-stored-progress.mjs";
import { GAME } from "../consts/game-vocabulary.mjs";
import { readStoredTableSettings, formatSeatName } from "../engine/offer.mjs";
const SETTINGS_KEY = "cloudforest.settings";
const RETIRED_SETTINGS_KEY = "cloudforest.settings.v7";
const SETTINGS_VERSION = 7;
const isTextList = (value) =>
	Array.isArray(value) && value.every((entry) => typeof entry === "string");

export function buildTableSettings({
	store,
	origin,
	notice,
	maximumCharacters,
	maximumSeats,
}) {
	const readStorage = () => store ?? origin.localStorage;
	let memory = { names: [], table: null },
		tableId = null,
		keepsSettings = true;

	function showSettingsUnavailable() {
		keepsSettings = false;
		notice?.();
	}

	function buildNamesBySlot(names) {
		return isTextList(names)
			? names
					.slice(0, maximumSeats)
					.map((name) => formatSeatName(name, maximumCharacters))
			: [];
	}

	function readRecord(storage, key) {
		const progress = readStoredProgress({
			store: storage,
			key,
			version: SETTINGS_VERSION,
			valid: (record) =>
				isTextList(record.names) &&
				(record.table === null ||
					Boolean(readStoredTableSettings(record.table))),
		});
		if (progress.state === "current") return progress.record;
		if (progress.state !== "missing") storage.removeItem(key);
		return null;
	}

	function read() {
		if (keepsSettings) {
			try {
				readSavedSettings();
			} catch {
				showSettingsUnavailable();
			}
		}
		const { names, table } = structuredClone(memory);
		return { names, table: table && { ...table, names } };
	}

	function readSavedSettings() {
		const storage = readStorage();
		const current = readRecord(storage, SETTINGS_KEY);
		const retired = readRecord(storage, RETIRED_SETTINGS_KEY);
		const value = current ?? retired;
		const names = buildNamesBySlot(value?.names);
		const table = value?.table ?? null;
		tableId = table && typeof value.tableId === "string" ? value.tableId : null;
		memory = { names, table };
		if (retired) {
			if (!current) write(memory, tableId);
			if (keepsSettings) storage.removeItem(RETIRED_SETTINGS_KEY);
		}
	}

	function write(record, id) {
		memory = record;
		tableId = id;
		if (keepsSettings) {
			try {
				readStorage().setItem(
					SETTINGS_KEY,
					JSON.stringify({
						v: SETTINGS_VERSION,
						...record,
						...(id ? { tableId: id } : {}),
					}),
				);
			} catch {
				showSettingsUnavailable();
			}
		}
	}

	function save(
		{
			game,
			seats,
			names = [],
			areas = [],
			way,
			answerSeconds,
			height,
			captionShown,
			decks,
			services,
		},
		id = null,
	) {
		const typed = buildNamesBySlot(names);
		const readGameFields = () => {
			if (game === GAME.ladder) {
				return { height, captionShown };
			}
			if (game === GAME.lastCard || game === GAME.flash) {
				return { captionShown };
			}
			return {};
		};
		write(
			{
				names: typed,
				table: {
					game,
					seats: structuredClone(seats),
					areas: [...areas],
					way,
					answerSeconds,
					...(decks !== undefined && { decks }),
					...(game === GAME.collect && services !== undefined && { services }),
					...readGameFields(),
				},
			},
			id,
		);
	}

	function saveSeatNames(names) {
		const previous = read();
		const typed = buildNamesBySlot(names);
		if (JSON.stringify(typed) === JSON.stringify(previous.names)) return;
		write({ ...memory, names: typed }, tableId);
	}

	function clearTableSettings(expectedTableId) {
		const { names } = read();
		if (expectedTableId !== undefined && tableId !== expectedTableId) return;
		if (memory.table === null) return;
		write({ names, table: null }, null);
	}

	const buildNewTableSettings = (defaults) => ({
		...defaults,
		names: read().names,
	});

	function readSettingsForTable(id) {
		const { table } = read();
		return tableId === id ? table : null;
	}

	return {
		read,
		save,
		saveSeatNames,
		clearTableSettings,
		buildNewTableSettings,
		readSettingsForTable,
	};
}
