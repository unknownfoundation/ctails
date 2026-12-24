// Short marks preserve realistic control widths, and slot fills cannot inherit a locale word’s provenance.
const PLACEHOLDER_TOKEN = /^\{\w+\}$/;

const UNICODE_LETTER = /\p{L}/u;

const TOKEN = /\{\w+\}|[\p{L}\p{N}\p{M}]+|[^\s]/gu;

const SLOT = /\{\w+\}/g;

export const formatPseudoWords = (value, form = "", reorder = true) => {
	const slots = value.match(SLOT) ?? [];

	if (reorder && slots.length > 1) slots.push(slots.shift());

	let next = 0;
	let hasPseudoMark = false;
	const text = value.replace(TOKEN, (token) => {
		if (PLACEHOLDER_TOKEN.test(token)) return slots[next++];
		hasPseudoMark = true;

		const initial = token.match(UNICODE_LETTER)?.[0] ?? "x";

		return `⟦${initial}${form}⟧`;
	});

	// A slot needs its own delimiter where adjacent words share one.
	return form && !hasPseudoMark
		? `${text}⟦${form}⟧`
		: text.replaceAll("⟧⟦", "");
};

export const resolvePseudoLocale = (
	value,
	file,
	{ reorder = true, familyAbout } = {},
) => {
	const readBranch = (node, path, form = "") => {
		if (typeof node === "string") {
			if (file === familyAbout && path.join(".") === "foot.makerAddress")
				return node;

			return formatPseudoWords(node, form, reorder);
		}
		if (Array.isArray(node))
			return node.map((item, index) => readBranch(item, [...path, index]));
		if (node === null || typeof node !== "object") return node;

		const plural =
			typeof node.one === "string" && typeof node.many === "string";

		return Object.fromEntries(
			Object.entries(node).map(([key, child]) => {
				// Translate display text while preserving the ordered keys that address it.
				if (
					key.startsWith("_") ||
					(!path.length && key === "order" && file === familyAbout)
				)
					return [key, child];

				let suffix;
				if (plural && key === "one") {
					suffix = "One";
				} else {
					if (plural && key === "many") {
						suffix = "Many";
					} else {
						suffix = "";
					}
				}

				return [key, readBranch(child, [...path, key], suffix)];
			}),
		);
	};

	return readBranch(value, []);
};
