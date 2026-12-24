// Checks that rule values have readers and that player-facing wording uses rule values for counts.
// Products: feature rules
// Usage: [<site>] [--root=<folder>]

import { basename, dirname, join } from "node:path";
import { LAST_CARD_EFFECT_COUNT_FIELDS } from "../../../src/cloudforest/consts/deck-vocabulary.mjs";
import { GAME } from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import { buildSeatCountKey } from "../../../src/cloudforest/engine/table-seats.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { PRODUCT_FEATURES } from "../../shared/config/product-features.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { buildProductFeatureReader } from "../../shared/repository/build-product-feature-reader.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	parseLexemes,
	parseLiteralValue,
} from "../../shared/syntax/read-lexemes.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { RULE_READER, RULE_SECTIONS_FILE } from "./settings.mjs";

const FLASH_SEAT_COUNTS = [1, 2, 3, 4];

const NUMERIC_LINES = Object.freeze({
	[GAME.lastCard]: {
		wrongDrawCount: "last-card.draw",
		deckCount: "last-card.decks",
		"deckChoices[]": "last-card.decks",
		jackSkipCount: "last-card.jack",
		queenExtraCount: "last-card.queen",
		kingDrawCount: "last-card.king",
		aceReplaySeatCount: "last-card.ace",
		jokerCount: "last-card.joker",
	},
	ladder: {
		"heights[]": "ladder.height",
		base: "ladder.opening",
		deckCount: "ladder.decks",
		"deckChoices[]": "ladder.decks",
		numberWeight: "ladder.number",
		courtWeight: "ladder.court",
		aceWeight: "ladder.ace",
	},
	collect: {
		"deckChoices[]": "collect.end.decks",
		deckCount: "collect.end.decks",
		handSize: "collect.game.opening",
		defaultListEntries: "collect.game.goal",
		"listKits[].services": "collect.game.goal",
		"listKits[].simple": "collect.game.targets",
		"listKits[].middle": "collect.game.targets",
		"listKits[].hard": "collect.game.targets",
		entryCopies: "collect.game.targets",
		spareCardsPerSeat: "collect.game.targets",
		jokerCount: "collect.knowing.joker",
	},
	flash: {
		// a band's points are printed on its cards in the rules page's rows; the line that teaches them is the right answer's
		"pointsByPrintedBand.low": "flash.chooseCard",
		"pointsByPrintedBand.middle": "flash.chooseCard",
		"pointsByPrintedBand.court": "flash.chooseCard",
		"pointsByPrintedBand.ace": "flash.chooseCard",
		initialScore: "flash.chooseCard",
		hardPlacesPerBoard: "flash.board",
		...Object.fromEntries(
			FLASH_SEAT_COUNTS.flatMap((seats) => {
				const key = buildSeatCountKey(seats);
				return [
					[`boardSizeBySeats.${key}`, "flash.board"],
					[`boardCountBySeats.${key}`, "flash.board"],
				];
			}),
		),
	},
});

const JAVASCRIPT_EXTENSION = /\.m?js$/;

const RULE_RECORD_EXTENSION = /\.(?:json|mjs)$/;

const RULE_SECTIONS_HOME = "config/records/content/rule-sections.mjs";

const IDENTIFIER = /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u;

const BEFORE_EXPRESSION_TOKENS = new Set([
	"return",
	"throw",
	"yield",
	"await",
	"case",
	"typeof",
	"void",
	"delete",
	"in",
	"of",
	"instanceof",
]);

const COUNTS = [
	"one",
	"two",
	"three",
	"four",
	"five",
	"six",
	"seven",
	"eight",
	"nine",
	"ten",
	"eleven",
	"twelve",
];

const ORDINALS = [
	"first",
	"second",
	"third",
	"fourth",
	"fifth",
	"sixth",
	"seventh",
	"eighth",
	"ninth",
	"tenth",
	"eleventh",
	"twelfth",
	"thirteenth",
	"fourteenth",
	"fifteenth",
	"sixteenth",
	"seventeenth",
	"eighteenth",
	"nineteenth",
	"twentieth",
	"thirtieth",
	"fortieth",
	"fiftieth",
	"sixtieth",
	"seventieth",
	"eightieth",
	"ninetieth",
	"hundredth",
	"thousandth",
];

// These phrases use count words independently of a configured rule.
const NON_RULE_PATTERNS = [
	"two against two",
	"picks one", // one of the open cards, a pronoun
	"of one service", // a set is made of a single service or group
	"one answer a turn", // a turn is one answer, in every game
];

const SLOT = /\{\w+\}/g;

const FIGURE = /\d/;

const RULE_INPUT =
	/config\/quiz-rules|quiz-rules\.json|config\/rules|['"]config['"]\s*,\s*['"]rules['"]|['"]rules['"]\s*,\s*[^)]*\.json/;

const RULE_COUNT_KEY = /^rules\.count[A-Z]/;

const readCode = (text) =>
	text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:'"`\\])\/\/.*$/gm, "$1");

