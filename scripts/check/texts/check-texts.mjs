// Check rendered words against their provenance without reading product data directly.
import {
	listMarkupNodes,
	readAncestors,
	resolveCollapsedText,
} from "../../../src/shared/build/html.mjs";
import { isCode } from "../../shared/delivery/markup-evidence.mjs";
import { formatDayMonthYear } from "../../../src/shared/build/dates.mjs";
import {
	formatMonthYear,
	formatDateMonthName,
} from "../../shared/delivery/date-labels.mjs";
import { formatClockFigure } from "../../../src/shared/controls/clock-figure.mjs";
import {
	ADDRESS_PATH_MARK,
	findAddressPathProblem,
} from "./resolve-address-path.mjs";
import { formatDiagnosticText } from "../../shared/delivery/diagnostics.mjs";
import { readLogicalScriptAddress } from "../../shared/delivery/script-addresses.mjs";

const WHITESPACE_SEPARATOR = /\s+/;

const MARKS = ["data-label", "data-field", "data-supplement"];
const FIELD_FILL = "data-field-fill";
const LABEL_FILL = "data-label-fill";
const COUNT = "count";
const isNumericSlot = (name, attribute) =>
	name === COUNT ||
	(attribute === LABEL_FILL && (name === "n" || name === "m"));
const SOURCES = ["field", "label", "supplement", "setting"];
const DISJUNCTION = new Intl.ListFormat("en-GB", { type: "disjunction" });
const GROUPED_NUMBER = new Intl.NumberFormat("en-US");
const TIME = "time",
	DATETIME = "datetime",
	COUNT_MARK = "data-count";
const DAY = /^\d{4}-\d{2}-\d{2}$/,
	MONTH = /^\d{4}-(0[1-9]|1[0-2])$/,
	YEAR = /^\d{4}$/,
	WHOLE = /^\d+$/;
const ISO_DAY_LENGTH = 10;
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
// The drawing owns a letter tile’s visible glyph, independently of its accessibility label.
const DRAWING = "svg",
	HIDDEN_FROM_READER = "aria-hidden",
	LETTER_TILE = "letter-tile";
const ONE_LETTER = /^[A-Za-z0-9]$/;
const EN_DASH = "–",
	WORD_JOINERS = /⁠/g;
const FIELD = "data-field";
// Hidden states can reveal reader text, so their subtrees remain part of the proof.
const HIDDEN_ELEMENTS = new Set([
	"head",
	"template",
	"noscript",
	"defs",
	"symbol",
]);
const UNKNOWN_ENTITY = /&[a-zA-Z][a-zA-Z0-9]*;/;
const PLACEHOLDER = /\{(\w+)\}/g;

const readMarks = (node) => MARKS.filter((mark) => mark in node.attributes);
const readSlots = (template) =>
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
const readClasses = (node) =>
	(node.attributes?.class ?? "").split(WHITESPACE_SEPARATOR);

export const isShown = (node) => {
	const ancestors = [...readAncestors(node.parent)];

	if (ancestors.some((ancestor) => HIDDEN_ELEMENTS.has(ancestor.name)))
		return false;
	if (
		node.parent.name !== "text" ||
		!ONE_LETTER.test(resolveCollapsedText(node.text))
	)
		return true;

	const svg = ancestors.find((ancestor) => ancestor.name === DRAWING);

	if (!svg) return true;

	const tile = ancestors.find((ancestor) =>
		readClasses(ancestor).includes(LETTER_TILE),
	);

	if (
		tile &&
		tile.attributes[HIDDEN_FROM_READER] === "true" &&
		[...readAncestors(svg)].includes(tile)
	) {
		return (
			[...listMarkupNodes(tile)].filter(
				(textNode) =>
					textNode.type === "text" && resolveCollapsedText(textNode.text),
			).length !== 1
		);
	}

	// Decorative bowl initials belong to the drawing’s letter groups.
	return !(
		readClasses(svg).includes("bowl") &&
		svg.attributes[HIDDEN_FROM_READER] === "true" &&
		ancestors.some((ancestor) =>
			readClasses(ancestor).includes("bowl-letter"),
		) &&
		node.parent.children.length === 1
	);
};

