// The stylesheet facts have no dependency on the scale or report.
import { MS_PER_SECOND } from "./convert-style-units.mjs";
import {
	readDeclarations,
	listTopLevelDelimiters,
} from "../../shared/delivery/css-declarations.mjs";

const CSS_IMPORTANT_MARKER = /!important/;
const FONT_SIZE_IN_SHORTHAND =
	/(?:^|\s)((?:var\([^)]*\)|[\d.]+(?:px|rem|em)|clamp\([^)]*\)))(?:\/[^\s]+)?\s+["'\w]/;
const UNCHANGED_TYPE_SIZE = /^(inherit|1em|100%)$/;
const SPACING_PROPERTY =
	/^(padding|margin|gap|row-gap|column-gap)(-(block|inline|top|right|bottom|left)(-(start|end))?)?$/;
const AUTO_OR_ZERO_SPACING = /^(0|auto|0px|0rem)$/;
const BORDER_RADIUS_PROPERTY =
	/^border(-(top|bottom|start|end)-(left|right|start|end))?-radius$/;
const ZERO_RADIUS = /^(0|0px)$/;
const MOTION_PROPERTY =
	/^(transition|animation)(-(duration|delay|timing-function))?$/;
const MOTION_DURATION_VALUE = /^-?[\d.]+m?s$/;
const EASING_VALUE_PREFIX =
	/^(cubic-bezier\(|ease|ease-in|ease-out|ease-in-out|linear|steps\()/;
const CALC_FUNCTION_PREFIX = /^calc\(/;
const DURATION_UNIT_SUFFIX = /m?s\b/;

const DEPTH = 8;

const parseCssValue = (value, separator) => {
	const parts = [];
	let start = 0;

	for (const index of listTopLevelDelimiters(value, separator)) {
		parts.push(value.slice(start, index).trim());
		start = index + 1;
	}

	const tail = value.slice(start).trim();

	if (tail) parts.push(tail);

	return parts;
};

const resolveCssValue = (value, tokens, depth = 0) => {
	if (depth > DEPTH) return value;

	return value.replace(
		/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g,
		(match, name, fallback) => {
			if (tokens.has(name))
				return resolveCssValue(tokens.get(name), tokens, depth + 1);

			return fallback
				? resolveCssValue(fallback.trim(), tokens, depth + 1)
				: match;
		},
	);
};

const writeFontFact = (property, raw, { tokens, writeStyleFact }) => {
	let written = raw;

	if (property === "font") {
		const match = FONT_SIZE_IN_SHORTHAND.exec(raw);
		if (!match) return;
		written = match[1];
	}
	if (UNCHANGED_TYPE_SIZE.test(written.trim())) return;
	writeStyleFact("type", resolveCssValue(written, tokens), written);
};

const writeSpacingFacts = (
	category,
	words,
	{ ignored, spacingEvidence: { tokens, writeStyleFact } },
) => {
	for (const written of words) {
		const resolved = resolveCssValue(written, tokens);
		if (!ignored.test(resolved.trim()))
			writeStyleFact(category, resolved, written);
	}
};

const writeMotionDuration = (
	resolved,
	written,
	{ property, times, writeStyleFact },
) => {
	const ms = resolved.endsWith("ms")
		? parseFloat(resolved)
		: parseFloat(resolved) * MS_PER_SECOND;
	const kind = property.endsWith("delay") || times === 2 ? "delay" : "duration";

	if (ms) writeStyleFact("duration", `${ms}ms|${kind}|${written}`, written);
};

const writeDurationFacts = (property, raw, { tokens, writeStyleFact }) => {
	for (const part of parseCssValue(raw, ",")) {
		let times = 0;
		for (const written of parseCssWords(part)) {
			const resolved = resolveCssValue(written, tokens).trim();
			if (MOTION_DURATION_VALUE.test(resolved)) {
				times++;
				writeMotionDuration(resolved, written, {
					property,
					times,
					writeStyleFact,
				});
			} else if (EASING_VALUE_PREFIX.test(resolved))
				writeStyleFact("curve", resolved, written);
			else if (
				CALC_FUNCTION_PREFIX.test(resolved) &&
				DURATION_UNIT_SUFFIX.test(resolved)
			)
				writeStyleFact("duration", `${resolved}|computed`, written);
		}
	}
};

export const measureStyleUses = (css) => {
	const declarations = readDeclarations(css);
	const tokens = new Map();

	for (const declaration of declarations)
		if (
			declaration.property.startsWith("--") &&
			!tokens.has(declaration.property)
		)
			tokens.set(declaration.property, declaration.value);

	const tally = {
		type: new Map(),
		space: new Map(),
		radius: new Map(),
		duration: new Map(),
		curve: new Map(),
	};
	const writeStyleFact = (category, key, written) => {
		const uses = tally[category];

		if (!uses.has(key)) uses.set(key, { count: 0, spellings: new Set() });

		const entry = uses.get(key);

		entry.count++;
		entry.spellings.add(written);
	};

	for (const declaration of declarations) {
		if (declaration.property.startsWith("--")) continue;
		const property = declaration.property,
			raw = declaration.value.replace(CSS_IMPORTANT_MARKER, "").trim();
		const evidence = { tokens, writeStyleFact };
		if (property === "font-size" || property === "font")
			writeFontFact(property, raw, evidence);
		else if (SPACING_PROPERTY.test(property))
			writeSpacingFacts("space", parseCssWords(raw), {
				ignored: AUTO_OR_ZERO_SPACING,
				spacingEvidence: evidence,
			});
		else if (BORDER_RADIUS_PROPERTY.test(property))
			writeSpacingFacts("radius", parseCssWords(raw.replace("/", " ")), {
				ignored: ZERO_RADIUS,
				spacingEvidence: evidence,
			});
		else if (MOTION_PROPERTY.test(property))
			writeDurationFacts(property, raw, evidence);
	}

	return { declarations, tokens, tally };
};

const parseCssWords = (value) => parseCssValue(value, " ").filter(Boolean);
