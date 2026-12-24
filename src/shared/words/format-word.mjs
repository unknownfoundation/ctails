// Locale form and slot filling are independent of where the word is read.
const ONE = "one";

const MANY = "many";

export const resolveWordForm = (word, count, which) => {
	if (typeof word === "string") return word;
	if (
		which === MANY ||
		(which === undefined && count !== undefined && Number(count) !== 1)
	)
		return word[MANY] || word[ONE];

	return word[ONE];
};

export const formatWordSlots = (
	text,
	values,
	missing = (match, _slotKey) => match,
) =>
	text.replace(/\{(\w+)\}/g, (match, slotKey) =>
		Object.hasOwn(values, slotKey)
			? String(values[slotKey])
			: missing(match, slotKey),
	);

export const formatWordWithSlots = (word, values) =>
	formatWordSlots(resolveWordForm(word, values.n), values);
