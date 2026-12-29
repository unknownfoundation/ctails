// Product specimens draw the site's own views with a small, fixed selection of prepared records.

import { renderDrawing as balloonDrawing } from "../../../src/cloudballoon/build/content/drawings.mjs";
import {
	formatWord as balloonWord,
	renderLabelledWord as renderBalloonLabel,
	renderWord as renderBalloonWord,
	renderCountedWord,
} from "../../../src/cloudballoon/build/content/locales.mjs";
import { reviewQuestions } from "../../../src/cloudballoon/build/content/read-catalogue.mjs";
import { renderReadingQuestion } from "../../../src/cloudballoon/build/templates/feature-markup.mjs";
import { renderSmallMasthead } from "../../../src/cloudballoon/build/templates/flight/masthead.mjs";
import { renderSky } from "../../../src/cloudballoon/build/templates/flight/sky.mjs";
import { renderEndReport } from "../../../src/cloudballoon/build/templates/quiz/end-report.mjs";
import { renderSetupOptions } from "../../../src/cloudballoon/features/quiz/views/setup-options.mjs";
import {
	renderDrawing as forestDrawing,
	renderDrawingUse,
} from "../../../src/cloudforest/build/content/drawings.mjs";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import {
	readGameCatalogue,
	readQuestionWords,
	readRulesMarkup,
	readSetupMarkup,
	readTableMarkup,
} from "../../../src/cloudforest/build/templates/markup-inputs.mjs";
import { GAME } from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import { renderGameCards } from "../../../src/cloudforest/features/rules/views/game-cards.mjs";
import {
	renderCollectCardFace,
	renderPlayFace,
	renderRulePicture,
} from "../../../src/cloudforest/features/rules/views/rule-pictures.mjs";
import { renderRulesReading } from "../../../src/cloudforest/features/rules/views/rules.mjs";
import { renderGameCatalogueRow } from "../../../src/cloudforest/features/setup/views/game-choice.mjs";
import { renderTableSetup } from "../../../src/cloudforest/features/setup/views/table-setup.mjs";
import { buildTableBoardView } from "../../../src/cloudforest/features/table/managers/board-presentation.mjs";
import { renderSuitChoice } from "../../../src/cloudforest/features/table/views/pile.mjs";
import {
	renderQuestionWindow,
	renderTimeBar,
} from "../../../src/cloudforest/features/table/views/question.mjs";
import {
	renderTableBoard,
	renderTableCover,
} from "../../../src/cloudforest/features/table/views/table.mjs";
import {
	areas,
	groupById,
	homeArea,
	uncoveredEntries,
} from "../../../src/cloudsoup/build/content/read-reference.mjs";
import { homePage } from "../../../src/cloudsoup/build/paths.mjs";
import { buildUncoveredService } from "../../../src/cloudsoup/features/search/search.mjs";
import {
	readPageInputs as readSoupInputs,
	reference,
	search,
} from "../../../src/cloudsoup/build/templates/presentation.mjs";
import { renderDrawing as sunsetDrawing } from "../../../src/cloudsunset/build/content/drawings.mjs";
import { checkedDay } from "../../../src/cloudsunset/build/content/read-register.mjs";
import { buildRegisterModel } from "../../../src/cloudsunset/build/content/register-model.mjs";
import {
	buildRegisterPagePresentation,
	registerRenderers,
} from "../../../src/cloudsunset/build/content/register-presentation.mjs";
import { renderMonthYear } from "../../../src/cloudsunset/build/templates/date-text.mjs";
import { renderRows } from "../../../src/cloudsunset/build/templates/render-entry-rows.mjs";
import { renderDateDial } from "../../../src/cloudsunset/features/register/views/date-dial.mjs";
import {
	renderQuarters,
	renderYears,
} from "../../../src/cloudsunset/features/register/views/entry-groups.mjs";
import { renderNextToGo } from "../../../src/cloudsunset/features/register/views/next-to-go.mjs";
import {
	renderSoonKey,
	renderTiles,
} from "../../../src/cloudsunset/features/register/views/period-tiles.mjs";
import { renderSearch } from "../../../src/cloudsunset/features/register/views/search.mjs";
import { renderShutDownLine } from "../../../src/cloudsunset/features/register/views/shut-down-line.mjs";
import { renderTimeRuler } from "../../../src/cloudsunset/features/register/views/time-ruler.mjs";
import { renderSkyScene } from "../../../src/cloudsunset/features/scene/views/sky.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { PRODUCT_SPECIMEN_INPUTS } from "./settings.mjs";

