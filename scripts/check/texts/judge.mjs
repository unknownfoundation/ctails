// The judgement of the texts check, for one site's built pages: every visible text node lies inside an element marked
// `data-label` (a word of the site: the key of the word), `data-field` (a text of the data: `<product>/<file>#<path>`) or
// `data-supplement` (a text of a supplement: `<name>` or `<name>#<path>`), or is one of the allowed separators; and a marked
// element shows, as a whole (a marked element inside it included), exactly what it names: the word, the field, the
// supplement's value. A word or a field with `{placeholders}` is shown with `data-label-fill` or `data-field-fill`, JSON
// that gives each placeholder its source: `{"field": "<ref>"}`, `{"label": "<key>"}` or `{"supplement": "<ref>"} or {"setting": "<ref>"}`; only
// `{count}` and a word's `{n}` and `{m}` take bare whole numbers. A label can carry its own `fill`.
// `{"disjunction": ["<ref>", …]}` joins the fields in order with English “or”;
// `{"number": {"field": "<ref>"}}` writes a whole number with grouped thousands.
// `{"day": {"field": "<ref>"}}` gives a day of the data as the page writes it
// (`{"day": "YYYY-MM-DD"}` a day the page computed, counted apart). A date is a `<time datetime>` that shows its day, month or year as
// the family's dates write it (scripts/build/dates.mjs, with the site's `month.*` words), a month's name alone only
// where it opens a range (an allowed dash, then a second time); a day of the data names its field (`data-field`), and
// its `datetime` is the field's value; a time without one is a date the page computed, counted apart. A
// `data-count="<what it counts>"` element shows a whole number alone. A link marked `data-address-path` shows the path
// of its own `href` and nothing else (texts/address-path.mjs, the rule the pseudo-locale check shares). A letter tile's one letter, in a drawing hidden
// from a screen reader, is the drawing's, not a text. Pure: the data a mark names is given as `context.resolve(ref)`,
// `context.supplement(ref)` and `context.word(key)`.
import { walk, lineage, collapse, isCode } from "../html.mjs";
import { clock, dmy, my, monthName } from "../../build/dates.mjs";
import { ADDRESS_PATH_MARK, findAddressPathProblem } from "./address-path.mjs";

const MARKS = ["data-label", "data-field", "data-supplement"];
const FIELD_FILL = "data-field-fill";
const LABEL_FILL = "data-label-fill";
const COUNT = "count";
const numericSlot = (name, attribute) =>
	name === COUNT ||
	(attribute === LABEL_FILL && (name === "n" || name === "m"));
const SOURCES = ["field", "label", "supplement", "setting"];
const DISJUNCTION = new Intl.ListFormat("en-GB", { type: "disjunction" });
const GROUPED_NUMBER = new Intl.NumberFormat("en-US");
// the marks of a derived text: a time and its value, a count
const TIME = "time",
	DATETIME = "datetime",
	COUNT_MARK = "data-count";
const DAY = /^\d{4}-\d{2}-\d{2}$/,
	MONTH = /^\d{4}-(0[1-9]|1[0-2])$/,
	YEAR = /^\d{4}$/,
	WHOLE = /^\d+$/;
const ISO_DAY_LENGTH = 10;
// the keys of the site's months, in the year's order
const MONTH_KEYS = [
	"jan",
	"feb",
	"mar",
	"apr",
	"may",
	"jun",
	"jul",
	"aug",
	"sep",
	"oct",
	"nov",
	"dec",
];
// a letter tile: the one letter it draws, in a drawing hidden from a screen reader, is the drawing's
const DRAWING = "svg",
	HIDDEN_FROM_READER = "aria-hidden",
	LETTER_TILE = "letter-tile";
const ONE_LETTER = /^[A-Za-z0-9]$/;
// the dash of a range, with or without the word joiners that hold it to its ends
const EN_DASH = "–",
	WORD_JOINERS = /⁠/g;
const FIELD = "data-field";
// what a page does not show a reader as text: its head, the content of a template, a fallback and a sprite's definitions;
// a subtree set `hidden` is shown, since a press or a state reveals it
const NOT_SHOWN = new Set(["head", "template", "noscript", "defs", "symbol"]);
const UNKNOWN_ENTITY = /&[a-zA-Z][a-zA-Z0-9]*;/;
const PLACEHOLDER = /\{(\w+)\}/g;
const QUOTED_TEXT_LENGTH = 40;

