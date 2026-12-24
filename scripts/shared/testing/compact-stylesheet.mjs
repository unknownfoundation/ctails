// Assertions of stylesheet selectors and declarations must not depend on wrapping or indentation.
const CSS_SPACING = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\s+/g;

const PAREN_SPACE = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\(\s+|\s+\)/g;

const QUOTED_VALUE = /^["']/;

export const compactStylesheet = (source) => {
	return source
		.replace(CSS_SPACING, (token) => (QUOTED_VALUE.test(token) ? token : " "))
		.replace(PAREN_SPACE, (token) =>
			QUOTED_VALUE.test(token) ? token : token.trim(),
		);
};
