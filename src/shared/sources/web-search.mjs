// One encoded web search from the visible facts of an answer, section or entry.

import {
	WEB_SEARCH_WORD_PREFIX,
	WEB_SEARCH_OMIT_LINK,
	ANSWER_COUNTS,
} from "../consts/web-search-routes.mjs";
import { REPLACEMENT_NOT_RECORDED } from "../consts/replacement-status.mjs";
import {
	WEB_SEARCH_ENABLED,
	WEB_SEARCH_LABEL,
	WEB_SEARCH_MAX_LENGTH,
	WEB_SEARCH_URL_PREFIX,
} from "./web-search-config.mjs";

const choiceFullStop = /\.$/;

const webSearchSentenceSegmenter = new Intl.Segmenter("en", {
	granularity: "sentence",
});

const formatWebSearchSpacing = (text) => {
	return (text ?? "").replace(/\s+/g, " ").trim();
};

const readWebSearchWord = (word, key) => {
	const text = word(`${WEB_SEARCH_WORD_PREFIX}.${key}`);

	if (typeof text !== "string" || !text.trim())
		throw new Error(`Missing Search the web word or rule ${key}`);

	return text;
};

const readWebSearchField = (value, name) => {
	const text = formatWebSearchSpacing(value);

	if (!text) throw new Error(`Empty Search the web field ${name}`);

	return text;
};

const formatWebSearchTemplate = (template, slots) => {
	return formatWebSearchSpacing(
		template.replace(/\{(\w+)\}/g, (_match, key) => {
			if (!Object.hasOwn(slots, key))
				throw new Error(`Unknown Search the web slot ${key}`);

			return slots[key];
		}),
	);
};

const buildEntrySlots = (subject, word) => {
	const { kind, moment, replacement } = subject;
	const rule = readWebSearchWord(
		word,
		`entry._rules.${kind}.${moment}.${replacement}`,
	);
	const state = readWebSearchField(subject.state, "state");
	const destination = formatWebSearchSpacing(subject.destination);

	if (!destination && replacement !== REPLACEMENT_NOT_RECORDED)
		throw new Error("Empty Search the web field destination");
	if (destination && replacement === REPLACEMENT_NOT_RECORDED)
		throw new Error("Unexpected Search the web destination");

	return {
		rule,
		service: readWebSearchField(subject.service, "service"),
		state,
		destination: destination ? ` ${destination}` : "",
	};
};

// The search-address contract permits only unreserved characters and percent escapes in its one query.
const buildWebSearchAddress = (query) => {
	return (
		WEB_SEARCH_URL_PREFIX +
		encodeURIComponent(query).replace(
			/[!'()*]/g,
			(sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`,
		)
	);
};

const resolveWebSearchLength = ({ slots, render, cap, type }) => {
	let link = render();

	if (link.href.length <= cap) return link;
	if (slots.items) {
		slots.items = "";
		link = render();
	}
	if (link.href.length <= cap) return link;

	const sentences = [
		...webSearchSentenceSegmenter.segment(slots.situation ?? ""),
	];

	while (sentences.length) {
		sentences.pop();
		slots.situation = sentences
			.map(({ segment }) => segment)
			.join("")
			.trim();
		link = render();
		if (link.href.length <= cap) return link;
	}
	throw new Error(
		`Search the web ${type} question cannot fit the address length cap`,
	);
};

const buildWebSearchName = (type, subject, word) => {
	const key = {
		answer: "questionName",
		section: "sectionName",
		entry: "retirementName",
	}[type];

	return (
		formatWebSearchTemplate(readWebSearchWord(word, key), subject) +
		" " +
		word("common.newTab")
	);
};

const formatChoiceNames = (choices, name) =>
	choices
		.map((choice) =>
			readWebSearchField(
				formatWebSearchSpacing(choice).replace(choiceFullStop, ""),
				name,
			),
		)
		.join(" and ");

export const buildSectionRuleKey = (kind) => `section._rules.${kind}`;

const buildSectionSlots = (subject, word) => {
	const rule = readWebSearchWord(word, buildSectionRuleKey(subject.kind));

	if (rule === WEB_SEARCH_OMIT_LINK) return null;

	const subheading = readWebSearchField(subject.subHeading, "subHeading");
	const parent = formatWebSearchSpacing(subject.parent);
	const sectionItems = [
		...new Set((subject.items ?? []).map(formatWebSearchSpacing)),
	].filter(
		(sectionItem) =>
			sectionItem && sectionItem !== subheading && sectionItem !== parent,
	);

	return {
		rule,
		service: readWebSearchField(subject.service, "service"),
		subHeading: subheading,
		parent: parent ? ` (${parent})` : "",
		items: sectionItems.length ? ` (${sectionItems.join(", ")})` : "",
	};
};

export const hasSearchPick = (mode, moment) =>
	mode === "pick" && moment !== "late";

// A right pick is the answer itself, so the ask names a pick only when it missed.
const buildAnswerSlots = (subject, word) => {
	const { mode, moment, answer, pick = [] } = subject;
	const count = ANSWER_COUNTS[answer.length];
	const rule = readWebSearchWord(
		word,
		`answer._rules.${mode}.${count}.${moment}`,
	);

	if (rule === WEB_SEARCH_OMIT_LINK) return null;

	const hasPick = hasSearchPick(mode, moment);

	const hasWrongPick = hasPick && moment === "wrong";
	const ask = readWebSearchField(subject.ask, "ask");
	const situation = formatWebSearchSpacing(subject.situation);
	const service = formatWebSearchSpacing(subject.service);
	const prefix =
		service &&
		!`${situation} ${ask}`.toLowerCase().includes(service.toLowerCase())
			? `${service}.`
			: "";

	return {
		rule,
		prefix,
		situation,
		ask,
		answer: formatChoiceNames(answer, "answer"),
		picked: hasWrongPick
			? " " +
				formatWebSearchTemplate(readWebSearchWord(word, "answer.picked"), {
					pick: formatChoiceNames(pick, "pick"),
				})
			: "",
	};
};

export const buildWebSearch = (subject, word, cap = WEB_SEARCH_MAX_LENGTH) => {
	// biome-ignore lint/suspicious/noUnnecessaryConditions: Removing this guard would make the family switch unable to disable search links.
	if (!WEB_SEARCH_ENABLED) return null;

	const { type } = subject;
	const bind = {
		answer: buildAnswerSlots,
		section: buildSectionSlots,
		entry: buildEntrySlots,
	};

	if (!Object.hasOwn(bind, type))
		throw new Error(`Unknown Search the web type ${type}`);

	const slots = bind[type](subject, word);

	if (slots === null) return null;

	const template = readWebSearchWord(word, `${type}.template`);
	const phrase = readWebSearchWord(word, `${type}.phrases.${slots.rule}`);
	const render = () => {
		const context = [slots.prefix, slots.situation].filter(Boolean).join(" ");
		const query = formatWebSearchTemplate(template, {
			...slots,
			context,
			phrase,
		});

		return {
			query,
			href: buildWebSearchAddress(query),
			type,
			phrase: slots.rule,
		};
	};

	return resolveWebSearchLength({ slots, render, cap, type });
};

export const buildWebSearchLink = (subject, nameSubject, word) => {
	const link = buildWebSearch(subject, word);

	if (!link) return null;

	return {
		...link,
		label: buildWebSearchName(link.type, nameSubject, word),
		visible: word(WEB_SEARCH_LABEL),
	};
};