const shown = (text) =>
	text.length > QUOTED_TEXT_LENGTH
		? `${text.slice(0, QUOTED_TEXT_LENGTH)}...`
		: text;
const marksOf = (node) => MARKS.filter((mark) => mark in node.attributes);
const slotsOf = (template) =>
	[...template.matchAll(PLACEHOLDER)].map((match) => match[1]);
const isWord = (word) =>
	typeof word === "string" ||
	(word !== null &&
		typeof word === "object" &&
		typeof word.one === "string" &&
		typeof word.many === "string");
const isText = (value) =>
	typeof value === "string" || typeof value === "number";

const isDay = (value) =>
	DAY.test(value) &&
	Number.isFinite(Date.parse(`${value}T00:00:00Z`)) &&
	new Date(`${value}T00:00:00Z`).toISOString().slice(0, ISO_DAY_LENGTH) ===
		value;
const isTime = (node) => node.name === TIME && DATETIME in node.attributes;
const isTimeElement = (node) => node.type === "element" && isTime(node);
const isDerived = (node) =>
	isTime(node) ||
	COUNT_MARK in node.attributes ||
	ADDRESS_PATH_MARK in node.attributes;
const classesOf = (node) => (node.attributes?.class ?? "").split(/\s+/);

// a text node that a reader may see: in no head, template, fallback or sprite definition, and no letter of a letter
// tile (one letter, in a drawing, in a tile hidden from a screen reader)
export function isShown(node) {
	const ancestors = [...lineage(node.parent)];
	if (ancestors.some((a) => NOT_SHOWN.has(a.name))) return false;
	if (node.parent.name !== "text" || !ONE_LETTER.test(collapse(node.text)))
		return true;
	const svg = ancestors.find((a) => a.name === DRAWING);
	if (!svg) return true;
	const tile = ancestors.find((a) => classesOf(a).includes(LETTER_TILE));
	if (
		tile &&
		tile.attributes[HIDDEN_FROM_READER] === "true" &&
		[...lineage(svg)].includes(tile)
	) {
		return (
			[...walk(tile)].filter((n) => n.type === "text" && collapse(n.text))
				.length !== 1
		);
	}
	// Each initial of the card's decorative bowl is one SVG text element inside its letter group.
	return !(
		classesOf(svg).includes("bowl") &&
		svg.attributes[HIDDEN_FROM_READER] === "true" &&
		ancestors.some((a) => classesOf(a).includes("bowl-l")) &&
		node.parent.children.length === 1
	);
}

// whether a time stands first in a range: an allowed dash after it, then a second time
function rangeEnd(node, allowedNodes) {
	const siblings = node.parent?.children ?? [];
	const at = siblings.indexOf(node);
	const dash = siblings[at + 1],
		next = siblings[at + 2];
	const isDash =
		allowedNodes.has(dash) &&
		collapse(dash.text).replace(WORD_JOINERS, "") === EN_DASH;
	return isDash && next?.type === "element" && isTime(next)
		? next.attributes[DATETIME]
		: null;
}

// the nearest element at or above a text node that carries a mark or marks a derived text
function ownerOf(node) {
	for (const ancestor of lineage(node.parent))
		if (marksOf(ancestor).length > 0 || isDerived(ancestor)) return ancestor;
	return null;
}

// the site's month words in the year's order, or none (the family's dates then write the page's one language's)
function monthsOf(context) {
	const names = MONTH_KEYS.map((key) => context.word?.(`month.${key}`));
	return names.every((name) => typeof name === "string") ? names : undefined;
}

const closestClass = (node, name) =>
	[...lineage(node)].find((a) => classesOf(a).includes(name));
const countClass = (root, name) =>
	root && [...walk(root)].filter((n) => classesOf(n).includes(name)).length;

// Each count points to its own collection, either by a link or by the surrounding section.
function countOf(node, byId) {
	const kind = node.attributes[COUNT_MARK];
	const jump = [...lineage(node)].find((a) => a.attributes?.["data-jump"]);
	const section = [...lineage(node)].find((a) => a.name === "section");
	switch (kind) {
		case "gone":
			return countClass(byId.get("shut-down"), "row");
		case "ending":
			return countClass(
				byId.get(closestClass(node, "cell")?.attributes["data-group"]),
				"row",
			);
		case "rows":
			return countClass(
				jump ? byId.get(jump.attributes["data-jump"]) : section,
				"row",
			);
		case "terms of the area":
			return countClass(closestClass(node, "res-area"), "term");
		case "AWS's texts of the section": {
			if (!section) return undefined;
			return [...walk(section)].filter(
				(n) =>
					n.name === "p" &&
					n.attributes.class === "aws" &&
					(!closestClass(n, "sec-quotes") || closestClass(n, "table-quotes")),
			).length;
		}
		default:
			return undefined;
	}
}

