// Reads output shared by built pages, loader fragments and serialized state DOMs. A source mark owns text only.
// A source split by inline markup is matched across those nodes. Attributes have their own independent reading.
import { clockText } from "../texts/judge.mjs";
import {
	ADDRESS_PATH_MARK,
	findAddressPathProblem,
	sourceLabelOf,
} from "../texts/address-path.mjs";
import { parse, walk, isCode, collapse, textOf } from "../html.mjs";
import { resolveLetterTileInitial } from "../../../src/cloudsoup/features/reference/views/letter-tile-initial.mjs";
import { resolveServiceInitial as letterOf } from "../../../src/cloudsunset/pages/icons.mjs";

const ATTRIBUTES = ["aria-label", "title", "alt", "placeholder"];
const MARKED = /⟦\p{L}+⟧/gu;
const RUN = /\p{Script=Latin}[\p{Script=Latin}\p{M}]*|[·→+−:]/gu;
const SEPARATOR = /^[·→+−:]$/u;

export function validateRows(rows, sites) {
	if (!Array.isArray(rows))
		throw new Error(
			"allowed.json must list element-specific separator exceptions",
		);
	const seen = new Set();
	for (const row of rows) {
		if (
			!row ||
			!sites.includes(row.site) ||
			!row.file ||
			!row.element ||
			!["text", ...ATTRIBUTES, "content"].includes(row.target) ||
			!SEPARATOR.test(row.mark) ||
			!row.why?.trim()
		)
			throw new Error("allowed.json has an incomplete or invalid row");
		const key = JSON.stringify([
			row.site,
			row.file,
			row.element,
			row.target,
			row.mark,
		]);
		if (seen.has(key)) throw new Error("allowed.json repeats " + key);
		seen.add(key);
	}
}

const elementName = ({ name, attributes }) =>
	name +
	(attributes.id ? "#" + attributes.id : "") +
	(attributes.class
		?.trim()
		.split(/\s+/)
		.map((word) => "." + word)
		.join("") ?? "");

function sourceTexts(node, context, site) {
	const attrs = node.attributes;
	const source = (spec) => {
		if (spec && Object.hasOwn(spec, "clock"))
			return clockText(spec.clock, context.resolve, context.setting);
		let found;
		if (spec?.field) found = context.resolve?.(spec.field);
		else if (spec?.setting) found = context.setting?.(spec.setting);
		else if (spec?.supplement) found = context.supplement?.(spec.supplement);
		else if (spec?.editorial) found = context.editorial?.(spec.editorial);
		return found?.found && typeof found.value === "string" ? found.value : "";
	};
	if (attrs["data-initial-field"]) {
		const name = source({ field: attrs["data-initial-field"] });
		return [
			site === "cloudsunset" ? letterOf(name) : resolveLetterTileInitial(name),
		].filter(Boolean);
	}
	if (attrs["data-unfold-field"]) {
		const record = context.resolve?.(attrs["data-unfold-field"]);
		const letters =
			record?.found &&
			record.value.unfold?.words.map((word) => word.letter).filter(Boolean);
		return [letters?.[attrs["data-letter-index"]]].filter(Boolean);
	}
	if (attrs["data-editorial"]) {
		const entry = context.editorial?.(attrs["data-editorial"]);
		return entry?.found && typeof entry.value === "string" ? [entry.value] : [];
	}
	if (attrs["data-palette"])
		return [context.palette?.(attrs["data-palette"])].filter(Boolean);
	if (ADDRESS_PATH_MARK in attrs) return [sourceLabelOf(node)].filter(Boolean);
	const value = source({
		field: attrs["data-field"],
		supplement: attrs["data-supplement"],
	});
	const raw = attrs["data-field-fill"] ?? attrs["data-label-fill"];
	if (!raw) return value ? [value] : [];
	const fill = JSON.parse(raw);
	// A field template owns its literal pieces. Locale and count fills are already marked or numeric.
	function fillSources(slots) {
		return Object.values(slots).flatMap((spec) =>
			spec?.label && spec.fill ? fillSources(spec.fill) : [source(spec)],
		);
	}
	return [
		...(value ? value.split(/\{\w+\}/) : []),
		...fillSources(fill),
	].filter(Boolean);
}

