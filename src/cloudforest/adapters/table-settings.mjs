// One record keeps typed names and the current table's setup, including through the result.
import { readStoredProgress } from "../../shared/adapters/read-stored-progress.mjs";
import { formatSeatName } from "../engine/format-seat-name.mjs";
import {
	hasValidGameSettingsFields,
	selectGameSettingsFields,
} from "../engine/game-settings-fields.mjs";

const SETTINGS_KEY = "cloudforest.settings";

export const SETTINGS_VERSION = 7;

const isTextList = (value) =>
	Array.isArray(value) && value.every((entry) => typeof entry === "string");

const readStoredTableSettings = (tableSettings) => {
	return tableSettings &&
		!Array.isArray(tableSettings) &&
		typeof tableSettings.game === "string" &&
		Array.isArray(tableSettings.seats) &&
		tableSettings.seats.every(
			(seat) =>
				seat &&
				typeof seat.id === "string" &&
				Array.isArray(seat.slots) &&
				seat.slots.every(Number.isSafeInteger) &&
				Array.isArray(seat.animals) &&
				seat.animals.every((animal) => typeof animal === "string") &&
				seat.slots.length === seat.animals.length,
		) &&
		Array.isArray(tableSettings.areas) &&
		tableSettings.areas.every((area) => typeof area === "string") &&
		typeof tableSettings.way === "string" &&
		Number.isFinite(tableSettings.answerSeconds) &&
		(tableSettings.decks === undefined ||
			Number.isSafeInteger(tableSettings.decks)) &&
		hasValidGameSettingsFields(tableSettings)
		? tableSettings
		: null;
};

const readRecord = (storage) => {
	const progress = readStoredProgress({
		store: storage,
		key: SETTINGS_KEY,
		version: SETTINGS_VERSION,
		valid: (record) =>
			isTextList(record.names) &&
			(record.table === null || Boolean(readStoredTableSettings(record.table))),
	});
	if (progress.state === "current") return progress.record;
	if (progress.state !== "missing") storage.removeItem(SETTINGS_KEY);
	return null;
};

export const buildTableSettings = ({
	store,
	origin,
	notice,
	maximumCharacters,
	maximumSeats,
}) => {
	const readStorage = () => store ?? origin.localStorage;
	let memory = { names: [], table: null },
		tableId = null,
		keepsSettings = true;
	const writeSettingsUnavailableNotice = () => {
		keepsSettings = false;
		notice?.();
	};
	const buildNamesBySlot = (names) => {
		return isTextList(names)
			? names
					.slice(0, maximumSeats)
					.map((name) => formatSeatName(name, maximumCharacters))
			: [];
	};
	const write = (record, id) => {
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
				writeSettingsUnavailableNotice();
			}
		}
	};
	const readSavedSettings = () => {
		const storage = readStorage();
		const value = readRecord(storage);
		const names = buildNamesBySlot(value?.names);
		const table = value?.table ?? null;
		tableId = table && typeof value.tableId === "string" ? value.tableId : null;
		memory = { names, table };
	};
	const read = () => {
		if (keepsSettings) {
			try {
				readSavedSettings();
			} catch {
				writeSettingsUnavailableNotice();
			}
		}
		const { names, table } = structuredClone(memory);
		return { names, table: table && { ...table, names } };
	};
	const save = (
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
	) => {
		const typed = buildNamesBySlot(names);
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
					...selectGameSettingsFields(game, {
						...(services !== undefined && { services }),
						height,
						captionShown,
					}),
				},
			},
			id,
		);
	};
	const saveSeatNames = (names) => {
		const previous = read();
		const typed = buildNamesBySlot(names);
		if (JSON.stringify(typed) === JSON.stringify(previous.names)) return;
		write({ ...memory, names: typed }, tableId);
	};
	const clearTableSettings = (expectedTableId) => {
		const { names } = read();
		if (expectedTableId !== undefined && tableId !== expectedTableId) return;
		if (memory.table === null) return;
		write({ names, table: null }, null);
	};
	const buildNewTableSettings = (defaults) => ({
		...defaults,
		names: read().names,
	});
	const readSettingsForTable = (id) => {
		const { table } = read();
		return tableId === id ? table : null;
	};
	return {
		read,
		save,
		saveSeatNames,
		clearTableSettings,
		buildNewTableSettings,
		readSettingsForTable,
	};
};
