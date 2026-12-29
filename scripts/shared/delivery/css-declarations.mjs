const CSS_BLOCK_DELIMITER = /[{}]/;

const readDeclaration = (text, selector) => {
	const colon = text.indexOf(":");

	if (colon < 0) return [];

	const property = text.slice(0, colon).trim(),
		value = text.slice(colon + 1).trim();

	if (!property || CSS_BLOCK_DELIMITER.test(property) || property.includes(" "))
		return [];

	return [{ property, value, selector: selector || "" }];
};

export const readCssWithoutComments = (css) =>
	css.replace(
		/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\/\*[\s\S]*?\*\//g,
		(token) => (token.startsWith("/*") ? "" : token),
	);

export function* listTopLevelDelimiters(text, punctuation) {
	let depth = 0;
	let quote;

	for (let index = 0; index < text.length; index++) {
		const character = text[index];
		if (character === "\\") index++;
		else if (quote) {
			if (character === quote) quote = undefined;
		} else if (character === '"' || character === "'") quote = character;
		else if (character === "(") depth++;
		else if (character === ")" && depth) depth--;
		else if (depth === 0 && punctuation.includes(character)) yield index;
	}
}

export const readDeclarations = (css, resolveHeader = (text) => text) => {
	const declarations = [],
		stack = [];
	let start = 0;

	for (const index of listTopLevelDelimiters(css, "{};")) {
		const character = css[index];
		const text = css.slice(start, index);
		start = index + 1;
		if (character === "{") {
			stack.push(resolveHeader(text.trim(), stack.at(-1)));
			continue;
		}
		if (stack.length) declarations.push(...readDeclaration(text, stack.at(-1)));
		if (character === "}") stack.pop();
	}

	return declarations;
};