// what a derived text must show, or why it is no derived text: a time its value written (a day of the data, marked
// data-field, its value the field's too; a month's name alone only where it opens a range), a count a whole number, a
// link of the address path its own href's path
function judgeDerived(node, seen, { months, context, allowedNodes, byId }) {
	if (ADDRESS_PATH_MARK in node.attributes) {
		return isTime(node) || COUNT_MARK in node.attributes
			? "carries two derived texts: one source a text"
			: findAddressPathProblem(node, seen);
	}
	if (isTime(node)) {
		const value = node.attributes[DATETIME];
		if (FIELD in node.attributes) {
			const found = context.resolve(node.attributes[FIELD]);
			if (!found.found)
				return `${FIELD}="${node.attributes[FIELD]}" names no field: ${found.why}`;
			if (found.value !== value)
				return `datetime="${value}" differs from its field ${node.attributes[FIELD]}: "${found.value}"`;
		}
		if (
			isDay(value) &&
			!(FIELD in node.attributes) &&
			!("data-now" in node.attributes)
		)
			return "a supplied day must carry its data-field on the time";
		const end = rangeEnd(node, allowedNodes);
		if (end && (end.length !== value.length || end < value))
			return `range ends ${value} and ${end} are incompatible or reversed`;
		let kind, forms;
		if (isDay(value)) [kind, forms] = ["day", [dmy(value, months)]];
		else if (MONTH.test(value))
			[kind, forms] = [
				"month",
				[
					my(value, months),
					...(end &&
					MONTH.test(end) &&
					end.split("-")[0] === value.split("-")[0]
						? [monthName(value, months)]
						: []),
				],
			];
		else if (YEAR.test(value)) [kind, forms] = ["year", [value]];
		else return `datetime="${value}" is no day, month or year`;
		return forms.includes(seen)
			? null
			: `shows "${shown(seen)}" for the ${kind} ${value}, written "${forms.join('" or "')}"`;
	}
	if (node.attributes[COUNT_MARK].trim() === "")
		return `carries ${COUNT_MARK} with no value`;
	if (!WHOLE.test(seen))
		return `shows "${shown(seen)}" for a count, which is a whole number alone`;
	const actual = countOf(node, byId);
	if (actual === undefined)
		return `no collection for ${COUNT_MARK}="${node.attributes[COUNT_MARK]}"`;
	return actual === Number(seen)
		? null
		: `counts ${actual} for "${node.attributes[COUNT_MARK]}", shows ${seen}`;
}

// the slots of a fill given a day the page computed (`{"day": "YYYY-MM-DD"}`), counted apart from the data's days
function computedDaysIn(fill) {
	if (!fill || typeof fill !== "object") return 0;
	return Object.values(fill).reduce(
		(count, spec) =>
			count + (typeof spec?.day === "string" ? 1 : computedDaysIn(spec?.fill)),
		0,
	);
}

// the text a reader sees in an element: every visible text node inside it, in order
function seenIn(element) {
	let out = "";
	for (const member of walk(element))
		if (member.type === "text" && !isCode(member) && isShown(member))
			out += member.text;
	return collapse(out);
}

// what a `{"day": …}` value gives: a day the page computed (`"YYYY-MM-DD"`) or a day of the data (`{"field": ref}`),
// written as the page writes days
function dayOf(name, day, context) {
	let value = day;
	if (
		day !== null &&
		typeof day === "object" &&
		typeof day.field === "string"
	) {
		if (Object.keys(day).length !== 1)
			return { error: "a day names exactly one source" };
		const found = context.resolve(day.field);
		if (!found.found)
			return {
				error: `gives {${name}} the day of "${day.field}", which names no field: ${found.why}`,
			};
		value = found.value;
	} else if (typeof day !== "string")
		return { error: `gives {${name}} a day that is neither a day nor a field` };
	return typeof value === "string" && isDay(value)
		? { text: dmy(value, monthsOf(context)) }
		: { error: `gives {${name}} the day "${value}", which is no day` };
}

