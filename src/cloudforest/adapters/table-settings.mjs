// One record keeps typed names and the current table's setup, including through the result.
import { GAME } from "../consts/game-vocabulary.mjs";
import { readStoredTableSettings, seatName } from "../engine/offer.mjs";
const SETTINGS_KEY = "cloudforest.settings.v7";
const SETTINGS_VERSION = 7;
const isTextList = (value) =>
	Array.isArray(value) && value.every((entry) => typeof entry === "string");

export function settings({
	store,
	origin,
	notice,
	maximumCharacters,
	maximumSeats,
}) {
	const access = () => store ?? origin.localStorage;
	let memory = { names: [], table: null },
		tableId = null,
		keepsSettings = true;

	function unavailable() {
		keepsSettings = false;
		notice?.();
	}

	function namesBySlot(names) {
		return isTextList(names)
			? names
					.slice(0, maximumSeats)
					.map((name) => seatName(name, maximumCharacters))
			: [];
	}

	function read() {
		if (keepsSettings) {
			try {
				const raw = access().getItem(SETTINGS_KEY);
				let value;
				try {
					value = JSON.parse(raw);
				} catch (error) {
					if (!(error instanceof SyntaxError)) throw error;
				}
				const names = namesBySlot(
					value?.v === SETTINGS_VERSION ? value.names : null,
				);
				const table =
					value?.v === SETTINGS_VERSION
						? readStoredTableSettings(value.table)
						: null;
				tableId =
					table && typeof value.tableId === "string" ? value.tableId : null;
				memory = { names, table };
			} catch {
				unavailable();
			}
		}
		const { names, table } = structuredClone(memory);
		return { names, table: table && { ...table, names } };
	}

	function write(record, id) {
		memory = record;
		tableId = id;
		if (keepsSettings) {
			try {
				access().setItem(
					SETTINGS_KEY,
					JSON.stringify({
						v: SETTINGS_VERSION,
						...record,
						...(id ? { tableId: id } : {}),
					}),
				);
			} catch {
				unavailable();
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
		const typed = namesBySlot(names);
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
					...(game === GAME.ladder
						? { height, captionShown }
						: game === GAME.lastCard || game === GAME.flash
							? { captionShown }
							: {}),
				},
			},
			id,
		);
	}

	function remember(names) {
		const previous = read();
		const typed = namesBySlot(names);
		if (JSON.stringify(typed) === JSON.stringify(previous.names)) return;
		write({ ...memory, names: typed }, tableId);
	}

	function reset(expectedTableId) {
		const { names } = read();
		if (expectedTableId !== undefined && tableId !== expectedTableId) return;
		if (memory.table === null) return;
		write({ names, table: null }, null);
	}

	const newTable = (defaults) => ({ ...defaults, names: read().names });

	function forTable(id) {
		const { table } = read();
		return tableId === id ? table : null;
	}

	return { read, save, remember, reset, newTable, forTable };
}
