// Match declared sizes to built controls by tag, class, id, descendant and child selectors,
// including rules inside media queries. Check the styles written in HTML and the site's CSS
// bundle. Missing dimensions, intrinsic sizes, complex selectors, lengths other than px/rem
// and the family token, padding, generated content and the final cascade need layout measurement.
import { walk } from "../html.mjs";

const TARGET_PX = 44;
const ROOT_PX = 16;
const DIMENSION = /^(?:min-)?(width|inline-size|height|block-size)$/;
const PHRASING = new Set([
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
// These templates lay actions out in separate grid or flex cells beside their metadata.
const ACTION_GROUPS = new Set([
	"retire",
	"retire-summary",
	"nocard",
	"card-link",
	"ways",
	"next-list",
]);
const WORDS = /[\p{L}\p{N}]/u;
const CONTROLS = new Set(["button", "summary", "select", "textarea", "input"]);
const classes = (node) => (node?.attributes?.class ?? "").split(/\s+/);

function proseWords(node) {
	if (node.type === "text") return WORDS.test(node.text);
	if (
		!PHRASING.has(node.name) ||
		"hidden" in node.attributes ||
		node.attributes["aria-hidden"] === "true"
	)
		return false;
	return node.children.some(proseWords);
}

function inProse(link) {
	if (
		link.name !== "a" ||
		link.attributes.role === "button" ||
		classes(link).some((name) => name === "btn" || name === "chip")
	)
		return false;
	for (let child = link; child.parent; child = child.parent) {
		const parent = child.parent;
		if (
			classes(parent).some((name) => ACTION_GROUPS.has(name)) ||
			(parent.name === "li" && classes(parent.parent).includes("next-list"))
		)
			return false;
		if (
			parent.children.some(
				(sibling) => sibling !== child && proseWords(sibling),
			)
		)
			return true;
		if (!PHRASING.has(parent.name)) break;
	}
	return false;
}

const namesOf = (node) => [
	node.name,
	...classes(node)
		.filter(Boolean)
		.map((name) => "." + name),
	...(node.attributes?.id ? ["#" + node.attributes.id] : []),
];

// Index only interactive elements. A small icon or a decorative span has no target of its own.
function isTarget(node) {
	return (
		(node.name === "a" && "href" in node.attributes) ||
		CONTROLS.has(node.name) ||
		node.attributes?.role === "button"
	);
}

function addTarget(index, node) {
	for (const name of namesOf(node)) {
		if (!index.has(name)) index.set(name, []);
		index.get(name).push(node);
	}
}

function matchingTargets(selector, index) {
	if (!/^(?:[\w.#-]+(?:\s*>\s*|\s+))*[\w.#-]+$/.test(selector)) return [];
	const steps = selector.replace(/\s*>\s*/g, " > ").split(/\s+/);
	const compounds = steps.map((step) => step.match(/[.#]?[\w-]+/g) ?? []);
	function matches(node, at) {
		if (!node || !compounds[at].every((name) => namesOf(node).includes(name)))
			return false;
		if (at === 0) return true;
		if (steps[at - 1] === ">") return matches(node.parent, at - 2);
		for (let parent = node.parent; parent; parent = parent.parent)
			if (matches(parent, at - 1)) return true;
		return false;
	}
	const candidates = index.get(compounds.at(-1).at(-1)) ?? [];
	return candidates.filter((node) => matches(node, steps.length - 1));
}

function pixels(value) {
	if (value === "var(--target)") return TARGET_PX;
	if (value === "0") return 0;
	const length = /^(\d*\.?\d+)(px|rem)$/i.exec(value);
	return length
		? Number(length[1]) * (length[2].toLowerCase() === "rem" ? ROOT_PX : 1)
		: undefined;
}

function judgeTargetStyles(file, index, findings) {
	const css = file.text.replace(
		/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gs,
		(token) => token.replace(/[^\n]/g, " "),
	);
	for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		const selectors = rule[1].trim().split(/\s*,\s*/);
		const report = (message) => {
			const line =
				(file.line ?? 1) +
				css.slice(0, rule.index + rule[1].search(/\S/)).split("\n").length -
				1;
			findings.push(file.path + ":" + line + ": " + message);
		};
		for (const declaration of rule[2].split(";")) {
			const colon = declaration.indexOf(":");
			if (colon < 0) continue;
			const property = declaration.slice(0, colon).trim();
			const value = declaration
				.slice(colon + 1)
				.replace(/\s*!important\s*$/, "")
				.trim();
			const size = pixels(value);
			if (
				property === "--target" &&
				(!(size >= TARGET_PX) || value === "var(--target)")
			)
				report("--target must be at least 44px");
			const dimension = DIMENSION.exec(property);
			if (size === undefined || (!dimension && property !== "line-height"))
				continue;
			// A zero minimum clears the automatic minimum of a grid or flex item. Its track
			// or flex allocation supplies the width; this declaration specifies no target size.
			if (
				size === 0 &&
				(property === "min-width" || property === "min-inline-size")
			)
				continue;
			for (const selector of selectors) {
				const targets = matchingTargets(selector, index);
				if (size >= TARGET_PX && targets.some(inProse))
					report(
						selector +
							" enlarges a running-text link with " +
							property +
							": " +
							value,
					);
				if (
					dimension &&
					size < TARGET_PX &&
					targets.some((node) => !inProse(node))
				) {
					const axis = ["width", "inline-size"].includes(dimension[1])
						? "inline"
						: "block";
					report(
						selector +
							" " +
							axis +
							" target is below 44px (" +
							property +
							": " +
							value +
							")",
					);
				}
			}
		}
	}
}

export function judgeTargets(pages, assets, findings) {
	const all = new Map();
	let count = 0;
	for (const page of pages) {
		const local = new Map();
		const styles = [];
		for (const node of walk(page.tree)) {
			if (node.parent?.name === "style" && node.type === "text") {
				styles.push({ path: page.path, text: node.text, line: node.line });
			}
			if (!isTarget(node)) continue;
			count++;
			addTarget(all, node);
			addTarget(local, node);
			if (node.attributes.style) {
				const index = new Map([[node.name, [node]]]);
				judgeTargetStyles(
					{
						path: page.path,
						line: node.line,
						text: node.name + " {" + node.attributes.style + "}",
					},
					index,
					findings,
				);
			}
		}
		for (const style of styles) judgeTargetStyles(style, local, findings);
	}
	for (const file of assets)
		if (file.kind === "css") judgeTargetStyles(file, all, findings);
	return count;
}
