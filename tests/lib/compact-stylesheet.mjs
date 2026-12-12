// Assertions of stylesheet selectors and declarations must not depend on wrapping or indentation.
const CSS_SPACING = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\s+/g;
const PAREN_SPACE = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\(\s+|\s+\)/g;

export function compactStylesheet(source) {
	return source
		.replace(CSS_SPACING, (token) => (/^["']/.test(token) ? token : " "))
		.replace(PAREN_SPACE, (token) =>
			/^["']/.test(token) ? token : token.trim(),
		);
}
