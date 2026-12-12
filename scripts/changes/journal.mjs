// The rows of the journal of changes and the file that holds them: a row for each visible change (the site, the screen, what
// changed, the kind, was, is, why, and the frames before and after at two widths). The journal is a JSON list of rows; this
// module makes, checks, writes and reads them, and runs nothing when loaded.

export const KINDS = Object.freeze(["added", "removed", "changed"]);
export const SIDES = Object.freeze(["before", "after"]);
// the widths the frames are taken at: a phone and a desktop
export const WIDTHS = Object.freeze([360, 1440]);
const ROW_FIELDS = Object.freeze([
	"id",
	"site",
	"screen",
	"what",
	"kind",
	"was",
	"is",
	"why",
	"removal",
	"frames",
]);
const TEXT_FIELDS = Object.freeze(["site", "screen", "what", "why"]);
const NUMBER_DIGITS = 3;
// where a row's frames lie, beside the journal file
export const FRAMES_FOLDER = "frames";
const JSON_INDENT = 2;

export class JournalError extends Error {
	constructor(message, options) {
		super(message, options);
		this.name = "JournalError";
	}
}

const isText = (value) => typeof value === "string" && value.trim() !== "";
const isObject = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);

// the sides a kind has frames for: nothing was there before an added row, nothing is there after a removed one
function sidesOf(kind) {
	if (kind === "added") return ["after"];
	if (kind === "removed") return ["before"];
	return SIDES;
}

// the files of a row's frames, by side and width; a side the kind has none for is null
function framePaths({ id, kind }) {
	const held = sidesOf(kind);
	return Object.fromEntries(
		SIDES.map((side) => [
			side,
			held.includes(side)
				? Object.fromEntries(
						WIDTHS.map((width) => [
							width,
							`${FRAMES_FOLDER}/${id}-${side}-${width}.png`,
						]),
					)
				: null,
		]),
	);
}

// the fault of a row's fields as a message that names the field, or null
function faultOf(fields) {
	for (const name of TEXT_FIELDS) {
		if (!isText(fields[name])) return `"${name}" is a text that is not empty`;
	}
	if (!KINDS.includes(fields.kind))
		return `"kind" is one of ${KINDS.join(", ")}`;
	const { kind, was, is, removal } = fields;
	if (kind === "added" && was !== null) return '"was" is null on an added row';
	if (kind !== "added" && !isText(was))
		return `"was" is a text that is not empty on a ${kind} row`;
	if (kind === "removed" && is !== null) return '"is" is null on a removed row';
	if (kind !== "removed" && !isText(is))
		return `"is" is a text that is not empty on a ${kind} row`;
	if (kind !== "removed" && removal !== null)
		return `"removal" is null on a ${kind} row`;
	if (
		kind === "removed" &&
		removal !== null &&
		!(Number.isInteger(removal) && removal >= 1)
	)
		return '"removal" is the number of an item of the list, a whole number of at least 1, or null';
	return null;
}

// the id a site's next row has: one above the highest number among that site's ids, in three digits; a count of rows would
// repeat an id once a row is taken out of the file
function idOf(site, rows) {
	const prefix = `${site}-`;
	const numbers = rows
		.filter(
			(row) =>
				row.site === site &&
				typeof row.id === "string" &&
				row.id.startsWith(prefix),
		)
		.map((row) => row.id.slice(prefix.length))
		.filter((digits) => /^\d+$/.test(digits))
		.map(Number);
	return `${prefix}${String(Math.max(0, ...numbers) + 1).padStart(NUMBER_DIGITS, "0")}`;
}

// A row from its fields, numbered after the rows already in the journal; a fault is refused, naming the field.
export function makeRow(fields, rows) {
	const fault = faultOf(fields);
	if (fault) throw new JournalError(`row: ${fault}`);
	const { site, screen, what, kind, was, is, why, removal } = fields;
	const id = idOf(site, rows);
	return {
		id,
		site,
		screen,
		what,
		kind,
		was,
		is,
		why,
		removal,
		frames: framePaths({ id, kind }),
	};
}

// The row of the journal's own file held to the rules of a row, by its place (1 for the first).
function checkRow(row, place, seen) {
	const at = `row ${place}`;
	if (!isObject(row)) throw new JournalError(`${at}: is no object`);
	for (const name of Object.keys(row)) {
		if (!ROW_FIELDS.includes(name))
			throw new JournalError(
				`${at}: holds "${name}", a field the journal does not hold`,
			);
	}
	for (const name of ROW_FIELDS) {
		if (!(name in row)) throw new JournalError(`${at}: holds no "${name}"`);
	}
	const fault = faultOf(row);
	if (fault) throw new JournalError(`${at}: ${fault}`);
	if (!isText(row.id))
		throw new JournalError(`${at}: "id" is a text that is not empty`);
	if (seen.has(row.id))
		throw new JournalError(`${at}: the id ${row.id} stands twice`);
	seen.add(row.id);
	if (JSON.stringify(row.frames) !== JSON.stringify(framePaths(row))) {
		throw new JournalError(
			`${at}: "frames" are not ${FRAMES_FOLDER}/${row.id}-<side>-<width>.png of a ${row.kind} row`,
		);
	}
}

// The rows of a journal's text; a text that is not JSON, not a list, or holds a row that breaks the rules is refused.
export function parseJournal(text) {
	let rows;
	try {
		rows = JSON.parse(text);
	} catch (cause) {
		throw new JournalError("the journal is not JSON", { cause });
	}
	if (!Array.isArray(rows))
		throw new JournalError("the journal is a list of rows");
	const seen = new Set();
	rows.forEach((row, index) => {
		checkRow(row, index + 1, seen);
	});
	return rows;
}

export const serializeJournal = (rows) =>
	`${JSON.stringify(rows, null, JSON_INDENT)}\n`;

// the rows with one more, last; the list given is left as it was
export const appendRow = (rows, row) => [...rows, row];

// The state of a site's registry (pages.json) that a screen names: the page and the state put together; null for none.
export function findState(registry, screen) {
	return (
		registry.states.find((state) => `${state.page}${state.state}` === screen) ??
		null
	);
}
