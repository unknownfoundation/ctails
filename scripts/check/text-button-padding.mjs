// Check raw padding declarations for the shared .btn face, including conditional rules.
// CSS lengths must resolve from fixed lengths or family tokens. The browser registry covers the
// cascade, runtime inline styles and selectors whose relation to a button depends on the DOM.
//
//   node scripts/check/text-button-padding.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import {
	pathExists,
	APPS,
	ROOT,
	only,
	read,
	rel,
	report,
	walk,
} from "./lib.mjs";

const BASE_BUTTON = "src/shared/views/controls/button.css";
const CONTROL_SCALE = "src/shared/tokens/scale.tokens.json";
const BASE_DEFAULT = "--button-default-padding";
const COMPACT_BUTTON = "--button-compact-padding";
const BUTTON_PADDING = "--button-padding";
const SHEET_PADDING = "--sheet-action-padding";
const MINIMUM = [8, 16, 8, 16];
const DEFAULT = [8, 24, 8, 24];
const ROOT_FONT_PIXELS = 16;
const SIDES = ["top", "right", "bottom", "left"];
const LOGICAL_SIDES = [
	"block-start",
	"inline-end",
	"block-end",
	"inline-start",
];
const LENGTH = /^(-?(?:\d*\.)?\d+)(px|rem)?$/i;
const DECLARATION = /(?:^|;)\s*(-?[\w-]+)\s*:\s*([^;]+)/g;
const PAD =
	/^padding(?:-(?:top|right|bottom|left|(?:block|inline)(?:-start|-end)?))?$/i;