const listIndexedProperties = (children, properties) => {
	const [key, index] = children;
	if (children.length === 1 && key.kind === "text" && !key.slots.length)
		properties.add(parseLiteralValue(key.value));
	// Last card effects read their rules through the vocabulary’s computed field names.
	if (
		children.length === 2 &&
		key.kind === "code" &&
		key.value === "LAST_CARD_EFFECT_COUNT_FIELDS" &&
		index.kind === "group" &&
		index.value === "["
	)
		for (const field of Object.values(LAST_CARD_EFFECT_COUNT_FIELDS))
			properties.add(field);
};

const listProperties = (tokens, properties) => {
	for (const [index, token] of tokens.entries()) {
		const previous = tokens[index - 1];
		const afterDot =
			previous?.kind === "code" &&
			(previous.value === "." || previous.value === "?.");
		if (afterDot && token.kind === "code" && IDENTIFIER.test(token.value))
			properties.add(token.value);
		if (token.kind === "group") {
			const afterReceiver =
				(previous?.kind === "group" &&
					(previous.value === "(" || previous.value === "[")) ||
				(previous?.kind === "code" &&
					IDENTIFIER.test(previous.value) &&
					!BEFORE_EXPRESSION_TOKENS.has(previous.value));
			if (token.value === "[" && (afterDot || afterReceiver))
				listIndexedProperties(token.children, properties);
			listProperties(token.children, properties);
		}
		for (const slot of token.slots ?? [])
			listProperties(slot.tokens, properties);
	}
};

const readStrings = (value, key, acc) => {
	if (typeof value === "string") acc.push([key, value]);
	else if (value && typeof value === "object")
		for (const [field, member] of Object.entries(value))
			readStrings(member, key ? `${key}.${field}` : field, acc);

	return acc;
};

const readNumericPaths = (value, path = "") => {
	if (typeof value === "number") return [path];
	if (Array.isArray(value))
		return [
			...new Set(
				value.flatMap((entry) => readNumericPaths(entry, `${path}[]`)),
			),
		];
	if (!value || typeof value !== "object") return [];

	return Object.entries(value).flatMap(([key, entry]) =>
		readNumericPaths(entry, path ? `${path}.${key}` : key),
	);
};

const readRuleScope = (product, context, { hasFeature, findings }) => {
	const { root, hasPath, checkFiles } = context;
	const sourceFolder = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
	const quizReader = join(sourceFolder, COMMAND_PATHS.pagesQuizRulesModule);
	const hasQuizRules = hasFeature(product, "quizRules");
	const isQuiz = hasQuizRules || hasPath(quizReader);
	const hasRulesSheet = hasFeature(product, "rulesSheet");
	const rulesPath = PRODUCT_FEATURES.sourceFiles.quizRules;
	const quizPath = resolveSourceRecordPath(
		join(sourceFolder, rulesPath),
		hasPath,
	);
	const rulesFolder = isQuiz
		? dirname(quizPath)
		: join(sourceFolder, REPOSITORY_LAYOUT.configurationFolder, "rules");
	if (isQuiz && !hasQuizRules) {
		findings.push(
			`src/${product}: has ${COMMAND_PATHS.pagesQuizRulesModule} and no ${rulesPath}`,
		);
		return;
	}
	if (!hasPath(rulesFolder)) return;
	const files = isQuiz
		? [basename(quizPath)]
		: checkFiles.listSourceRecordFiles(rulesFolder);
	if (!files.length) return;
	const reader = isQuiz ? quizReader : join(sourceFolder, RULE_READER);
	if (!hasPath(reader))
		findings.push(
			`src/${product}: has ${isQuiz ? rulesPath : "config/rules/"} and no ${isQuiz ? COMMAND_PATHS.pagesQuizRulesModule : RULE_READER}`,
		);
	return { sourceFolder, rulesFolder, reader, files, hasRulesSheet };
};

const readRuleProperties = ({ sourceFolder, reader }, context, findings) => {
	const { readProductCodePaths, readFileText, resolveRelativePath } = context;
	const properties = new Set();
	for (const file of readProductCodePaths(sourceFolder, (name) =>
		JAVASCRIPT_EXTENSION.test(name),
	)) {
		const source = readFileText(file);
		if (file !== reader && RULE_INPUT.test(readCode(source))) {
			findings.push(
				`${resolveRelativePath(file)}: reads config/rules/, which ${RULE_READER} alone reads`,
			);
		}
		listProperties(parseLexemes(source), properties);
	}
	return properties;
};

const checkSectionCopies = ({ sourceFolder, product }, context, findings) => {
	const { root, listCheckFiles, resolveRelativePath } = context;
	// Separate copies of the rule sections can drift.
	for (const filePath of [
		sourceFolder,
		join(root, REPOSITORY_LAYOUT.dataFolder, product),
	].flatMap((folder) =>
		listCheckFiles(
			folder,
			(fileName) =>
				fileName === RULE_SECTIONS_FILE || fileName === "rule-sections.mjs",
		),
	)) {
		if (
			resolveRelativePath(filePath) !== `src/${product}/${RULE_SECTIONS_HOME}`
		)
			findings.push(
				`${resolveRelativePath(filePath)}: a second file of ${RULE_SECTIONS_FILE}; its one home is src/${product}/${RULE_SECTIONS_HOME}`,
			);
	}
};