// A clock reading uses elapsed seconds from a field or a page setting.
export function clockText(input, resolve, setting) {
	const source =
		input && typeof input === "object" && Object.keys(input).length === 1;
	const seconds =
		source && typeof input.field === "string"
			? resolve(input.field)?.value
			: source && typeof input.setting === "string"
				? setting?.(input.setting)?.value
				: input;
	return Number.isSafeInteger(seconds) && seconds >= 0 ? clock(seconds) : null;
}

// what a fill gives one placeholder: the text of its source, or why there is none
function readValue(name, spec, options) {
	const { context, attribute, element } = options;
	if (typeof spec === "number") {
		if (!numericSlot(name, attribute))
			return {
				error: `gives the number ${spec} for {${name}}; a bare number requires a numeric slot`,
			};
		return Number.isSafeInteger(spec) && spec >= 0
			? { text: String(spec) }
			: { error: `{${name}} must be a nonnegative whole number` };
	}
	const nested = typeof spec?.label === "string" && Object.hasOwn(spec, "fill");
	if (
		spec &&
		typeof spec === "object" &&
		Object.keys(spec).length !== (nested ? 2 : 1)
	)
		return { error: `a fill names exactly one source for {${name}}` };
	if (typeof spec === "string")
		return {
			error: `gives the literal "${spec}" for {${name}}: a value names its source ({"field": …}, {"label": …} or {"supplement": …})`,
		};
	if (spec !== null && typeof spec === "object" && "day" in spec)
		return dayOf(name, spec.day, context);
	if (spec && Object.hasOwn(spec, "clock")) {
		const text = clockText(spec.clock, context.resolve, context.setting);
		return text === null
			? {
					error: `gives {${name}} a clock reading without whole nonnegative seconds`,
				}
			: { text };
	}
	if (spec && Object.hasOwn(spec, "number")) {
		const field = spec.number?.field;
		if (typeof field !== "string" || Object.keys(spec.number).length !== 1) {
			return {
				error: `gives {${name}} a grouped number without a field reference`,
			};
		}
		const found = context.resolve(field);
		if (!found.found)
			return {
				error: `gives {${name}} from "${field}", which names no field: ${found.why}`,
			};
		if (!Number.isSafeInteger(found.value) || found.value < 0) {
			return {
				error: `gives {${name}} from "${field}", which holds no nonnegative whole number`,
			};
		}
		return { text: GROUPED_NUMBER.format(found.value), number: found.value };
	}
	if (spec && Object.hasOwn(spec, "disjunction")) {
		const refs = spec.disjunction;
		if (
			!Array.isArray(refs) ||
			!refs.length ||
			!refs.every((ref) => typeof ref === "string" && ref.trim())
		) {
			return {
				error: `gives {${name}} a disjunction requiring a nonempty list of field references`,
			};
		}
		const values = [];
		for (const field of refs) {
			const value = readValue(name, { field }, options);
			if (value.error) return value;
			values.push(value.text);
		}
		return { text: DISJUNCTION.format(values) };
	}
	const source =
		spec !== null && typeof spec === "object"
			? SOURCES.find((key) => typeof spec[key] === "string")
			: undefined;
	if (!source) return { error: `gives no source for {${name}}` };
	if (source === "label") {
		const word = context.word(spec.label);
		if (!isWord(word))
			return {
				error: `gives {${name}} from the word ${spec.label}, which names no word of the site or the family`,
			};
		const expected = expectedWord(element, word, context, spec.fill);
		if (expected.texts.length === 1) return { text: expected.texts[0] };
		return {
			error: `gives {${name}} from the word ${spec.label}: ${expected.reason ?? "its fill must select one form"}`,
		};
	}
	const lookup = source === "field" ? context.resolve : context[source];
	const found = lookup?.(spec[source]) ?? {
		found: false,
		why: "no " + source + " reader",
	};
	if (!found.found)
		return {
			error: `gives {${name}} from "${spec[source]}", which names no field: ${found.why}`,
		};
	return isText(found.value)
		? { text: String(found.value) }
		: { error: `gives {${name}} from "${spec[source]}", which holds no text` };
}