const VAR = /var\(\s*(--[\w-]+)(?:\s*,\s*([^()]+))?\s*\)/g;
const COMMENTS = /\/\*[\s\S]*?\*\//g;
const CSS_BOUNDARY = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[{}]/g;
const SELECTOR_TOKEN =
	/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\\.|:[\w-]+\(|[()[\],>+~]|\s+/g;
const SELECTOR_LIST = /^,$/;
const SELECTOR_COMBINATOR = /^(?:[>+~]|\s+)$/;
const BUTTON_MARKUP = /\bclass(?:Name)?\s*=\s*["'`]([^"'`]+)["'`]/g;
const EXCEPTIONS = [
	{
		file: "src/cloudforest/features/table/views/table.css",
		selector: ".tool",
		media: '@scope (:root[data-screen-class="phone"])',
		value: "var(--s-2)",
		reason:
			"Pause, Rules, End game and Back to games display glyphs only at phone width and keep their square targets.",
	},
	{
		file: "src/cloudforest/features/table/views/suit-window.css",
		selector: ".suits button",
		media: "",
		value: "0",
		reason:
			"The four suit keys show only suit glyphs. Padding would reduce the space inside their fixed square targets.",
	},
];

function rulesOf(css) {
	const clean = css.replace(COMMENTS, (comment) =>
		comment.replace(/[^\n]/g, " "),
	);
	const open = [],
		rules = [];
	let previous = 0;
	for (const match of clean.matchAll(CSS_BOUNDARY)) {
		const boundary = match[0];
		if (boundary !== "{" && boundary !== "}") continue;
		const before = clean.slice(previous, match.index);
		if (boundary === "{") {
			const selector = before.trim().replace(/\s+/g, " ");
			open.push({
				selector,
				line: clean
					.slice(0, previous + before.indexOf(before.trimStart()))
					.split("\n").length,
			});
		} else {
			const rule = open.pop();
			if (rule && !rule.selector.startsWith("@"))
				rules.push({
					...rule,
					media: open
						.filter((parent) => /^@(media|scope)\b/.test(parent.selector))
						.map((parent) => parent.selector)
						.join(" "),
					declarations: [...before.matchAll(DECLARATION)].map(
						([, property, value]) => [
							property.startsWith("--") ? property : property.toLowerCase(),
							value.trim().replace(/\s*!important$/i, ""),
						],
					),
				});
		}
		previous = match.index + boundary.length;
	}
	return rules;
}

function resolveLength(value, tokens, active = new Set()) {
	return value
		.replace(VAR, (raw, name, fallback) => {
			const next = tokens.get(name) ?? fallback;
			return !next || active.has(name)
				? raw
				: resolveLength(next, tokens, new Set([...active, name]));
		})
		.replace(VAR, (raw, _name, fallback) => fallback ?? raw);
}

function pixelsOf(value) {
	const match = LENGTH.exec(value);
	if (!match) return NaN;
	const length = Number(match[1]);
	return match[2] === "rem"
		? length * ROOT_FONT_PIXELS
		: match[2] || length === 0
			? length
			: NaN;
}

function paddingOf(property, value, tokens) {
	const lengths = resolveLength(value, tokens)
		.trim()
		.split(/\s+/)
		.map(pixelsOf);
	const [first, second = first, third = first, fourth = second] = lengths;
	if (lengths.some((length) => !Number.isFinite(length))) return null;
	if (property === "padding" || property.startsWith("--"))
		return lengths.length <= SIDES.length
			? [first, second, third, fourth]
			: null;
	if (property === "padding-block")
		return lengths.length <= 2 ? [first, null, second, null] : null;
	if (property === "padding-inline")
		return lengths.length <= 2 ? [null, second, null, first] : null;
	const edge = property.slice("padding-".length);
	return lengths.length === 1
		? SIDES.map((side, index) =>
				edge === side || edge === LOGICAL_SIDES[index] ? first : null,
			)
		: null;
}

function buttonClasses(files) {
	const classes = new Set(["btn"]);
	for (const file of files)
		for (const [, markup] of read(file).matchAll(BUTTON_MARKUP)) {
			const names = markup.trim().split(/\s+/);
			if (names.includes("btn"))
				for (const name of names) if (/^[\w-]+$/.test(name)) classes.add(name);
		}
	return classes;
}

function splitSelector(selector, separator) {
	const parts = [];
	let depth = 0,
		start = 0;
	for (const { 0: token, index } of selector.matchAll(SELECTOR_TOKEN)) {
		depth += selectorDepthChange(token);
		if (depth === 0 && separator.test(token)) {
			if (index > start) parts.push(selector.slice(start, index));
			start = index + token.length;
		}
	}
	if (start < selector.length) parts.push(selector.slice(start));
	return parts;
}

function selectorDepthChange(token) {
	if ((token.endsWith("(") && !token.startsWith("\\")) || token === "[")
		return 1;
	return token === ")" || token === "]" ? -1 : 0;
}

function faceAlternatives(target) {
	const opening = /^:(?:is|where)\(/i.exec(target);
	if (!opening) return [];
	let depth = 0;
	for (const { 0: token, index } of target.matchAll(SELECTOR_TOKEN)) {
		depth += selectorDepthChange(token);
		if (depth !== 0 || token !== ")") continue;
		const suffix = target.slice(index + 1);
		return splitSelector(
			target.slice(opening[0].length, index),
			SELECTOR_LIST,
		).map((choice) => choice.trim() + suffix);
	}
	return [];
}

function selectsFace(selector, classes) {
	return splitSelector(selector, SELECTOR_LIST).some((branch) => {
		if (/::[\w-]+\s*$/.test(branch)) return false;
		const parts = splitSelector(branch.trim(), SELECTOR_COMBINATOR);
		const target = parts.pop() ?? "";
		const alternatives = faceAlternatives(target);
		if (alternatives.length)
			return alternatives.some((choice) =>
				selectsFace([...parts, choice].join(" "), classes),
			);
		if (!/^(?:span|\*)(?:$|[.#[:])/i.test(target)) return false;
		if (!parts.length) return target === "*" || target.toLowerCase() === "span";
		return (
			[...parts.join(" ").matchAll(/\.([\w-]+)/g)].some(([, name]) =>
				classes.has(name),
			) ||
			parts.some((part) => /^(?:button|a)(?:$|[:[])/.test(part)) ||
			parts.at(-1) === "*"
		);
	});
}

function check() {
	const findings = [];
	const roots = [
		join(ROOT, "src/shared"),
		...APPS.map((app) => join(ROOT, "src", app)),
	];
	const files = roots.flatMap((root) =>
		walk(root, (name) => name.endsWith(".css")),
	);
	const classes = buttonClasses(
		roots.flatMap((root) =>
			walk(root, (name) => /\.(?:m?js|html)$/.test(name)),
		),
	);
	const tokens = new Map(
		pathExists(join(ROOT, CONTROL_SCALE))
			? JSON.parse(read(join(ROOT, CONTROL_SCALE)))
					.items.flatMap((block) => block.tokens)
					.filter((token) => token.name)
					.map((token) => [token.name, token.$value])
			: [],
	);
	const rules = files.flatMap((file) =>
		rulesOf(read(file)).map((rule) => ({ ...rule, file: rel(file) })),
	);
	const declared = rules
		.filter((rule) => rule.file === BASE_BUTTON && rule.selector === ":root")
		.flatMap((rule) => rule.declarations);
	const defaults = declared.filter(([property]) => property === BASE_DEFAULT);
	const compacts = declared.filter(([property]) => property === COMPACT_BUTTON);
	for (const [property, value] of [...defaults, ...compacts])
		tokens.set(property, value);
	if (
		defaults.length !== 1 ||
		paddingOf(BASE_DEFAULT, defaults[0][1], tokens)?.join() !== DEFAULT.join()
	) {
		findings.push(
			BASE_BUTTON +
				": the family default must be declared once at 8px vertically and 24px horizontally",
		);
	}
	if (
		compacts.length !== 1 ||
		paddingOf(COMPACT_BUTTON, compacts[0][1], tokens)?.join() !== MINIMUM.join()
	) {
		findings.push(
			BASE_BUTTON +
				": the family compact padding must be declared once at 8px vertically and 16px horizontally",
		);
	}
	const faceRules = rules.filter(
		(rule) => rule.file === BASE_BUTTON && rule.selector === ".btn > span",
	);
	if (
		!faceRules.some((rule) =>
			rule.declarations.some(
				([property, value]) =>
					property === "padding" &&
					value === "var(--button-padding, var(--button-default-padding))",
			),
		)
	) {
		findings.push(
			BASE_BUTTON +
				": the text button face must read the family default as its padding fallback",
		);
	}
	const liveExceptions = new Set();
	let declarations = 0;
	for (const rule of rules)
		for (const [property, value] of rule.declarations) {
			const origin = rule.file + ":" + rule.line;
			if ([BASE_DEFAULT, COMPACT_BUTTON].includes(property)) {
				if (rule.file !== BASE_BUTTON || rule.selector !== ":root")
					findings.push(
						origin +
							": only the family button owns the family default and compact padding",
					);
				continue;
			}
			if (
				![BUTTON_PADDING, SHEET_PADDING].includes(property) &&
				!(PAD.test(property) && selectsFace(rule.selector, classes))
			)
				continue;
			declarations++;
			const exception =
				property === BUTTON_PADDING &&
				EXCEPTIONS.find(
					(row) =>
						row.file === rule.file &&
						row.selector === rule.selector &&
						row.media === rule.media &&
						row.value === value,
				);
			if (exception) {
				liveExceptions.add(exception);
				continue;
			}
			const padding = paddingOf(property, value, tokens);
			if (
				!padding ||
				padding.some(
					(length, index) => length !== null && length < MINIMUM[index],
				)
			) {
				findings.push(
					origin +
						": " +
						rule.selector +
						" sets " +
						property +
						": " +
						value +
						" below or without a provable 8px block and 16px inline minimum",
				);
			} else if (
				rule.file.startsWith("src/") &&
				value !== "var(--button-compact-padding)" &&
				padding.some(
					(length, index) => length !== null && length < DEFAULT[index],
				)
			) {
				findings.push(
					origin +
						": " +
						rule.selector +
						" must use the family compact padding to go below the family default",
				);
			}
		}
	for (const exception of EXCEPTIONS) {
		if (
			pathExists(join(ROOT, exception.file)) &&
			(!only || only === "cloudforest") &&
			!liveExceptions.has(exception)
		) {
			findings.push(
				exception.file +
					": stale icon-only exception for " +
					exception.selector +
					" (" +
					exception.reason +
					")",
			);
		}
	}
	report("text-button-padding", findings, [
		[files.length, "stylesheets", "the source stylesheets are missing"],
		[
			declarations,
			"padding declarations",
			"no text button padding was checked",
		],
		[liveExceptions.size, "icon-only exceptions"],
	]);
}

check();
