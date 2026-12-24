// Declared target sizes can be judged in source. Intrinsic sizes and the final cascade need layout evidence.
import { listMarkupNodes } from "../../../src/shared/build/html.mjs";

const WHITESPACE_SEPARATOR = /\s+/;
const SUPPORTED_TARGET_SELECTOR = /^(?:[\w.#-]+(?:\s*>\s*|\s+))*[\w.#-]+$/;
const TAG_NAME_PREFIX = /^[\w-]+/;
const TARGET_LENGTH = /^(\d*\.?\d+)(px|rem)$/i;
const SELECTOR_LIST_SEPARATOR = /\s*,\s*/;
const NON_WHITESPACE = /\S/;
const CSS_IMPORTANT_SUFFIX = /\s*!important\s*$/;

const DIMENSION = /^(?:min-)?(width|inline-size|height|block-size)$/;
const PHRASING_ELEMENTS = new Set([
	"span",
	"b",
	"strong",
	"em",
	"i",
	"small",
	"q",
	"cite",
	"abbr",
	"dfn",
	"code",
	"time",
]);
const ACTION_GROUPS = new Set([
	"retire",
	"retire-summary",
	"no-card",
	"card-link",
	"ways",
	"next-list",
]);
const WORDS = /[\p{L}\p{N}]/u;
const CONTROLS = new Set(["button", "summary", "select", "textarea", "input"]);
const readClasses = (node) =>
	(node?.attributes?.class ?? "").split(WHITESPACE_SEPARATOR);

const readProseWords = (node) => {
	if (node.type === "text") return WORDS.test(node.text);
	if (
		!PHRASING_ELEMENTS.has(node.name) ||
		"hidden" in node.attributes ||
		node.attributes["aria-hidden"] === "true"
	)
		return false;

	return node.children.some(readProseWords);
};

const isInProse = (link) => {
	if (
		link.name !== "a" ||
		link.attributes.role === "button" ||
		readClasses(link).some(
			(name) => name === "action-button" || name === "chip",
		)
	)
		return false;
	for (let child = link; child.parent; child = child.parent) {
		const parent = child.parent;
		if (
			readClasses(parent).some((name) => ACTION_GROUPS.has(name)) ||
			(parent.name === "li" && readClasses(parent.parent).includes("next-list"))
		)
			return false;
		if (
			parent.children.some(
				(sibling) => sibling !== child && readProseWords(sibling),
			)
		)
			return true;
		if (!PHRASING_ELEMENTS.has(parent.name)) break;
	}

	return false;
};

const readNodeNames = (node) => [
	node.name,
	...readClasses(node)
		.filter(Boolean)
		.map((name) => "." + name),
	...(node.attributes?.id ? ["#" + node.attributes.id] : []),
];

// Decorative children share the target geometry of their control.
const isTarget = (node) => {
	return (
		(node.name === "a" && "href" in node.attributes) ||
		CONTROLS.has(node.name) ||
		node.attributes?.role === "button"
	);
};

const writeTarget = (index, node) => {
	for (const name of readNodeNames(node)) {
		if (!index.has(name)) index.set(name, []);
		index.get(name).push(node);
	}
};

const resolveMatchingTargets = (selector, index) => {
	if (!SUPPORTED_TARGET_SELECTOR.test(selector)) return [];

	const steps = selector.replace(/\s*>\s*/g, " > ").split(WHITESPACE_SEPARATOR);
	const compounds = steps.map(
		(step) =>
			step
				.replace(
					TAG_NAME_PREFIX,
					/** @param {string} tag */ (tag) => tag.toLowerCase(),
				)
				.match(/[.#]?[\w-]+/g) ?? [],
	);
	const hasMatchingTarget = (node, at) => {
		if (
			!(
				node &&
				compounds[at].every((name) => readNodeNames(node).includes(name))
			)
		)
			return false;
		if (at === 0) return true;
		if (steps[at - 1] === ">") return hasMatchingTarget(node.parent, at - 2);
		for (let parent = node.parent; parent; parent = parent.parent)
			if (hasMatchingTarget(parent, at - 1)) return true;

		return false;
	};
	const candidates = index.get(compounds.at(-1).at(-1)) ?? [];

	return candidates.filter((node) => hasMatchingTarget(node, steps.length - 1));
};

const parsePixels = (value, { minimumPixels, rootFontPixels }) => {
	if (value === "var(--target)") return minimumPixels;
	if (value === "0") return 0;

	const length = TARGET_LENGTH.exec(value);

	return length
		? Number(length[1]) *
				(length[2].toLowerCase() === "rem" ? rootFontPixels : 1)
		: undefined;
};

const checkSelectorDimensions = (
	selectors,
	index,
	{
		declaration: { property, value, size, dimension },
		targetPolicy: { minimumPixels, writeCheckReport },
	},
) => {
	for (const selector of selectors) {
		const targets = resolveMatchingTargets(selector, index);
		if (size >= minimumPixels && targets.some(isInProse))
			writeCheckReport(
				selector +
					" enlarges a running-text link with " +
					property +
					": " +
					value,
			);
		if (
			dimension &&
			size < minimumPixels &&
			targets.some((node) => !isInProse(node))
		) {
			const axis = ["width", "inline-size"].includes(dimension[1])
				? "inline"
				: "block";
			writeCheckReport(
				selector +
					" " +
					axis +
					" target is below " +
					minimumPixels +
					"px (" +
					property +
					": " +
					value +
					")",
			);
		}
	}
};

const checkTargetDeclarations = (
	declarations,
	selectors,
	{ index, targetPolicy: { settings, writeCheckReport } },
) => {
	const { minimumPixels } = settings;

	for (const declaration of declarations) {
		const colon = declaration.indexOf(":");
		if (colon < 0) continue;
		const property = declaration.slice(0, colon).trim();
		const value = declaration
			.slice(colon + 1)
			.replace(CSS_IMPORTANT_SUFFIX, "")
			.trim();
		const size = parsePixels(value, settings);
		if (
			property === "--target" &&
			(!(size >= minimumPixels) || value === "var(--target)")
		)
			writeCheckReport("--target must be at least " + minimumPixels + "px");
		const dimension = DIMENSION.exec(property);
		if (size === undefined || (!dimension && property !== "line-height"))
			continue;
		// A zero minimum clears automatic sizing and leaves the track or flex allocation in control.
		if (
			size === 0 &&
			(property === "min-width" || property === "min-inline-size")
		)
			continue;
		checkSelectorDimensions(selectors, index, {
			declaration: { property, value, size, dimension },
			targetPolicy: { minimumPixels, writeCheckReport },
		});
	}
};

const checkTargetStyles = (file, index, { findings, settings }) => {
	const css = file.text.replace(
		/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gs,
		(token) => token.replace(/[^\n]/g, " "),
	);

	for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		const selectors = rule[1].trim().split(SELECTOR_LIST_SEPARATOR);
		const writeCheckReport = (message) => {
			const line =
				(file.line ?? 1) +
				css.slice(0, rule.index + rule[1].search(NON_WHITESPACE)).split("\n")
					.length -
				1;

			findings.push(file.path + ":" + line + ": " + message);
		};
		checkTargetDeclarations(rule[2].split(";"), selectors, {
			index,
			targetPolicy: {
				settings,
				writeCheckReport,
			},
		});
	}
};

export const checkTargets = (pages, assets, { findings, settings }) => {
	const allTargets = new Map();
	let count = 0;

	for (const page of pages) {
		const localTargets = new Map();
		const styles = [];
		for (const node of listMarkupNodes(page.tree)) {
			if (node.parent?.name === "style" && node.type === "text") {
				styles.push({ path: page.path, text: node.text, line: node.line });
			}
			if (!isTarget(node)) continue;
			count++;
			writeTarget(allTargets, node);
			writeTarget(localTargets, node);
			if (node.attributes.style) {
				const index = new Map([[node.name, [node]]]);
				checkTargetStyles(
					{
						path: page.path,
						line: node.line,
						text: node.name + " {" + node.attributes.style + "}",
					},
					index,
					{ findings, settings },
				);
			}
		}
		for (const style of styles)
			checkTargetStyles(style, localTargets, { findings, settings });
	}
	for (const file of assets)
		if (file.kind === "css")
			checkTargetStyles(file, allTargets, { findings, settings });

	return count;
};