const resolveRangeEnd = (node, allowedNodes) => {
	const siblings = node.parent?.children ?? [];
	const at = siblings.indexOf(node);
	const dash = siblings[at + 1],
		next = siblings[at + 2];
	const isDash =
		allowedNodes.has(dash) &&
		resolveCollapsedText(dash.text).replace(WORD_JOINERS, "") === EN_DASH;

	return isDash && next?.type === "element" && isTime(next)
		? next.attributes[DATETIME]
		: null;
};

const findTextOwner = (node) => {
	for (const ancestor of readAncestors(node.parent))
		if (readMarks(ancestor).length > 0 || isDerived(ancestor)) return ancestor;

	return null;
};

const readMonthNames = (context) => {
	const names = MONTH_KEYS.map((key) => context.readWord?.(`month.${key}`));

	return names.every((name) => typeof name === "string") ? names : undefined;
};

const findClosestClass = (node, name) =>
	[...readAncestors(node)].find((ancestor) =>
		readClasses(ancestor).includes(name),
	);
const countClass = (root, name) =>
	root &&
	[...listMarkupNodes(root)].filter((node) => readClasses(node).includes(name))
		.length;

const countOf = (node, byId) => {
	const kind = node.attributes[COUNT_MARK];
	const jump = [...readAncestors(node)].find(
		(ancestor) => ancestor.attributes?.["data-jump"],
	);
	const section = [...readAncestors(node)].find(
		(ancestor) => ancestor.name === "section",
	);

	switch (kind) {
		case "gone":
			return countClass(byId.get("shut-down"), "row");
		case "ending":
			return countClass(
				byId.get(findClosestClass(node, "cell")?.attributes["data-group"]),
				"row",
			);
		case "rows":
			return countClass(
				jump ? byId.get(jump.attributes["data-jump"]) : section,
				"row",
			);
		case "terms of the area":
			return countClass(findClosestClass(node, "result-area"), "term");
		case "AWS's texts of the section": {
			if (!section) return;

			return [...listMarkupNodes(section)].filter(
				(ancestorNode) =>
					ancestorNode.name === "p" &&
					ancestorNode.attributes.class === "aws" &&
					(!findClosestClass(ancestorNode, "sec-quotes") ||
						findClosestClass(ancestorNode, "table-quotes")),
			).length;
		}
		default:
			return;
	}
};

const checkTime = (node, seen, { months, context, allowedNodes }) => {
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

	const end = resolveRangeEnd(node, allowedNodes);

	if (end && (end.length !== value.length || end < value))
		return `range ends ${value} and ${end} are incompatible or reversed`;

	let kind, forms;

	if (isDay(value))
		[kind, forms] = ["day", [formatDayMonthYear(value, months)]];
	else if (MONTH.test(value))
		[kind, forms] = [
			"month",
			[
				formatMonthYear(value, months),
				...(end && MONTH.test(end) && end.split("-")[0] === value.split("-")[0]
					? [formatDateMonthName(value, months)]
					: []),
			],
		];
	else if (YEAR.test(value)) [kind, forms] = ["year", [value]];
	else return `datetime="${value}" is no day, month or year`;

	return forms.includes(seen)
		? null
		: `shows "${formatDiagnosticText(seen)}" for the ${kind} ${value}, written "${forms.join('" or "')}"`;
};