const LOGOS = "src/shared/assets/logos";

const NORMAL = "Normal";

const UNCOVERED_SERVICES = /(<ul class="no-cards"[^>]*>)<\/ul>/;

const HIDDEN_SETUP = /(<dialog\b[^>]+) hidden>/;

const EMPTY_SUIT_HEADING = /(<h2[^>]+)><\/h2>/;

const HIDDEN_PORTRAIT_CHOICES =
	/(<div[^>]*class="portrait-choices"[^>]+) hidden>/;

const renderOpenMarkup = (markup) =>
	markup.replace(/(<(?:dialog|div|details)\b[^>]*?) hidden(?=[ >])/g, "$1");

const renderFocusedMarkup = (markup, name) =>
	markup.replace(
		new RegExp(`class="(?=${name}\\b)`, "g"),
		'class="specimen-focus is-focus ',
	);

const buildProductRow = ({ name, group, markup, ...options }) => ({
	name,
	group,
	files: [],
	height: PRODUCT_SPECIMEN_INPUTS.frameHeight,
	scroll: true,
	states: [{ name: NORMAL, markup }],
	...options,
});

const buildSoupRows = () => {
	readSoupInputs();
	const group = homeArea.groups[0];
	const overview = reference.renderOverview(
		{
			...homeArea,
			groups: [
				{
					...group,
					services: group.services.slice(
						0,
						PRODUCT_SPECIMEN_INPUTS.serviceCount,
					),
				},
			],
		},
		homePage,
	);
	const area =
		areas.find((entry) => entry.groups.some((candidate) => candidate.table)) ??
		homeArea;
	const cardGroup =
		area.groups.find((candidate) => candidate.table) ?? area.groups[0];
	const card = cardGroup.services[0];
	const cardMarkup = reference.renderServiceCard({
		service: card,
		area,
		path: homePage,
		group: groupById.get(card.group),
	});
	const searchMarkup = renderOpenMarkup(
		search.renderSearchBlock(homePage, homeArea),
	);
	const uncovered = uncoveredEntries[0]
		? search.renderUncoveredService(buildUncoveredService(uncoveredEntries[0]))
		: "";
	const side = reference.renderSideColumn(
		{ at: homePage, area: homeArea, card: null },
		"",
	);
	return [
		buildProductRow({
			name: "Area overview",
			group: "Cards and plates",
			markup: overview,
			states: [
				{ name: NORMAL, markup: overview },
				{
					name: "Focus",
					markup: renderFocusedMarkup(overview, "overview-service-link"),
				},
			],
		}),
		buildProductRow({
			name: "Service card and comparison",
			group: "Cards and plates",
			markup: cardMarkup,
			states: [
				{ name: NORMAL, markup: cardMarkup },
				{
					name: "Focus",
					markup: cardMarkup
						.replace(
							/<a data-kind=/g,
							'<a class="specimen-focus is-focus" aria-current="true" data-kind=',
						)
						.replace(
							/class="source-list-link"/g,
							'class="source-list-link specimen-focus"',
						),
				},
			],
		}),
		buildProductRow({
			name: "Reference side column",
			group: "Controls",
			markup: side,
			states: [
				{ name: NORMAL, markup: side },
				{ name: "Focus", markup: renderFocusedMarkup(side, "go") },
			],
		}),
		buildProductRow({
			name: "Reference search",
			group: "Controls",
			markup: searchMarkup,
			states: [
				{ name: NORMAL, markup: searchMarkup },
				{ name: "Focus", markup: renderFocusedMarkup(searchMarkup, "field") },
				{
					name: "Empty and uncovered",
					markup: searchMarkup.replace(
						UNCOVERED_SERVICES,
						`$1${uncovered}</ul>`,
					),
				},
			],
		}),
	];
};

