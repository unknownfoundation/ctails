// Check executable JavaScript tokens for reads of URL query values.
import { decodedLiteral, lexemes } from "../interface-words/lexemes.mjs";

const QUERY_READER =
	/\b(?:location (?:\.|\?\.) search\b|location (?:\?\. )?\["search"\]|searchParams (?:\.|\?\.) (?:get|has|getAll) \(|searchParams (?:\?\. )?\["(?:get|has|getAll)"\] \()/;
const PUBLIC_DAY_READERS = [
	"new URLSearchParams (location . search) . get (PARAM . at)",
	'new URL (location . href) . searchParams . get ("at")',
];
const PRESERVED_ADDRESS =
	'history . replaceState (null , "" , location . pathname + location . search)';

function spelling(token) {
	if (token.kind === "text")
		return token.slots.length
			? ""
			: JSON.stringify(decodedLiteral(token.value));
	if (token.kind === "group") {
		const close = { "(": ")", "[": "]", "{": "}" };
		return (
			token.value + token.children.map(spelling).join(" ") + close[token.value]
		);
	}
	return token.kind === "code" ? token.value : "";
}

function readsReviewQuery(tokens, { publicDate }) {
	let code = tokens.map(spelling).join(" ");
	if (publicDate)
		for (const reader of [...PUBLIC_DAY_READERS, PRESERVED_ADDRESS])
			code = code.replaceAll(reader, "");
	// Quoted examples and regex bodies cannot read the query. Interpolations can.
	const executable = code.replace(/"(?:\\.|[^"\\])*"/g, (quoted, offset) =>
		code[offset - 1] === "[" && code[offset + quoted.length] === "]"
			? quoted
			: '""',
	);
	return (
		QUERY_READER.test(executable) ||
		tokens.some(
			(token) =>
				token.slots?.some(({ tokens: slot }) =>
					readsReviewQuery(slot, { publicDate }),
				) || token.children?.some(hasInterpolation),
		)
	);
}

function hasInterpolation(token) {
	return (
		token.slots?.some(({ tokens }) =>
			readsReviewQuery(tokens, { publicDate: false }),
		) || token.children?.some(hasInterpolation)
	);
}

export function hasReviewQueryReader(source, options) {
	return readsReviewQuery(lexemes(source), options);
}
