// Resolve marked fields from a caller’s records without opening files or guessing their identity.

const SEGMENT =
	/^(?:\.?([A-Za-z_][A-Za-z0-9_-]*)|\[(\d+)\]|\[([A-Za-z_][A-Za-z0-9_-]*)=([^\]]+)\])/;

const SEPARATOR = "#";

const PRODUCT_END = "/";

// Escape closing brackets and percent signs so a selected value cannot end its own pick.
const readChoiceIndex = (value) =>
	value.replaceAll("%5D", "]").replaceAll("%25", "%");

const readFieldKey = (current, key, walked) => {
	if (
		current === null ||
		typeof current !== "object" ||
		Array.isArray(current) ||
		!Object.hasOwn(current, key)
	)
		return {
			found: false,
			why: `holds no key "${key}"${walked ? ` after ${walked}` : ""}`,
		};

	return { found: true, value: current[key] };
};

const readFieldPosition = (current, position, walked) => {
	if (!Array.isArray(current) || Number(position) >= current.length)
		return {
			found: false,
			why: `holds no position ${position}${walked ? ` after ${walked}` : ""}`,
		};

	return { found: true, value: current[Number(position)] };
};

const readFieldPick = (current, { key: pickKey, value: pickValue }, walked) => {
	if (!Array.isArray(current))
		return {
			found: false,
			why: `is no list to pick ${pickKey}=${pickValue} from${walked ? ` after ${walked}` : ""}`,
		};

	const wanted = readChoiceIndex(pickValue);
	const matches = current.filter(
		(item) =>
			item !== null &&
			typeof item === "object" &&
			Object.hasOwn(item, pickKey) &&
			String(item[pickKey]) === wanted,
	);

	if (matches.length !== 1)
		return {
			found: false,
			why: `holds ${matches.length} items with ${pickKey}=${pickValue}, not one${walked ? ` after ${walked}` : ""}`,
		};

	return { found: true, value: matches[0] };
};

const readFieldSegment = (
	current,
	{ key, position, pickKey, pickValue },
	walked,
) => {
	if (key !== undefined) return readFieldKey(current, key, walked);
	if (position !== undefined)
		return readFieldPosition(current, position, walked);

	return readFieldPick(current, { key: pickKey, value: pickValue }, walked);
};

export const parseRecordReference = (reference) => {
	if (typeof reference !== "string" || reference.trim() === "")
		return { error: "is empty" };

	const hash = reference.indexOf(SEPARATOR);
	const file = hash < 0 ? reference : reference.slice(0, hash);
	const path = hash < 0 ? "" : reference.slice(hash + 1);
	const slash = file.indexOf(PRODUCT_END);

	if (slash <= 0 || slash === file.length - 1)
		return { error: `names no <product>/<file> before "${SEPARATOR}"` };

	return {
		file,
		path,
		product: file.slice(0, slash),
		name: file.slice(slash + 1),
	};
};

// A key pick needs exactly one match to identify a record.
export const resolveFieldPath = (value, path) => {
	let current = value;
	let rest = path;
	let walked = "";

	while (rest !== "") {
		const match = SEGMENT.exec(rest);
		if (!match)
			return {
				found: false,
				why: `the path "${path}" is not keys, positions and [key=value] picks (at "${rest}")`,
			};
		const [segment, key, position, pickKey, pickValue] = match;
		const selected = readFieldSegment(
			current,
			{ key, position, pickKey, pickValue },
			walked,
		);

		if (!selected.found) return selected;
		current = selected.value;
		walked += segment;
		rest = rest.slice(segment.length);
	}

	return { found: true, value: current };
};