// Record the exact offsets a declared source supplies. An extra suffix, an adjacent separator, or an
// attribute on the same element is checked independently.
function markSourceRanges(element, values, ranges) {
	if (!values.length) return;
	const nodes = [...walk(element)].filter(
		(node) => node.type === "text" && !isCode(node),
	);
	let whole = nodes
		.map((node) => node.text)
		.join("")
		.replace(MARKED, (match) => "\0".repeat(match.length));
	// A longer source may contain an entire shorter slot. Reserve its occurrence first.
	for (const value of [...values].sort((a, b) => b.length - a.length)) {
		const start = whole.indexOf(value);
		if (start < 0) continue;
		const after = start + value.length;
		whole =
			whole.slice(0, start) + "\0".repeat(value.length) + whole.slice(after);
		let offset = 0;
		for (const node of nodes) {
			const left = Math.max(0, start - offset),
				right = Math.min(node.text.length, after - offset);
			if (left < right) {
				if (!ranges.has(node)) ranges.set(node, []);
				ranges.get(node).push([left, right]);
			}
			offset += node.text.length;
			if (offset >= after) break;
		}
	}
}

function precedingQuote(node) {
	if (
		node.name !== "a" ||
		node.attributes.class !== "src" ||
		!node.parent.attributes.class?.split(" ").includes("aws")
	)
		return;
	const siblings = node.parent.children;
	let index = siblings.indexOf(node) - 1;
	while (
		index >= 0 &&
		siblings[index].type === "text" &&
		!siblings[index].text.trim()
	)
		index--;
	const quote = siblings[index];
	if (quote?.name === "q") return quote.attributes["data-field"];
}

export function scanMarkup({
	html,
	file,
	site,
	context = {},
	allowed = [],
	used = new Set(),
}) {
	const tree = parse(html);
	const findings = [];
	const ranges = new Map();
	let texts = 0;
	function inspect(text, node, target, line, original = text) {
		if (!original.trim()) return;
		texts++;
		const element = elementName(node);
		const tokens = text.replace(MARKED, " ").match(RUN) ?? [];
		const outside = tokens.filter((word) => {
			if (!SEPARATOR.test(word)) return true;
			const row = allowed.find(
				(r) =>
					r.site === site &&
					r.file === file &&
					r.element === element &&
					r.target === target &&
					r.mark === word,
			);
			if (row) used.add(row);
			return !row;
		});
		if (outside.length)
			findings.push(
				`${file}:${line}: <${element}> ${target} ${JSON.stringify(outside.join(" "))}`,
			);
	}
	for (const node of walk(tree)) {
		if (node.type === "text") {
			if (isCode(node)) continue;
			let masked = node.text;
			for (const [left, right] of ranges.get(node) ?? [])
				masked =
					masked.slice(0, left) +
					" ".repeat(right - left) +
					masked.slice(right);
			inspect(masked, node.parent, "text", node.line, node.text);
			continue;
		}
		markSourceRanges(node, sourceTexts(node, context, site), ranges);
		// the path stands in the link's accessible name too, as the same text of the same address
		const isAddressPath = ADDRESS_PATH_MARK in node.attributes;
		const ownPath = isAddressPath ? sourceLabelOf(node) : null;
		if (isAddressPath) {
			const problem = findAddressPathProblem(node, collapse(textOf(node)));
			if (problem)
				findings.push(
					`${file}:${node.line}: <${elementName(node)}> ${problem}`,
				);
		}
		for (const key of ATTRIBUTES) {
			if (!(key in node.attributes)) continue;
			const original = node.attributes[key];
			let text = original;
			if (key === "placeholder" && node.attributes["data-field-placeholder"]) {
				const source = context.resolve?.(
					node.attributes["data-field-placeholder"],
				);
				if (source?.found && source.value === original) text = "";
			}
			if (key === "aria-label") {
				const field =
					node.attributes["data-field-aria"] ??
					(site === "cloudsoup" ? precedingQuote(node) : undefined);
				const editorial = node.attributes["data-editorial-aria"];
				const source = field
					? context.resolve?.(field)
					: editorial
						? context.editorial?.(editorial)
						: null;
				if (source?.found && typeof source.value === "string")
					text = original.replace(MARKED, " ").replace(source.value, " ");
				if (ownPath) text = text.replace(ownPath, " ");
			}
			inspect(text, node, key, node.line, original);
		}
		// The document title is a text node. Social title metadata stores the same user-facing subject in content.
		if (
			node.name === "meta" &&
			/^(?:title|og:title|twitter:title)$/i.test(
				node.attributes.property ?? node.attributes.name ?? "",
			)
		) {
			inspect(node.attributes.content ?? "", node, "content", node.line);
		}
	}
	return { texts, findings };
}
