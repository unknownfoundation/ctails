// Forest's deck carries printable pages beside engine ids. Review parts store checkpoint
// values in arrays (one entry per distinct value).
import { pseudoLocale } from "./locale.mjs";

const WEB_SEARCH_ROUTE = "search.webSearch.answer._rules.";
const REVIEW = /^review-(?:last-card|ladder|collect|flash)$/;
const CARD_METADATA =
	/^(?:id|area|service|topic|family|kind|suit|rank|band|ace_reason|creature|height|art|print|(?:rests_on|right|wrong)\[\]|page\.(?:soup|sources)\[\])$/;
const PAGE_TEXT =
	/^page\.(?:prompt\.(?:ask|clue)|answer|wrong\[\]|explanation|quote|service|shortService|soupNames\[\])$/;

// Match individual string leaves, including those in reports. A new caption inside
// a known field such as question, report.misses or zones still reaches the text scanner.
const CHECKPOINT = [
	/^(?:endAfterUnit|endReason|fingerprint|ruleFingerprint|game|phase|starter|tableId|turnSeat|way)\[\]$/,
	/^(?:areas|asked|covers|pool|shownLines|stock|previouslyAnswered)\[\]\[\]$/,
	/^length\[\]\.unit$|^seats\[\]\[\]\.(?:id|animals\[\])$/,
	/^zones\[\]\.(?:active|deck|hand:\d+|earned:\d+|laid|pile|reserve|spent|unused)\[\]$/,
	/^cardQuestions\[\]\.place-\d+$/,
	/^owed\[\]\.\d+\[\]\.reason$/,
	/^lastCard\[\]\.followCard$/,
	/^question\[\]\.(?:id|placeId|slotId|mode|owner|(?:choices|picks|seats)\[\])$/,
	/^(?:question\[\]\.returnOf|returns\[\]\[\]|report\[\]\.returns\[\])\.(?:band|original|reserved|seat|service|topic)$/,
	/^(?:awards\[\]\[\]|report\[\]\.awards\[\])\.(?:id|ids\[\]|part|reason|seat|service|winners\[\])$/,
	/^(?:results\[\]\[\]|report\[\]\.misses\[\])\.(?:choice|from|height|id|placeId|slotId|kind|suit|outcome|owner|part|picks\[\]|seat|step)$/,
	/^report\[\]\.(?:reason|places\[\]\.(?:seat|aimEntries\[\])|misses\[\]\.reference\.(?:area|service|pointers\[\]))$/,
	/^rules\[\]\.game\.(?:id|effects\.(?:ace|king|queen)\.(?:rank|word)|seats\[\]|unit|length\.unit|ways\[\])$/,
	/^rules\[\]\.game\.answerBandsByType\.(?:simple|middle|hard)\[\]$/,
	/^owl\[\]\.(?:state|cover)\.(?:key|fields\.(?:seat|questionId))$/,
	/^rules\[\]\.shared\.rankBands\[\]\.(?:band|ranks\[\])$/,
	/^lastCard\[\]\.(?:followSuit|pending\.(?:id|previousTop|priorSuit)|receipt\.(?:kind|seat|next))$/,
	/^cardPlaces\[\]\.[^.]+\.(?:id|caption|kind|rank|type|printedBand|suit|artId|service)$/,
	/^ledger\[\]\.questions\.[^.]+(?:\.[^.]+)*\.(?:id|area|band|service|rests_on\[\])$/,
	/^ledger\[\]\.attempts\[\]\.(?:questionId|placeId|seat|choices\[\]|outcome)$/,
	/^rules\[\]\.shared\.deck\.(?:suits\[\]|playSuits\[\]|jokerPictureIds\[\]|ranks\[\]\.(?:rank|print)|creatures\[\]\.(?:creature|art)|(?:rankKinds|numberPrintBands)\.\w+\[\]|difficultyByKind\.\w+)$/,
	/^collect\[\]\.aims\.[^.]+\[\]$/,
	/^flash\[\]\.(?:(?:ordered|questions)\[\]|slots\.flash-\d+-\d+)$/,
];

// These are the markup slots filled by the end screen's figure() in features/end.js.
const DRAWING_SLOTS = new Map([
	["drawings.place-animal", ["body", "head", "star"]],
	["drawings.place-head", ["head", "arms", "eyes"]],
	["drawings.place-stump", ["cracks"]],
]);

export function forestField(name, path) {
	if (name === "table" && path.startsWith("words." + WEB_SEARCH_ROUTE))
		return "data";
	const shape = path.replace(/\[\d+\]/g, "[]");
	if (name.startsWith("deck-") && shape.startsWith("[].")) {
		const field = shape.slice("[].".length);
		if (PAGE_TEXT.test(field) || field.startsWith("choiceLabels."))
			return "data";
		if (CARD_METADATA.test(field)) return "metadata";
	}
	if (!REVIEW.test(name)) return;
	if (shape.startsWith("fields.")) {
		const field = shape.slice("fields.".length);
		if (CHECKPOINT.some((pattern) => pattern.test(field))) return "checkpoint";
	}
}

export function forestSource(name, path, key, child, context) {
	if (name.startsWith("deck-") && path === "") {
		const page = context.forest?.pages.get(child?.id);
		if (page)
			return {
				choiceLabels: context.forest.cards.get(child.id)?.choiceLabels,
				page: {
					prompt: { ask: page.prompt?.ask, clue: page.prompt?.clue },
					soupNames: page.thread?.map(({ card }) =>
						context.forest.serviceNames?.get(card.service),
					),
					answer: page.answer.text,
					wrong: page.wrong_choices.map((choice) => choice.text),
					explanation: page.explanation,
					quote: page.quote?.text,
					service: page.service.name,
					shortService: (page.service.short_name ?? page.service.name).replace(
						/^(?:AWS|Amazon) /,
						"",
					),
				},
			};
	}
	if (name === "table" && path === "words") {
		const word = context.word?.(key);
		if (word !== undefined) {
			const marked = key.startsWith(WEB_SEARCH_ROUTE)
				? word
				: pseudoLocale(word, "", true, "cloudforest");
			return typeof marked === "string" ? { one: marked } : marked;
		}
	}
}

export function forestMarkup(name, path, text) {
	const slots = name === "end" && DRAWING_SLOTS.get(path);
	return slots
		? text.replace(/\{\{(\w+)\}\}/g, (match, slot) =>
				slots.includes(slot) ? " " : match,
			)
		: text;
}