const buildBalloonRows = (logo) => {
	const sky = renderSky(balloonDrawing);
	const options = renderSetupOptions(
		"size",
		PRODUCT_SPECIMEN_INPUTS.balloonOptions,
		balloonWord,
	);
	const question =
		'<ol class="questions">' +
		renderReadingQuestion(reviewQuestions[0], 0)
			.replace(
				'class="timer-figure"></span>',
				'class="timer-figure">1:15</span>',
			)
			.replace(
				'class="bar" aria-hidden="true"',
				'class="bar" aria-hidden="true" style="--left:0.35"',
			) +
		"</ol>";
	return [
		buildProductRow({
			name: "Flight flag and aerostat",
			group: "Scenes",
			markup: sky,
		}),
		buildProductRow({
			name: "Quiz question and timer",
			group: "Cards and plates",
			markup: question,
		}),
		buildProductRow({
			name: "Quiz length options",
			group: "Controls",
			markup: `<div class="length-choices">${options}</div>`,
			states: [
				{
					name: NORMAL,
					markup: `<div class="length-choices">${options}</div>`,
				},
				{
					name: "Focus",
					markup: `<div class="length-choices">${options.replace('<input type="radio"', '<input class="specimen-focus" type="radio"')}</div>`,
				},
			],
		}),
		buildProductRow({
			name: "Summit card",
			group: "Cards and plates",
			markup: renderEndReport({
				...PRODUCT_SPECIMEN_INPUTS.balloonReport,
				renderMasthead: () =>
					renderSmallMasthead({
						logoAddress: logo,
						renderWord: renderBalloonWord,
					}),
				renderLabelledWord: renderBalloonLabel,
				renderCountedWord,
			}),
			attributes: 'data-state="summit"',
		}),
	];
};

const buildForestWindowRows = (table, sprite) => {
	const setup =
		sprite + renderTableSetup(readSetupMarkup()).replace(HIDDEN_SETUP, "$1>");
	const question = renderOpenMarkup(renderQuestionWindow())
		.replace(
			'<div class="question-timer"></div>',
			`<div class="question-timer">${renderTimeBar(ruleBook.shared.timer, readQuestionWords())}</div>`,
		)
		.replace(
			'tabindex="-1"></h2>',
			'tabindex="-1">Which service stores objects?</h2>',
		);
	const verdict = buildTableBoardView({
		table: {},
		actions: [],
		cards: new Map(),
		names: {},
		formatWord: table.renderWord,
		escape: formatHtmlText,
		render: ({ stamp }) => stamp("right"),
	});
	const pause =
		sprite +
		'<section class="table" data-pause-window>' +
		renderTableCover(table)
			.replace(
				'class="pause-bubble" role="status"></p>',
				'class="pause-bubble" role="status">Ready when you are.</p>',
			)
			.replace(
				'class="game-elapsed"></time>',
				'class="game-elapsed">1:15</time>',
			) +
		"</section>";
	const suit =
		sprite +
		'<section class="table" data-game="last-card" data-state="suit" data-cover="">' +
		renderSuitChoice(table)
			.replace(
				'class="dialog-sheet name-suit"',
				'class="dialog-sheet name-suit" data-window-open',
			)
			.replace(EMPTY_SUIT_HEADING, "$1>Name a suit</h2>") +
		"</section>";
	return [
		buildProductRow({
			name: "Table setup",
			group: "Windows and sheets",
			markup: setup,
			behavior: "modal",
			states: [
				{ name: "Players", markup: setup },
				{
					name: "Player focus",
					markup: renderFocusedMarkup(setup, "name-field"),
				},
				{
					name: "Play settings",
					markup: setup.replace('data-page="1"', 'data-page="2"'),
				},
				{
					name: "Chip states",
					markup: setup
						.replace('data-page="1"', 'data-page="2"')
						.replace('class="chip"', 'class="chip specimen-focus is-focus"')
						.replace(
							'class="chip" type="button"',
							'class="chip" aria-disabled="true" type="button"',
						),
				},
				{
					name: "Portrait chooser",
					markup: setup
						.replace(HIDDEN_PORTRAIT_CHOICES, "$1>")
						.replace('aria-pressed="false"', 'aria-pressed="true"')
						.replace(
							'class="portrait-option"',
							'class="portrait-option" disabled',
						),
				},
			],
		}),
		buildProductRow({
			name: "Table question",
			group: "Windows and sheets",
			markup: question,
			behavior: "modal",
			states: [
				{ name: NORMAL, markup: question },
				{
					name: "Verdict",
					markup: question.replace(
						'<div class="question-context"></div>',
						`<div class="question-context">${verdict}</div>`,
					),
				},
			],
		}),
		buildProductRow({
			name: "Suit window",
			group: "Windows and sheets",
			markup: suit,
		}),
		buildProductRow({
			name: "Pause and leave",
			group: "Windows and sheets",
			markup: pause,
			states: [
				{ name: "Pause", markup: pause },
				{ name: "Leave", markup: pause, behavior: "modal" },
			],
		}),
	];
};