const checkConfiguredGames = (
	{ sourceFolder, product, files },
	context,
	findings,
) => {
	const { hasPath, readFileText } = context;
	const siteSettingsPath = resolveSourceRecordPath(
		join(
			sourceFolder,
			REPOSITORY_LAYOUT.configurationFolder,
			COMMAND_PATHS.siteFile,
		),
		hasPath,
	);
	const games = hasPath(siteSettingsPath)
		? readSourceRecord(readFileText(siteSettingsPath)).games
		: undefined;
	if (games) {
		const configuredGames = files.map((fileName) =>
			fileName.replace(RULE_RECORD_EXTENSION, ""),
		);
		for (const game of games)
			if (!configuredGames.includes(game))
				findings.push(
					`src/${product}: the game "${game}" has no config/rules/${game}.mjs`,
				);
		for (const game of configuredGames)
			if (!games.includes(game))
				findings.push(
					`src/${product}/config/rules/${game}.mjs: no game of config/site.mjs`,
				);
	}
	return games;
};

const checkRuleWords = (
	{ wordPath, locale },
	resolveRelativePath,
	findings,
) => {
	for (const [key, value] of readStrings(locale, "rules", [])) {
		if (RULE_COUNT_KEY.test(key)) continue;
		const bare = value.replace(SLOT, ""),
			plain = NON_RULE_PATTERNS.reduce(
				(text, pattern) => text.replace(new RegExp(pattern, "gi"), ""),
				bare,
			);
		if (FIGURE.test(bare))
			findings.push(
				`${resolveRelativePath(wordPath)}: ${key} holds a figure; a rule's value is a slot`,
			);
		const count = [...COUNTS, ...ORDINALS].find((countWord) =>
			new RegExp(`\\b${countWord}\\b`, "i").test(plain),
		);
		if (count)
			findings.push(
				`${resolveRelativePath(wordPath)}: ${key} spells "${count}"; a rule's value is a slot`,
			);
	}
};

export const buildNumericRuleLine = (game, path) => {
	if (!Object.hasOwn(NUMERIC_LINES, game)) return null;
	const lines = NUMERIC_LINES[game];
	return Object.hasOwn(lines, path) ? lines[path] : null;
};

const checkRuleRecords = (
	{ files, hasRulesSheet, rulesFolder, locale, properties },
	{ readFileText, resolveRelativePath },
	findings,
) => {
	let keysRead = 0;
	for (const ruleFile of files) {
		const rule = readSourceRecord(readFileText(join(rulesFolder, ruleFile)));
		if (hasRulesSheet)
			for (const key of readNumericPaths(rule)) {
				const line = buildNumericRuleLine(
					ruleFile.replace(RULE_RECORD_EXTENSION, ""),
					key,
				);
				if (
					!line ||
					typeof line
						.split(".")
						.reduce((entry, part) => entry?.[part], locale) !== "string"
				) {
					findings.push(
						`${resolveRelativePath(join(rulesFolder, ruleFile))}: "${key}" has no rules mapping`,
					);
				}
			}
		for (const key of Object.keys(rule)) {
			keysRead++;
			if (!properties.has(key))
				findings.push(
					`${resolveRelativePath(join(rulesFolder, ruleFile))}: "${key}" has no code consumer`,
				);
		}
	}
	return keysRead;
};

export const runRules = (context) => {
	const {
		root,
		selectedProducts,
		hasPath,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
	} = context;
	const { hasFeature } = buildProductFeatureReader(
		root,
		PRODUCT_FEATURES,
		context,
	);
	const findings = [];
	let filesRead = 0;
	let keysRead = 0;
	for (const product of selectedProducts) {
		const scope = readRuleScope(product, context, { hasFeature, findings });
		if (!scope) continue;
		const { sourceFolder } = scope;
		const properties = readRuleProperties(scope, context, findings);
		const wordFolder = join(sourceFolder, REPOSITORY_LAYOUT.localeFolder);
		const wordPath = [
			join(wordFolder, COMMAND_PATHS.rulesLocaleFile),
			join(wordFolder, COMMAND_PATHS.rulesFile),
		].find(hasPath);
		const locale = wordPath ? readSourceRecord(readFileText(wordPath)) : {};
		filesRead += scope.files.length;
		keysRead += checkRuleRecords(
			{ ...scope, locale, properties },
			context,
			findings,
		);
		checkSectionCopies({ ...scope, product }, context, findings);
		checkConfiguredGames({ ...scope, product }, context, findings);
		if (wordPath)
			checkRuleWords({ wordPath, locale }, resolveRelativePath, findings);
	}

	return buildCheckReport("rules", findings, [
		[keysRead, "rule keys", "no app holds a config/rules/ file with a key"],
		[filesRead, "rules files"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runRules(context));
}