const checkDerived = (node, seen, { months, context, allowedNodes, byId }) => {
	if (ADDRESS_PATH_MARK in node.attributes) {
		return isTime(node) || COUNT_MARK in node.attributes
			? "carries two derived texts: one source a text"
			: findAddressPathProblem(node, seen);
	}
	if (isTime(node))
		return checkTime(node, seen, { months, context, allowedNodes });
	if (node.attributes[COUNT_MARK].trim() === "")
		return `carries ${COUNT_MARK} with no value`;
	if (!WHOLE.test(seen))
		return `shows "${formatDiagnosticText(seen)}" for a count, which is a whole number alone`;

	const actual = countOf(node, byId);

	if (actual === undefined)
		return `no collection for ${COUNT_MARK}="${node.attributes[COUNT_MARK]}"`;

	return actual === Number(seen)
		? null
		: `counts ${actual} for "${node.attributes[COUNT_MARK]}", shows ${seen}`;
};

const readComputedDays = (fill) => {
	if (!fill || typeof fill !== "object") return 0;

	return Object.values(fill).reduce(
		(count, valueDescription) =>
			count +
			(typeof valueDescription?.day === "string"
				? 1
				: readComputedDays(valueDescription?.fill)),
		0,
	);
};

const readVisibleText = (element) => {
	let out = "";

	for (const member of listMarkupNodes(element))
		if (member.type === "text" && !isCode(member) && isShown(member))
			out += member.text;

	return resolveCollapsedText(out);
};

const resolveDay = (name, day, context) => {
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
		? { text: formatDayMonthYear(value, readMonthNames(context)) }
		: { error: `gives {${name}} the day "${value}", which is no day` };
};

export const resolveClockText = (input, resolve, setting) => {
	const source =
		input && typeof input === "object" && Object.keys(input).length === 1;
	let seconds;
	if (source && typeof input.field === "string") {
		seconds = resolve(input.field)?.value;
	} else {
		if (source && typeof input.setting === "string") {
			seconds = setting?.(input.setting)?.value;
		} else {
			seconds = input;
		}
	}

	return Number.isSafeInteger(seconds) && seconds >= 0
		? formatClockFigure(seconds)
		: null;
};

const readClockValue = (name, clockInput, context) => {
	const text = resolveClockText(
		clockInput,
		context.resolve,
		context.readSetting,
	);

	return text === null
		? {
				error: `gives {${name}} a clock reading without whole nonnegative seconds`,
			}
		: { text };
};

