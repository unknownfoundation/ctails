// Match complete facts from product records against the letters left after pseudo-locale substitution.
import { resolveLetterTileInitial as initial } from "../../../../../../src/cloudsoup/build/content/letter-tile-initial.mjs";
import { resolveServiceInitial as letterOf } from "../../../../../../src/cloudsunset/build/content/icons.mjs";
import { buildSourceAddressLabel as sourceAddressLabel } from "../../../../../../src/shared/sources/build-source-address-label.mjs";
import { parseCssValue } from "../../../../../../scripts/shared/syntax/read-lexemes.mjs";
const LOCALE_MARK = /⟦[\p{L}\p{M}]+⟧/gu;
const LETTER_RUN = /[\p{L}\p{M}]+/gu;
const CSS_STRING = /"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'/g;
const SPACE = /\s+/g;
const BOUNDARY = /[\p{L}\p{M}\p{N}_]/u;
const NO_FACTS = new Map();

const normalized = (value) => value.replace(SPACE, " ").trim();

export const indexFacts = (values) => {
	const byFirstWord = new Map();
	for (const source of values) {
		const value = normalized(source);
		const first = value.match(LETTER_RUN)?.[0];
		if (!first) continue;
		if (!byFirstWord.has(first)) byFirstWord.set(first, []);
		byFirstWord.get(first).push(value);
	}
	for (const facts of byFirstWord.values())
		facts.sort((left, right) => right.length - left.length);
	return byFirstWord;
};

const unclaimedWords = (value, facts) => {
	const text = normalized(value).replace(LOCALE_MARK, (match) =>
		" ".repeat(match.length),
	);
	const words = [...text.matchAll(LETTER_RUN)];
	let usedUntil = 0;
	const unclaimed = [];
	for (const { 0: word, index } of words) {
		if (index < usedUntil) continue;
		for (const fact of facts.get(word) ?? []) {
			// Some facts start with numbers or punctuation. Start the comparison at the start of the whole fact.
			const start = index - fact.search(LETTER_RUN);
			const end = start + fact.length;
			if (
				start < usedUntil ||
				BOUNDARY.test(text[start - 1] ?? "") ||
				BOUNDARY.test(text[end] ?? "")
			)
				continue;
			if (text.startsWith(fact, start)) {
				usedUntil = end;
				break;
			}
		}
		if (index >= usedUntil) unclaimed.push(word);
	}
	return unclaimed.join(" ");
};

const valueFrom = (reference, resolve) => {
	const found = resolve(reference);
	return found?.found ? found.value : undefined;
};

const isWholeFact = ({ source, target, facts, resolve }) => {
	if (source.whole && target === "text") {
		const fact = source.field ? valueFrom(source.field, resolve) : undefined;
		const whole = normalized(source.whole);
		if (typeof fact === "string" && normalized(fact) === whole) return true;
		if (
			!source.field &&
			whole &&
			facts.get(whole.match(LETTER_RUN)?.[0])?.includes(whole)
		)
			return true;
	}
	return false;
};

const isInitialFact = ({ source, target, resolve, value, product }) => {
	if (source.initial && target === "text") {
		const name = valueFrom(source.initial, resolve);
		if (
			typeof name === "string" &&
			value === (product === "cloudsunset" ? letterOf(name) : initial(name))
		)
			return true;
	}
	return false;
};

const readFactPart = ({ value, target, source, facts, resolve, product }) => {
	if (!source) return value;
	if (isInitialFact({ source, target, resolve, value, product })) return "";
	if (source.unfoldField && target === "text") {
		const record = valueFrom(source.unfoldField, resolve);
		const letters = record?.unfold?.words
			.map((word) => word.letter)
			.filter(Boolean);
		if (value === letters?.[source.letterIndex]) return "";
	}
	if (source.address) {
		const { href, peers, whole, full } = source.address;
		const shortened = sourceAddressLabel(href, peers);
		const label = shortened && full ? href : shortened;
		if (target === "aria-label" && label) return value.replace(label, " ");
		if (target === "text" && whole === label) return "";
	}
	if (isWholeFact({ source, target, facts, resolve })) return "";
	return value;
};

export const findStateWords = ({
	observations,
	pageState: { page, state, width },
	facts,
	options: { resolve = () => undefined, product } = {},
}) => {
	const findings = new Set();
	for (const { selector, target, value, source } of observations) {
		// Computed content can carry both a displayed string and a spoken alternative after a slash.
		const isGenerated = target.endsWith(" content");
		const values = isGenerated
			? [...value.matchAll(CSS_STRING)].map(([, double, single]) =>
					parseCssValue(double ?? single),
				)
			: [readFactPart({ value, target, source, facts, resolve, product })];
		const canUseFacts =
			!isGenerated ||
			(typeof source?.generated === "string" &&
				values.length === 1 &&
				values[0] === source.generated);
		for (const text of values) {
			const stray = unclaimedWords(text, canUseFacts ? facts : NO_FACTS);
			if (stray)
				findings.add(
					`${page}${state} [state ${JSON.stringify(state)}, width ${width}] ${selector} ${target} ${JSON.stringify(stray)}`,
				);
		}
	}
	return [...findings];
};
