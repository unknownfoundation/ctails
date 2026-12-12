// A non-replaced inline box paints a separate decoration around each wrapped fragment.
const PERCENT = 100;
const DEFAULT_ROOT_FONT_PIXELS = 16;
const FOCUS_VISIBLE = ":focus-visible";
const OUTLINE_STYLES =
	/\b(?:auto|dotted|dashed|solid|double|groove|ridge|inset|outset)\b/;
const LEAST_WRAPPED_LINE_HEIGHT = 1.25;
const INLINE_TAG =
	/^(?:a|abbr|b|cite|code|em|i|kbd|label|mark|small|span|strong|sub|sup|time)(?=[.#[:]|$)/i;
const STATE = /:(?:active|focus(?:-visible|-within)?|hover)\b/g;
const VARIABLE = /var\(\s*(--[\w-]+)(?:,\s*([^()]+))?\s*\)/g;
const DECLARATION = /(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)\s*/g;
const CSS_BLOCK = /([^{}]+)\{([^{}]*)\}/g;
const ZERO_OR_NONE =
	/^(?:0(?:[a-z%]+)?|none|transparent|currentcolor\s+none)(?:\s|$)/i;

function declarationsOf(text) {
	return [...text.matchAll(DECLARATION)].map(([, name, value]) => [
		name,
		value.trim().replace(/\s*!important$/, ""),
	]);
}

function selectorsOf(prelude) {
	return prelude
		.split(/,(?![^()]*\))/)
		.map((selector) => selector.trim())
		.filter((selector) => selector && !selector.startsWith("@"));
}

function readStyles(css) {
	const tokens = new Map();
	const rules = [];
	for (const [, prelude, body] of css
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.matchAll(CSS_BLOCK)) {
		const declarations = declarationsOf(body);
		for (const selector of selectorsOf(prelude)) {
			if (
				selector === ":root" ||
				/^\[data-product(?:=[^\]]+)?\]$/.test(selector)
			) {
				for (const [name, value] of declarations)
					if (name.startsWith("--")) tokens.set(name, value);
			}
			rules.push({ selector, declarations });
		}
	}
	return { rules, tokens };
}

function resolveValue(value, tokens, seen = new Set()) {
	return value?.replace(VARIABLE, (match, key, fallback) => {
		const nested = tokens.get(key) ?? fallback;
		return nested === undefined || seen.has(key)
			? match
			: resolveValue(nested, tokens, new Set([...seen, key]));
	});
}

function lengthOf(value) {
	const number = /^(-?[\d.]+)(%|px|em|rem)?$/.exec(value ?? "");
	return number && { size: Number(number[1]), unit: number[2] };
}

function readFont(declarations, tokens) {
	const font = resolveValue(declarations.get("font"), tokens);
	const shorthand = /([^\s/]+)\s*\/\s*([^\s/]+)/.exec(font ?? "");
	return {
		size: lengthOf(
			resolveValue(declarations.get("font-size"), tokens) ?? shorthand?.[1],
		),
		lineHeight:
			resolveValue(declarations.get("line-height"), tokens) ?? shorthand?.[2],
	};
}

function ratioOf(declarations, tokens) {
	const { size, lineHeight } = readFont(declarations, tokens);
	const height = lengthOf(lineHeight);
	if (!height) return null;
	if (height.unit === "%") return height.size / PERCENT;
	if (!height.unit || height.unit === "em") return height.size;
	if (height.unit === size?.unit) return height.size / size.size;
	return null;
}

function subjectOf(selector) {
	return selector
		.split(/\s+(?![^()]*\))/)
		.at(-1)
		.replace(STATE, "");
}

function simpleClass(selector) {
	return /^(?:[a-z][\w-]*)?(\.[\w-]+)$/i.exec(subjectOf(selector))?.[1];
}

function hasInlinePaint(selector, declarations, inlineClasses) {
	if (
		/\b(?:nowrap|pre)\b/.test(declarations.get("white-space")) ||
		declarations.get("text-wrap") === "nowrap" ||
		declarations.get("display") === "none"
	)
		return false;
	const decoration =
		declarations.get("text-decoration-line") ??
		declarations.get("text-decoration");
	if (/\bunderline\b/.test(decoration)) return true;
	const display = declarations.get("display");
	const subject = subjectOf(selector);
	const className = /^\.([\w-]+)/.exec(subject)?.[1];
	if (
		display
			? !/^inline(?:\s+flow)?$/.test(display)
			: !INLINE_TAG.test(subject) && !inlineClasses.has(className)
	)
		return false;
	const outline =
		declarations.get("outline-style") ?? declarations.get("outline");
	return (
		[...declarations].some(
			([name, value]) =>
				(/^background(?:-color|-image)?$/.test(name) ||
					name === "box-shadow" ||
					name === "border") &&
				!ZERO_OR_NONE.test(value),
		) ||
		Boolean(outline && !ZERO_OR_NONE.test(outline)) ||
		(subject[0] === "a" && !decoration)
	);
}