const readGroupedValue = (name, description, context) => {
	const field = description?.field;

	if (typeof field !== "string" || Object.keys(description).length !== 1) {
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
};

const readDisjunctionValue = (name, references, options) => {
	if (
		!(
			Array.isArray(references) &&
			references.length &&
			references.every(
				(reference) => typeof reference === "string" && reference.trim(),
			)
		)
	) {
		return {
			error: `gives {${name}} a disjunction requiring a nonempty list of field references`,
		};
	}

	const values = [];

	for (const field of references) {
		const value = readValue(name, { field }, options);
		if (value.error) return value;
		values.push(value.text);
	}

	return { text: DISJUNCTION.format(values) };
};

const readWordValue = (name, valueDescription, { context, element }) => {
	const word = context.readWord(valueDescription.label);

	if (!isWord(word))
		return {
			error: `gives {${name}} from the word ${valueDescription.label}, which names no word of the site or the family`,
		};

	const expected = resolveExpectedWord(element, word, {
		context,
		fill: valueDescription.fill,
	});

	if (expected.texts.length === 1) return { text: expected.texts[0] };

	return {
		error: `gives {${name}} from the word ${valueDescription.label}: ${expected.reason ?? "its fill must select one form"}`,
	};
};

const readSourcedValue = (name, valueDescription, options) => {
	const { context } = options;

	const source =
		valueDescription !== null && typeof valueDescription === "object"
			? SOURCES.find((key) => typeof valueDescription[key] === "string")
			: undefined;

	if (!source) return { error: `gives no source for {${name}}` };
	if (source === "label") return readWordValue(name, valueDescription, options);

	let lookup;
	if (source === "field") {
		lookup = context.resolve;
	} else {
		if (source === "setting") {
			lookup = context.readSetting;
		} else {
			lookup = context.readSupplement;
		}
	}
	const found = lookup?.(valueDescription[source]) ?? {
		found: false,
		why: `no ${source} reader`,
	};

	if (!found.found)
		return {
			error: `gives {${name}} from "${valueDescription[source]}", which names no field: ${found.why}`,
		};

	return isText(found.value)
		? { text: String(found.value) }
		: {
				error: `gives {${name}} from "${valueDescription[source]}", which holds no text`,
			};
};

const readValue = (name, valueDescription, options) => {
	const { context, attribute } = options;

	if (typeof valueDescription === "number") {
		if (!isNumericSlot(name, attribute))
			return {
				error: `gives the number ${valueDescription} for {${name}}; a bare number requires a numeric slot`,
			};

		return Number.isSafeInteger(valueDescription) && valueDescription >= 0
			? { text: String(valueDescription) }
			: { error: `{${name}} must be a nonnegative whole number` };
	}

	const nested =
		typeof valueDescription?.label === "string" &&
		Object.hasOwn(valueDescription, "fill");

	if (
		valueDescription &&
		typeof valueDescription === "object" &&
		Object.keys(valueDescription).length !== (nested ? 2 : 1)
	)
		return { error: `a fill names exactly one source for {${name}}` };
	if (typeof valueDescription === "string")
		return {
			error: `gives the literal "${valueDescription}" for {${name}}: a value names its source ({"field": …}, {"label": …} or {"supplement": …})`,
		};
	if (
		valueDescription !== null &&
		typeof valueDescription === "object" &&
		"day" in valueDescription
	)
		return resolveDay(name, valueDescription.day, context);
	if (valueDescription && Object.hasOwn(valueDescription, "clock"))
		return readClockValue(name, valueDescription.clock, context);
	if (valueDescription && Object.hasOwn(valueDescription, "number"))
		return readGroupedValue(name, valueDescription.number, context);
	if (valueDescription && Object.hasOwn(valueDescription, "disjunction"))
		return readDisjunctionValue(name, valueDescription.disjunction, options);

	return readSourcedValue(name, valueDescription, options);
};

const findDayMarkupProblem = (fill, text, element) => {
	const dayField = fill?.day?.field;

	if (
		dayField &&
		![...listMarkupNodes(element)].some(
			(child) => isTimeElement(child) && child.attributes[FIELD] === dayField,
		)
	) {
		if (readVisibleText(element).includes(text))
			return {
				error: `the day must carry data-field="${dayField}" on its time`,
			};
	}

	return null;
};

const checkSlotValue = (name, description, options) => {
	const { attribute, element } = options;
	const value = readValue(name, description, options);

	if (value.error) return { error: `${attribute} ${value.error}` };
	if (
		isNumericSlot(name, attribute) &&
		value.number === undefined &&
		!WHOLE.test(value.text)
	) {
		return { error: `{${name}} must be a nonnegative whole number` };
	}

	const dayProblem = findDayMarkupProblem(description, value.text, element);

	return dayProblem ?? value;
};

const readFilledValues = (template, fill, { allowed, options }) => {
	const { attribute } = options;
	const slots = readSlots(template);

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
		const value = checkSlotValue(name, fill[name], options);
		if (value.error) return value;
		values.set(name, value.text);
		if (name === COUNT || (name === "n" && !Object.hasOwn(fill, COUNT)))
			count = value.number ?? value.text;
	}

	return {
		text: template.replace(PLACEHOLDER, (_, name) => values.get(name)),
		count,
	};
};

const resolveExpectedField = (element, found, { context, fill }) => {
	if (!isText(found.value))
		return { error: "names a field that holds no text" };

	const template = String(found.value);

	return readFilledValues(template, fill, {
		allowed: readSlots(template),
		options: {
			element,
			attribute: FIELD_FILL,
			context,
		},
	});
};