// a template with its fill put in, or why not; `allowed` names the slots a fill may give (all the forms of a word)
function filled(template, fill, allowed, options) {
	const { attribute, element } = options;
	const slots = slotsOf(template);
	if (fill === undefined)
		return slots.length > 0
			? {
					error: `names a text with the placeholders ${slots.map((slot) => `{${slot}}`).join(", ")} and carries no ${attribute}`,
				}
			: { text: template };
	if (fill === null || typeof fill !== "object" || Array.isArray(fill))
		return { error: `${attribute} is not an object of values` };
	for (const name of Object.keys(fill))
		if (!allowed.includes(name))
			return {
				error: `${attribute} gives a value for {${name}}, which the template does not hold`,
			};
	const values = new Map();
	let count;
	for (const name of slots)
		if (!Object.hasOwn(fill, name))
			return {
				error: `${attribute} gives no value for the placeholder {${name}}`,
			};
	for (const name of Object.keys(fill)) {
		const value = readValue(name, fill[name], options);
		if (value.error) return { error: `${attribute} ${value.error}` };
		if (
			numericSlot(name, attribute) &&
			value.number === undefined &&
			!WHOLE.test(value.text)
		) {
			return { error: `{${name}} must be a nonnegative whole number` };
		}
		const dayField = fill[name]?.day?.field;
		if (
			dayField &&
			![...walk(element)].some(
				(child) => isTimeElement(child) && child.attributes[FIELD] === dayField,
			)
		) {
			if (seenIn(element).includes(value.text))
				return {
					error: `the day must carry data-field="${dayField}" on its time`,
				};
		}
		values.set(name, value.text);
		if (name === COUNT || (name === "n" && !Object.hasOwn(fill, COUNT)))
			count = value.number ?? value.text;
	}
	return {
		text: template.replace(PLACEHOLDER, (_, name) => values.get(name)),
		count,
	};
}

// what a `data-field` or `data-supplement` element must show
function expectedField(element, found, context, fill) {
	if (!isText(found.value))
		return { error: "names a field that holds no text" };
	const template = String(found.value);
	return filled(template, fill, slotsOf(template), {
		element,
		attribute: FIELD_FILL,
		context,
	});
}

// what a `data-label` element must show: the word, in either form of a plural word, each with its fill put in
function expectedWord(element, word, context, fill) {
	const forms = typeof word === "string" ? [word] : [word.one, word.many];
	const allowed = forms.flatMap(slotsOf);
	const texts = [];
	let reason = null;
	for (const form of forms) {
		const result = filled(form, fill, allowed, {
			element,
			attribute: LABEL_FILL,
			context,
		});
		if (result.error) reason = reason ?? result.error;
		else if (
			typeof word === "string" ||
			result.count === undefined ||
			form === (Number(result.count) === 1 ? word.one : word.many)
		)
			texts.push(result.text);
	}
	return { texts, forms, reason };
}

// the allowed rows no text of any held page used: a row that excuses nothing excuses the next text there unseen
export function staleRows(allowed, used) {
	return allowed
		.filter((row) => !used.has(row))
		.map(
			(row) =>
				`${row.file}: <${row.element}> uses no allowed text "${row.text}" (${row.why})`,
		);
}

function matchesRow(row, node, text) {
	if (row.text !== text) return false;
	const [tag, className] = row.element.split(".");
	const parent = node.parent;
	if (
		parent.name !== tag ||
		(className && !classesOf(parent).includes(className))
	)
		return false;
	if (!row.between) return true;
	const at = parent.children.indexOf(node);
	const month = (child) =>
		child?.name === TIME && MONTH.test(child.attributes[DATETIME]);
	return (
		row.between === TIME &&
		month(parent.children[at - 1]) &&
		month(parent.children[at + 1])
	);
}