const buildForestRows = () => {
	readPageInputs();
	const table = readTableMarkup(LOGOS);
	const sprite = forestDrawing("sprite");
	const board =
		sprite +
		`<section class="table" data-game="${table.game}" data-seats="${table.seatCount}" data-state="play" data-cover="" data-verdict="" data-signal="0">${renderTableBoard(table)}${renderTableCover(table)}</section>`;
	const catalogue = readGameCatalogue(LOGOS);
	const cards =
		sprite +
		'<ul class="games">' +
		catalogue.games
			.map((game) =>
				renderGameCatalogueRow(game, { ...catalogue, use: renderDrawingUse }),
			)
			.join("") +
		"</ul>";
	const rulesMarkup = readRulesMarkup();
	const rules =
		sprite +
		'<section class="rules rules-page">' +
		renderRulesReading(table.game, ruleBook, rulesMarkup) +
		"</section>";
	const pictures =
		sprite +
		'<section class="rules rules-page"><span class="rule-picture">' +
		renderRulePicture({
			markup: rulesMarkup,
			picture: "pile",
			game: GAME.lastCard,
			book: ruleBook,
		}) +
		'</span><span class="rule-picture">' +
		renderPlayFace({
			markup: rulesMarkup,
			book: ruleBook,
			suit: ruleBook.shared.deck.playSuits[0],
			rank: ruleBook.shared.deck.rankKinds.number[0],
			options: { followMark: ruleBook.shared.deck.playSuits[1] },
		}) +
		'</span><span class="rule-picture">' +
		renderRulePicture({
			markup: rulesMarkup,
			picture: "rung-bar",
			game: GAME.ladder,
			book: ruleBook,
		}) +
		'</span><span class="rule-picture">' +
		renderRulePicture({
			markup: rulesMarkup,
			picture: "list",
			game: GAME.collect,
			book: ruleBook,
		}) +
		"</span></section>";
	const collectCard =
		sprite +
		'<section class="table" data-game="collect">' +
		renderCollectCardFace({
			markup: rulesMarkup,
			suit: ruleBook.shared.deck.playSuits[0],
			rank: ruleBook.shared.deck.rankKinds.number[0],
			kind: "number",
		}) +
		"</section>";
	return [
		buildProductRow({
			name: "Table and seats",
			group: "Scenes",
			// The family sign rule reaches the table through its suit marks.
			files: ["controls/service.css"],
			markup: board,
		}),
		buildProductRow({
			name: "Game cards",
			group: "Cards and plates",
			markup: cards,
			states: [
				{ name: NORMAL, markup: cards },
				{ name: "Focus", markup: renderFocusedMarkup(cards, "game-open") },
				{
					name: "Disabled",
					markup: cards
						.replace('class="game"', 'class="game is-off"')
						.replace(
							'class="game-open" type="button"',
							'class="game-open" disabled type="button"',
						),
				},
			],
		}),
		...buildForestWindowRows(table, sprite),
		buildProductRow({
			name: "Rules card pictures",
			group: "Cards and plates",
			markup: rules,
			states: [
				{ name: NORMAL, markup: rules },
				{ name: "Rule illustrations", markup: pictures },
				{ name: "Collect card", markup: collectCard },
				{
					name: "Card rows",
					markup:
						sprite + renderGameCards(GAME.lastCard, ruleBook, rulesMarkup),
				},
			],
		}),
	];
};

