// The stylesheet facts have no dependency on the scale or report.
import { MS_PER_SECOND } from "./unit-conversions.mjs";

const DEPTH = 8; // how deep a var() is followed

export const removeCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const splitCssWords = (value) => splitCssValue(value, " ").filter(Boolean);
// every "property: value" inside a block, with the selector it belongs to (nested @media blocks flattened)
function readDeclarations(css) {
	const declarations = [],
		stack = [];
	let buffer = "";
	for (const character of css) {
		if (character === "{") {
			stack.push(buffer.trim());
			buffer = "";
		} else if (character === "}") {
			if (buffer.trim())
				declarations.push(...readDeclaration(buffer, stack.at(-1)));
			buffer = "";
			stack.pop();
		} else if (character === ";") {
			declarations.push(...readDeclaration(buffer, stack.at(-1)));
			buffer = "";
		} else buffer += character;
	}
	return declarations;
}
function readDeclaration(text, selector) {
	const colon = text.indexOf(":");
	if (colon < 0) return [];
	const property = text.slice(0, colon).trim(),
		value = text.slice(colon + 1).trim();
	if (!property || /[{}]/.test(property) || property.includes(" ")) return [];
	return [{ property, value, selector: selector || "" }];
}
function splitCssValue(value, separator) {
	const parts = [];
	let depth = 0,
		current = "";
	for (const character of value) {
		if (character === "(") depth++;
		if (character === ")") depth--;
		if (character === separator && depth === 0) {
			parts.push(current.trim());
			current = "";
		} else current += character;
	}
	if (current.trim()) parts.push(current.trim());
	return parts;
}
function resolveCssValue(value, tokens, depth = 0) {
	if (depth > DEPTH) return value;
	return value.replace(
		/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g,
		(m, name, fallback) => {
			if (tokens.has(name))
				return resolveCssValue(tokens.get(name), tokens, depth + 1);
			return fallback ? resolveCssValue(fallback.trim(), tokens, depth + 1) : m;
		},
	);
}
export function measureStyleUses(css) {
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
	const add = (category, key, written) => {
		const uses = tally[category];
		if (!uses.has(key)) uses.set(key, { count: 0, spellings: new Set() });
		const entry = uses.get(key);
		entry.count++;
		entry.spellings.add(written);
	};
	for (const declaration of declarations) {
		if (declaration.property.startsWith("--")) continue;
		const property = declaration.property,
			raw = declaration.value.replace(/!important/, "").trim();
		if (property === "font-size" || property === "font") {
			let written = raw;
			if (property === "font") {
				const m =
					/(?:^|\s)((?:var\([^)]*\)|[\d.]+(?:px|rem|em)|clamp\([^)]*\)))(?:\/[^\s]+)?\s+["'\w]/.exec(
						raw,
					);
				if (!m) continue;
				written = m[1];
			}
			if (/^(inherit|1em|100%)$/.test(written.trim())) continue;
			add("type", resolveCssValue(written, tokens), written);
		} else if (
			/^(padding|margin|gap|row-gap|column-gap)(-(block|inline|top|right|bottom|left)(-(start|end))?)?$/.test(
				property,
			)
		) {
			for (const written of splitCssWords(raw)) {
				const resolved = resolveCssValue(written, tokens);
				if (!/^(0|auto|0px|0rem)$/.test(resolved.trim()))
					add("space", resolved, written);
			}
		} else if (
			/^border(-(top|bottom|start|end)-(left|right|start|end))?-radius$/.test(
				property,
			)
		) {
			for (const written of splitCssWords(raw.replace("/", " "))) {
				const resolved = resolveCssValue(written, tokens);
				if (!/^(0|0px)$/.test(resolved.trim()))
					add("radius", resolved, written);
			}
		} else if (
			/^(transition|animation)(-(duration|delay|timing-function))?$/.test(
				property,
			)
		) {
			for (const part of splitCssValue(raw, ",")) {
				let times = 0;
				for (const written of splitCssWords(part)) {
					const resolved = resolveCssValue(written, tokens).trim();
					if (/^-?[\d.]+m?s$/.test(resolved)) {
						times++;
						const ms = resolved.endsWith("ms")
							? parseFloat(resolved)
							: parseFloat(resolved) * MS_PER_SECOND;
						const kind =
							property.endsWith("delay") || times === 2 ? "delay" : "duration";
						if (ms) add("duration", `${ms}ms|${kind}|${written}`, written);
					} else if (
						/^(cubic-bezier\(|ease|ease-in|ease-out|ease-in-out|linear|steps\()/.test(
							resolved,
						)
					)
						add("curve", resolved, written);
					else if (/^calc\(/.test(resolved) && /m?s\b/.test(resolved))
						add("duration", `${resolved}|computed`, written);
				}
			}
		}
	}
	return { declarations, tokens, tally };
}