// Compare marked elements with the values supplied by the caller’s reader.
export function judgeMarks({
	page,
	context,
	select = () => true,
	allowedNodes = new Set(),
	separators = [],
}) {
	const findings = [];
	let markedElements = 0;
	let computedDates = 0;
	const months = monthsOf(context);
	if (separators.length)
		for (const node of walk(page.tree)) {
			if (
				node.type === "text" &&
				separators.some((row) => matchesRow(row, node, collapse(node.text)))
			)
				allowedNodes.add(node);
		}
	const byId = new Map(
		[...walk(page.tree)]
			.filter((n) => n.attributes?.id)
			.map((n) => [n.attributes.id, n]),
	);
	for (const node of walk(page.tree)) {
		if (node.type !== "element" || !select(node)) continue;
		const derived = isDerived(node);
		// a day of the data is a time that names its field: the field is its source, held through the time
		const marks = marksOf(node).filter(
			(mark) => !(isTime(node) && mark === FIELD),
		);
		if (marks.length === 0 && !derived) continue;
		markedElements++;
		const where = `${page.path}:${node.line}: <${node.name}>`;
		if (marks.length + (derived ? 1 : 0) > 1) {
			findings.push(
				`${where} carries ${[...marks, ...(derived ? ["a derived text"] : [])].join(" and ")}: one source a text`,
			);
			continue;
		}
		if (derived) {
			if (isTime(node) && !(FIELD in node.attributes)) computedDates++;
			const reason = judgeDerived(node, seenIn(node), {
				months,
				context,
				allowedNodes,
				byId,
			});
			if (reason) findings.push(`${where} ${reason}`);
			continue;
		}
		const mark = marks[0];
		const attribute = mark === "data-label" ? LABEL_FILL : FIELD_FILL;
		let fill;
		if (attribute in node.attributes) {
			try {
				fill = JSON.parse(node.attributes[attribute]);
			} catch {
				findings.push(`${where} ${attribute} is not JSON`);
				continue;
			}
			computedDates += computedDaysIn(fill);
		}
		const value = node.attributes[mark];
		if (value.trim() === "") {
			findings.push(`${where} carries ${mark} with no value`);
			continue;
		}
		const seen = seenIn(node);
		if (mark === "data-label") {
			const word = context.word(value);
			if (!isWord(word)) {
				findings.push(
					`${where} ${mark}="${value}" names no word of the site or the family`,
				);
				continue;
			}
			const expected = expectedWord(node, word, context, fill);
			if (expected.texts.some((text) => collapse(text) === seen)) continue;
			if (expected.reason)
				findings.push(`${where} ${mark}="${value}": ${expected.reason}`);
			else
				findings.push(
					`${where} shows "${shown(seen)}" for the word ${value}, which is "${expected.forms.map(shown).join('" or "')}"`,
				);
			continue;
		}
		const found =
			mark === "data-field"
				? context.resolve(value)
				: context.supplement(value);
		if (!found.found) {
			findings.push(`${where} ${mark}="${value}" names no field: ${found.why}`);
			continue;
		}
		const expected = expectedField(node, found, context, fill);
		if (expected.error) {
			findings.push(`${where} ${mark}="${value}": ${expected.error}`);
			continue;
		}
		if (seen !== collapse(expected.text))
			findings.push(
				`${where} shows "${shown(seen)}", which differs from its field ${value}: "${shown(collapse(expected.text))}"`,
			);
	}
	return { findings, markedElements, computedDates };
}

export function judge({ site, pages, context, allowed = [] }) {
	const findings = [];
	const used = new Set();
	let textNodes = 0;
	let markedElements = 0;
	let computedDates = 0;
	for (const page of pages) {
		const rows = allowed.filter(
			(row) =>
				row.site === site &&
				(page.path === row.file || page.path.startsWith(row.file + "#")),
		);
		const allowedNodes = new Set();
		for (const node of walk(page.tree)) {
			if (node.type !== "text" || isCode(node) || !isShown(node)) continue;
			const text = collapse(node.text);
			if (text === "") continue;
			textNodes++;
			if (UNKNOWN_ENTITY.test(text))
				findings.push(
					`${page.path}:${node.line}: the text "${shown(text)}" holds an entity the reader of the pages does not know`,
				);
			const owner = ownerOf(node);
			const row = rows.find((row) => matchesRow(row, node, text));
			if (row) {
				allowedNodes.add(node);
				// A separator between two marked fields still serves the list inside a checked sentence.
				const siblings = node.parent.children;
				const at = siblings.indexOf(node);
				if (
					!owner ||
					(siblings[at - 1]?.attributes?.[FIELD] &&
						siblings[at + 1]?.attributes?.[FIELD])
				)
					used.add(row);
				continue;
			}
			if (owner) continue;
			findings.push(
				`${page.path}:${node.line}: the text "${shown(text)}" lies in no element marked ${MARKS.join(", ")}`,
			);
		}
		const marks = judgeMarks({ page, context, allowedNodes });
		findings.push(...marks.findings);
		markedElements += marks.markedElements;
		computedDates += marks.computedDates;
	}
	return {
		findings,
		counts: {
			"text nodes": textNodes,
			"marked elements": markedElements,
			"computed dates": computedDates,
		},
		used,
	};
}