function pixelsOf(length, { rootSize, fontSize }) {
	if (!length || !Number.isFinite(length.size)) return null;
	if (length.size === 0 || length.unit === "px") return length.size;
	if (length.unit === "rem") return length.size * rootSize;
	if (length.unit === "em") return length.size * fontSize;
	return null;
}

function minimumWithOutline(declarations, tokens, metrics) {
	const style = resolveValue(
		declarations.get("outline-style") ?? declarations.get("outline"),
		tokens,
	);
	if (!OUTLINE_STYLES.test(style ?? "")) return LEAST_WRAPPED_LINE_HEIGHT;
	const shorthandWidth = style.split(/\s+/).find((value) => lengthOf(value));
	const width = pixelsOf(
		lengthOf(
			resolveValue(declarations.get("outline-width"), tokens) ?? shorthandWidth,
		),
		metrics,
	);
	const offset = pixelsOf(
		lengthOf(resolveValue(declarations.get("outline-offset"), tokens) ?? "0"),
		metrics,
	);
	if (width === null || offset === null) return LEAST_WRAPPED_LINE_HEIGHT;
	return (
		LEAST_WRAPPED_LINE_HEIGHT +
		(Math.max(0, width + offset) * 2) / metrics.fontSize
	);
}

function findOutlineFaults(base, rules, tokens, inlineClasses) {
	const root = base.get("html") ?? new Map();
	const body = base.get("body") ?? new Map();
	const rootFont = readFont(root, tokens).size;
	const rootSize =
		pixelsOf(rootFont, {
			rootSize: DEFAULT_ROOT_FONT_PIXELS,
			fontSize: DEFAULT_ROOT_FONT_PIXELS,
		}) ?? DEFAULT_ROOT_FONT_PIXELS;
	const bodyFont = readFont(body, tokens);
	const initialLeading =
		bodyFont.lineHeight ?? readFont(root, tokens).lineHeight;
	const initialSize = bodyFont.size ?? rootFont;
	const focusRules = new Map();
	for (const { selector, declarations } of rules) {
		if (selector.endsWith(FOCUS_VISIBLE)) {
			focusRules.set(
				selector,
				new Map([...(focusRules.get(selector) ?? []), ...declarations]),
			);
		}
	}
	const findings = [];
	for (const [selector, declarations] of base) {
		// A selector changing the face needs a budget for its font box even if the outline is set on all links.
		if (
			!INLINE_TAG.test(subjectOf(selector)) ||
			!declarations.has("font-family")
		)
			continue;
		const focus = new Map([
			...declarations,
			...(focusRules.get(FOCUS_VISIBLE) ?? []),
			...(focusRules.get(subjectOf(selector) + FOCUS_VISIBLE) ?? []),
			...(focusRules.get(selector + FOCUS_VISIBLE) ?? []),
		]);
		if (!hasInlinePaint(selector, focus, inlineClasses)) continue;
		const values = new Map([...tokens, ...focus]);
		const font = readFont(focus, values);
		const size = font.size ?? initialSize;
		const fontSize = pixelsOf(size, { rootSize, fontSize: rootSize });
		const lineHeight = font.lineHeight ?? initialLeading;
		if (!(fontSize > 0) || !lineHeight) continue;
		const ratio = ratioOf(
			new Map([
				["line-height", lineHeight],
				["font-size", fontSize + "px"],
			]),
			values,
		);
		const minimum = minimumWithOutline(focus, values, { rootSize, fontSize });
		if (
			ratio !== null &&
			ratio < minimum &&
			minimum > LEAST_WRAPPED_LINE_HEIGHT
		) {
			findings.push(
				selector +
					FOCUS_VISIBLE +
					": line-height " +
					ratio +
					" is below " +
					minimum +
					" for wrapped inline paint with its outline",
			);
		}
	}
	return findings;
}

export function findWrappedPaintFaults(css, inlineClasses = new Set()) {
	const { rules, tokens } = readStyles(css);
	const base = new Map();
	for (const { selector, declarations } of rules) {
		if (selector !== selector.replace(STATE, "")) continue;
		base.set(
			selector,
			new Map([...(base.get(selector) ?? []), ...declarations]),
		);
	}
	const findings = new Set(
		findOutlineFaults(base, rules, tokens, inlineClasses),
	);
	for (const { selector, declarations } of rules) {
		const inherited = base.get(selector.replace(STATE, ""));
		const subject = base.get(simpleClass(selector));
		const effective = new Map([
			...(subject ?? []),
			...(inherited ?? []),
			...declarations,
		]);
		const ratio = ratioOf(effective, new Map([...tokens, ...effective]));
		if (
			ratio !== null &&
			ratio < LEAST_WRAPPED_LINE_HEIGHT &&
			hasInlinePaint(selector, effective, inlineClasses)
		) {
			findings.add(
				selector +
					": line-height " +
					ratio +
					" is below " +
					LEAST_WRAPPED_LINE_HEIGHT +
					" for wrapped inline paint",
			);
		}
	}
	return [...findings];
}