const resolveExpectedWord = (element, word, { context, fill }) => {
	const forms = typeof word === "string" ? [word] : [word.one, word.many];
	const allowedSlots = forms.flatMap(readSlots);
	const texts = [];
	let reason = null;

	for (const form of forms) {
		const result = readFilledValues(form, fill, {
			allowed: allowedSlots,
			options: {
				element,
				attribute: LABEL_FILL,
				context,
			},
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
};

// An unused separator row could excuse unrelated text in the same position.
export const readStaleRows = (allowed, used) => {
	return allowed
		.filter((row) => !used.has(row))
		.map(
			(row) =>
				`${row.file}: <${row.element}> uses no allowed text "${row.text}" (${row.why})`,
		);
};

const hasMatchingRow = (row, node, text) => {
	if (row.text !== text) return false;

	const [tag, className] = row.element.split(".");
	const parent = node.parent;

	if (
		parent.name !== tag ||
		(className && !readClasses(parent).includes(className))
	)
		return false;
	if (!row.between) return true;

	const at = parent.children.indexOf(node);
	const readMonthName = (child) =>
		child?.name === TIME && MONTH.test(child.attributes[DATETIME]);

	return (
		row.between === TIME &&
		readMonthName(parent.children[at - 1]) &&
		readMonthName(parent.children[at + 1])
	);
};

const writeUsedSeparator = ({ node, owner, row, used }) => {
	// A separator between marked fields can belong to their checked sentence.
	const siblings = node.parent.children;
	const at = siblings.indexOf(node);

	if (
		!owner ||
		(siblings[at - 1]?.attributes?.[FIELD] &&
			siblings[at + 1]?.attributes?.[FIELD])
	)
		used.add(row);
};

const writeAllowedSeparators = (page, separators, allowedNodes) => {
	if (separators.length)
		for (const node of listMarkupNodes(page.tree)) {
			if (
				node.type === "text" &&
				separators.some((row) =>
					hasMatchingRow(row, node, resolveCollapsedText(node.text)),
				)
			)
				allowedNodes.add(node);
		}
};

const readMarkFill = (node, mark, { where, findings }) => {
	const attribute = mark === "data-label" ? LABEL_FILL : FIELD_FILL;
	let fill;
	let computedDates = 0;

	if (attribute in node.attributes) {
		try {
			fill = JSON.parse(node.attributes[attribute]);
		} catch {
			findings.push(`${where} ${attribute} is not JSON`);

			return { valid: false };
		}
		computedDates += readComputedDays(fill);
	}

	return { valid: true, fill, computedDates };
};

const checkMarkedWord = (
	node,
	{ mark, value, seen, fill },
	{ where, context, findings },
) => {
	const word = context.readWord(value);

	if (!isWord(word)) {
		findings.push(
			`${where} ${mark}="${value}" names no word of the site or the family`,
		);

		return;
	}

	const expected = resolveExpectedWord(node, word, { context, fill });

	if (expected.texts.some((text) => resolveCollapsedText(text) === seen))
		return;
	if (expected.reason)
		findings.push(`${where} ${mark}="${value}": ${expected.reason}`);
	else
		findings.push(
			`${where} shows "${formatDiagnosticText(seen)}" for the word ${value}, which is "${expected.forms.map(formatDiagnosticText).join('" or "')}"`,
		);
};

const checkMarkedField = (
	node,
	{ mark, value, seen, fill },
	{ where, context, findings },
) => {
	const found =
		mark === "data-field"
			? context.resolve(value)
			: context.readSupplement(value);

	if (!found.found) {
		findings.push(`${where} ${mark}="${value}" names no field: ${found.why}`);

		return;
	}

	const expected = resolveExpectedField(node, found, { context, fill });

	if (expected.error) {
		findings.push(`${where} ${mark}="${value}": ${expected.error}`);

		return;
	}
	if (seen !== resolveCollapsedText(expected.text))
		findings.push(
			`${where} shows "${formatDiagnosticText(seen)}", which differs from its field ${value}: "${formatDiagnosticText(resolveCollapsedText(expected.text))}"`,
		);
};

const checkNodeMark = (node, mark, evidence) => {
	const { where, findings } = evidence;
	const { valid, fill, computedDates } = readMarkFill(node, mark, evidence);

	if (!valid) return 0;

	const value = node.attributes[mark];

	if (value.trim() === "") {
		findings.push(`${where} carries ${mark} with no value`);

		return computedDates;
	}

	const content = { mark, value, seen: readVisibleText(node), fill };

	if (mark === "data-label") checkMarkedWord(node, content, evidence);
	else checkMarkedField(node, content, evidence);

	return computedDates;
};

const checkDerivedMark = (
	node,
	{ months, context, allowedNodes, nodesById, findings, where },
) => {
	let days = 0;

	if (isTime(node) && !(FIELD in node.attributes)) days++;

	const reason = checkDerived(node, readVisibleText(node), {
		months,
		context,
		allowedNodes,
		byId: nodesById,
	});

	if (reason) findings.push(`${where} ${reason}`);

	return days;
};

export const checkMarks = ({
	page,
	context,
	select = () => true,
	allowedNodes = new Set(),
	separators = [],
}) => {
	const findings = [];
	let markedElements = 0;
	let computedDates = 0;
	const months = readMonthNames(context);

	writeAllowedSeparators(page, separators, allowedNodes);

	const nodesById = new Map(
		[...listMarkupNodes(page.tree)]
			.filter((node) => node.attributes?.id)
			.map((node) => [node.attributes.id, node]),
	);

	for (const node of listMarkupNodes(page.tree)) {
		if (node.type !== "element" || !select(node)) continue;
		const derived = isDerived(node);
		const marks = readMarks(node).filter(
			(fieldMark) => !(isTime(node) && fieldMark === FIELD),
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
			computedDates += checkDerivedMark(node, {
				months,
				context,
				allowedNodes,
				nodesById,
				findings,
				where,
			});
			continue;
		}
		computedDates += checkNodeMark(node, marks[0], {
			where,
			context,
			findings,
		});
	}

	return { findings, markedElements, computedDates };
};

export const checkTextMarkings = ({
	site: product,
	pages,
	context,
	allowed = [],
}) => {
	const findings = [];
	const usedRows = new Set();
	let textNodes = 0;
	let markedElements = 0;
	let computedDates = 0;

	for (const page of pages) {
		const path = readLogicalScriptAddress(page.path);
		const rows = allowed.filter(
			(row) =>
				row.site === product &&
				(path === row.file || path.startsWith(`${row.file}#`)),
		);
		const allowedNodes = new Set();
		for (const node of listMarkupNodes(page.tree)) {
			if (node.type !== "text" || isCode(node) || !isShown(node)) continue;
			const text = resolveCollapsedText(node.text);
			if (text === "") continue;
			textNodes++;
			if (UNKNOWN_ENTITY.test(text))
				findings.push(
					`${page.path}:${node.line}: the text "${formatDiagnosticText(text)}" holds an entity the reader of the pages does not know`,
				);
			const owner = findTextOwner(node);
			const row = rows.find((candidateRow) =>
				hasMatchingRow(candidateRow, node, text),
			);
			if (row) {
				allowedNodes.add(node);
				writeUsedSeparator({ node, owner, row, used: usedRows });
				continue;
			}
			if (owner) continue;
			findings.push(
				`${page.path}:${node.line}: the text "${formatDiagnosticText(text)}" lies in no element marked ${MARKS.join(", ")}`,
			);
		}
		const marks = checkMarks({ page, context, allowedNodes });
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
		used: usedRows,
	};
};