const buildSunsetRows = () => {
	const presentation = buildRegisterPagePresentation(
		buildRegisterModel(checkedDay),
		checkedDay,
		LOGOS,
	);
	const sprite = sunsetDrawing("sprite");
	const dial = renderOpenMarkup(
		renderDateDial(presentation.dial, registerRenderers),
	);
	const hero =
		sprite +
		'<div class="hero"><div class="sky-background"></div>' +
		renderSkyScene(sunsetDrawing) +
		renderTimeRuler(presentation.ruler, renderMonthYear) +
		dial +
		"</div>";
	const next = renderNextToGo(
		{
			...presentation.next,
			entries: presentation.next.entries.filter(({ visible }) => visible),
		},
		registerRenderers,
	);
	const tiles =
		renderTiles({ ...presentation.tiles, words: registerRenderers }) +
		renderSoonKey(registerRenderers.renderLabelledWord);
	const quarters = presentation.quarters
		.filter((group) => group.entries.length)
		.slice(0, 1)
		.map((group) => ({
			...group,
			entries: group.entries.slice(0, PRODUCT_SPECIMEN_INPUTS.serviceCount),
		}));
	const years = presentation.ended.slice(0, 1).map((group) => ({
		...group,
		entries: group.entries.slice(0, PRODUCT_SPECIMEN_INPUTS.serviceCount),
	}));
	const entries =
		renderQuarters(quarters, renderRows, registerRenderers.renderLabelledWord) +
		renderYears(years, renderRows, registerRenderers) +
		renderOpenMarkup(renderShutDownLine()).replace(
			'class="gone-by-words"></span>',
			'class="gone-by-words">Shut down</span>',
		);
	const finder = renderOpenMarkup(renderSearch(registerRenderers));
	return [
		buildProductRow({
			name: "Date dial and time ruler",
			group: "Controls",
			markup: hero,
			attributes: `style="${presentation.style}"`,
			states: [
				{ name: NORMAL, markup: hero },
				{
					name: "Focus",
					markup: hero.replace(
						'type="range"',
						'type="range" class="specimen-focus"',
					),
				},
			],
		}),
		buildProductRow({
			name: "Next to go",
			group: "Cards and plates",
			markup: next,
		}),
		buildProductRow({ name: "Period tiles", group: "Tiles", markup: tiles }),
		buildProductRow({
			name: "Register groups and rows",
			group: "Cards and plates",
			markup: entries,
			states: [
				{ name: NORMAL, markup: entries },
				{
					name: "Open",
					markup: entries
						.replaceAll('class="row"', 'class="row is-open"')
						.replace('<details class="year"', '<details open class="year"'),
				},
				{
					name: "Pressed",
					markup: entries.replaceAll(
						"<summary",
						'<summary class="specimen-active"',
					),
				},
			],
		}),
		buildProductRow({
			name: "Register search",
			group: "Controls",
			markup: finder,
			states: [
				{ name: NORMAL, markup: finder },
				{
					name: "Focus",
					markup: finder.replace(
						'type="search"',
						'type="search" class="specimen-focus"',
					),
				},
			],
		}),
	];
};

export const buildProductSpecimens = ({ product, logo }) => {
	const builders = {
		cloudsoup: buildSoupRows,
		cloudballoon: () => buildBalloonRows(logo),
		cloudforest: buildForestRows,
		cloudsunset: buildSunsetRows,
	};
	return builders[product]().map((row) => ({ ...row, product }));
};
