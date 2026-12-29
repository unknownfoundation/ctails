import assert from "node:assert/strict";
import { it } from "node:test";
import {
	forest,
	ruleBook,
} from "../../../src/cloudforest/build/content/page-data.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { finalEnginePosition } from "../../browser/cloudforest/support/play-and-keep.mjs";
import { storeFixture } from "../../fixtures/cloudforest/table-fixtures.mjs";
import { part, views } from "../../support/cloudforest/built-board.mjs";

const registerOpensLadderCollectQuestionsChoicesCases = ({
	viewMarkup,
	draw,
	tableFor,
	cards,
	caseClassChoiceItemPattern,
	caseChooseSpanButtonPattern,
	caseDisabledAriaTrueSpanPattern,
	casePickOneThenConfirmPattern,
	caseClassPattern,
	buildFullAnswerHistory,
	mountBoard,
	caseIdQuestionHeadingPattern,
	areas,
	press,
}) => {
	it("opens Ladder and Collect questions with choices and Choose, the setup's word, and without the removed lines", () => {
		for (const game of [ladder, collect]) {
			const group = part(`review-${game.id}`);
			const indices =
				group.positions[`game=${game.id}&screen=table&state=question`];
			const table = Object.fromEntries(
				Object.entries(indices).map(([key, index]) => [
					key,
					group.fields[key][index],
				]),
			);
			const question = viewMarkup(
				draw({ table, engine: tableFor(game, cards), deck: cards }),
			);
			assert.match(question, caseClassChoiceItemPattern);
			assert.match(question, caseChooseSpanButtonPattern);
			assert.match(question, caseDisabledAriaTrueSpanPattern);
			assert.doesNotMatch(question, casePickOneThenConfirmPattern);
			if (game === collect) assert.doesNotMatch(question, caseClassPattern);
		}
	});
	it("the delegated Ladder hand control opens the chosen question immediately", async () => {
		const store = storeFixture();
		const history = buildFullAnswerHistory(store);
		const session = mountBoard({
			game: ladder,
			way: "pick",
			store,
			history,
			now: () => 0,
		});
		await session.start();
		const { table } = session;
		const id = table.zones[`hand:${table.turnSeat}`][0];
		await session.clickHand();
		assert.equal(session.table.question?.placeId, id);
		assert.match(session.html, caseIdQuestionHeadingPattern);
		assert.match(session.html, caseChooseSpanButtonPattern);
	});

	it("replays the last move of a saved game whose clock stopped at the checkpoint", () => {
		const engine = tableFor(flash, cards);
		const draft = {
			game: "flash",
			seats: [{ id: "1", slots: [0], animals: ["fox"] }],
			way: "aloud",
			length: { unit: "cards", value: 20 },
			answerSeconds: ruleBook.shared.timer.chosen,
			areas,
		};
		let { table } = engine.start(draft, {
			seed: 17,
			tableId: "replay",
			now: 0,
		});
		while (!table.report) {
			const action = press(engine.listLegalActions(table), table);
			const before = table;
			({ table } = engine.applyTableAction(table, {
				...action,
				tableId: table.tableId,
				revision: table.revision,
				now: 1,
			}));
			assert.notEqual(table, before, "each played move advances the table");
			if (table.report) {
				const held = { ...before, runningSince: null };
				assert.deepEqual(
					finalEnginePosition(held, action).report.places,
					table.report.places,
				);
			}
		}
	});
};

const registerCollectNamesCardAsksServiceCases = ({
	tableFor,
	cards,
	draw,
	serviceName,
	caseHiddenPattern,
	collectServices,
	word,
	caseDataCaptionServicePattern,
	casePickedWhyDoesCorrectPattern,
	caseAnswerWhichClueConfirmsPattern,
	caseWhichClueSupportsAnswerPattern,
}) => {
	it("Collect names the card it asks, by its service and how hard it asks, and its icon face by the service", () => {
		const { fields, positions } = part("review-collect");
		const table = Object.fromEntries(
			Object.entries(positions["game=collect&screen=table&state=question"]).map(
				([key, index]) => [key, fields[key][index]],
			),
		);
		const engine = tableFor(collect, cards);
		const view = draw({ table, engine, deck: cards });
		const asked = table.cardPlaces[table.question.placeId];
		assert.match(
			view.question.header,
			new RegExp(views.escape(serviceName(asked.service))),
		);
		assert.doesNotMatch(view.question.header, caseHiddenPattern);
		const place = Object.values(table.cardPlaces).find(
			(targetPlace) => targetPlace.service,
		);
		const face = views.renderCollectFace(place, {
			service: collectServices.get(place.service),
			formatWord: word,
			formatSuitWord: (suit) => `suit.${suit}`,
			escape: views.escape,
		});
		assert.match(face, caseDataCaptionServicePattern);
		assert.match(
			face,
			new RegExp(
				`aria-label="[^"]*${views.escape(serviceName(place.service))}`,
			),
		);
	});

	it("offers a question only after a picked or spoken verdict", () => {
		const { fields, positions } = part("review-last-card");
		const engine = tableFor(lastCardGame, cards);
		for (const [state, place] of [
			["game=last-card&screen=table&state=question", null],
			["answers=aloud&game=last-card&screen=table&state=answer-shown", null],
			["game=last-card&screen=table&state=wrong", "wrong"],
			["game=last-card&screen=table&state=right", "right"],
			["answers=aloud&game=last-card&screen=table&state=right", "spoken"],
		]) {
			const table = Object.fromEntries(
				Object.entries(positions[state]).map(([key, index]) => [
					key,
					fields[key][index],
				]),
			);
			const html = draw({ table, engine, deck: cards }).question.body;
			const links = [...listMarkupNodes(parseHtml(html))].filter(
				(node) =>
					node.name === "a" &&
					Object.hasOwn(node.attributes, "data-web-search"),
			);
			assert.equal(links.length, Number(place !== null), state);
			if (!place) continue;
			assert.equal(links[0].attributes["data-web-search"], "answer");
			const question = new URL(links[0].attributes.href).searchParams.get("q");
			const card = cards.find(
				(targetCard) => targetCard.id === table.question.id,
			);
			assert.ok(question.includes(card.page.prompt.ask), state);
			const follows = {
				wrong: new RegExp(casePickedWhyDoesCorrectPattern),
				right: new RegExp(caseAnswerWhichClueConfirmsPattern),
				spoken: new RegExp(caseWhichClueSupportsAnswerPattern),
			};
			assert.match(question, follows[place]);
		}
	});
};

const registerLaysFlashPlaceCardGameCases = ({
	tableFor,
	cards,
	draw,
	controls,
	caseFlashBoardCards,
	caseFlashWorth,
	caseFlashAreaPointsUnitPattern,
}) => {
	it("lays every Flash place as the card every game plays with, worth what the engine says, and turns an asked card in its place", () => {
		const { fields, positions } = part("review-flash");
		const load = (query) =>
			Object.fromEntries(
				Object.entries(positions[query]).map(([key, index]) => [
					key,
					fields[key][index],
				]),
			);
		const opening = load("game=flash&screen=table&state=your-turn"),
			settled = load("game=flash&screen=table&seats=1&state=right");
		const engine = tableFor(flash, cards);
		const view = draw({ table: opening, engine, deck: cards });
		const renderedPlaces = (html) =>
			[...listMarkupNodes(parseHtml(html))].filter(
				(node) => node.name === "li",
			);
		const readCardOf = (place) =>
			[...listMarkupNodes(place)].find((node) =>
				node.attributes?.class?.split(" ").includes("card"),
			);
		const textIn = (node) =>
			[...listMarkupNodes(node)]
				.filter((child) => child.type === "text")
				.map((child) => child.text)
				.join("");
		assert.equal(controls(view.html).length, caseFlashBoardCards);
		assert.equal(renderedPlaces(view.html).length, caseFlashBoardCards);
		for (const [index, place] of renderedPlaces(view.html).entries()) {
			const record = cards.find(
				(cardRecord) => cardRecord.id === opening.flash.questions[index],
			);
			const face = readCardOf(place);
			assert.equal(place.attributes["data-record-id"], record.id);
			assert.equal(face?.attributes["data-id"], undefined);
			const corner = [...listMarkupNodes(face)].find(
				(node) => node.attributes?.class === "rank worth",
			);
			assert.equal(
				textIn(corner),
				String(caseFlashWorth[record.band]),
				record.id,
			);
			assert.equal(
				textIn(
					[...listMarkupNodes(face)].find(
						(node) => node.attributes?.class === "caption",
					),
				),
				forest.areaNames[record.area],
				record.id,
			);
			assert.match(
				place.children[0].attributes["aria-label"],
				new RegExp(`^${caseFlashWorth[record.band]} points, `),
				record.id,
			);
		}
		assert.doesNotMatch(view.html, caseFlashAreaPointsUnitPattern);
		assert.deepEqual(opening.flash.slots, {});
		for (const id of opening.flash.questions)
			assert.ok(
				!view.html.includes(
					views.escape(cards.find((card) => card.id === id).page.prompt.ask),
				),
			);
		const after = draw({ table: settled, engine, deck: cards });
		const spent = renderedPlaces(after.html).filter(
			(place) => "data-answered" in place.attributes,
		);
		assert.deepEqual(
			renderedPlaces(after.html).map((place) => place.attributes["data-card"]),
			renderedPlaces(view.html).map((place) => place.attributes["data-card"]),
			"the same places in the same order",
		);
		assert.equal(spent.length, 1);
		assert.equal(spent[0].attributes["data-card"], settled.question.slotId);
		assert.ok(!readCardOf(spent[0]), "an asked card shows no face");
		assert.ok(
			[...listMarkupNodes(spent[0])].some(
				(node) => node.attributes?.class === "card-back",
			),
			"an asked card lies turned",
		);
		assert.equal(
			controls(after.html).length,
			0,
			"a card on the board is pressed only while it can be picked",
		);
	});
};

export const registerBoardQuestionAndFlashCases = ({
	viewMarkup,
	draw,
	tableFor,
	cards,
	classChoiceItemPattern: caseClassChoiceItemPattern,
	chooseSpanButtonPattern: caseChooseSpanButtonPattern,
	disabledAriaTrueSpanPattern: caseDisabledAriaTrueSpanPattern,
	pickOneThenConfirmPattern: casePickOneThenConfirmPattern,
	classPattern: caseClassPattern,
	buildFullAnswerHistory,
	mountBoard,
	idQuestionHeadingPattern: caseIdQuestionHeadingPattern,
	areas,
	press,
	serviceName,
	hiddenPattern: caseHiddenPattern,
	collectServices,
	word,
	dataCaptionServicePattern: caseDataCaptionServicePattern,
	pickedWhyDoesCorrectPattern: casePickedWhyDoesCorrectPattern,
	answerWhichClueConfirmsPattern: caseAnswerWhichClueConfirmsPattern,
	whichClueSupportsAnswerPattern: caseWhichClueSupportsAnswerPattern,
	dataVoteGameGoPattern: caseDataVoteGameGoPattern,
	classAnswerLinePattern: caseClassAnswerLinePattern,
	controls,
	flashBoardCards: caseFlashBoardCards,
	flashWorth: caseFlashWorth,
	flashAreaPointsUnitPattern: caseFlashAreaPointsUnitPattern,
}) => {
	registerOpensLadderCollectQuestionsChoicesCases({
		viewMarkup,
		draw,
		tableFor,
		cards,
		caseClassChoiceItemPattern,
		caseChooseSpanButtonPattern,
		caseDisabledAriaTrueSpanPattern,
		casePickOneThenConfirmPattern,
		caseClassPattern,
		buildFullAnswerHistory,
		mountBoard,
		caseIdQuestionHeadingPattern,
		areas,
		press,
	});

	registerCollectNamesCardAsksServiceCases({
		tableFor,
		cards,
		draw,
		serviceName,
		caseHiddenPattern,
		collectServices,
		word,
		caseDataCaptionServicePattern,
		casePickedWhyDoesCorrectPattern,
		caseAnswerWhichClueConfirmsPattern,
		caseWhichClueSupportsAnswerPattern,
	});

	it("keeps twenty Flash slots in place and puts just Right and Missed in the pinned actions", () => {
		const { fields, positions } = part("review-flash");
		const table = Object.fromEntries(
			Object.entries(
				positions["game=flash&screen=table&state=answer-shown"],
			).map(([key, index]) => [key, fields[key][index]]),
		);
		const view = draw({ table, engine: tableFor(flash, cards), deck: cards });
		assert.doesNotMatch(view.question.body, caseDataVoteGameGoPattern);
		assert.match(view.question.body, caseClassAnswerLinePattern);
		assert.deepEqual(
			controls(view.question.actions).map((move) => [move.type, move.outcome]),
			[
				["mark", "wrong"],
				["mark", "right"],
			],
		);
		assert.deepEqual(
			[...listMarkupNodes(parseHtml(view.question.actions))]
				.filter((node) => node.name === "button")
				.map(readTextContent),
			["Missed", "Right"],
		);
		assert.equal(
			[...listMarkupNodes(parseHtml(view.html))].filter(
				(node) => node.name === "li",
			).length,
			20,
		);
	});

	registerLaysFlashPlaceCardGameCases({
		tableFor,
		cards,
		draw,
		controls,
		caseFlashBoardCards,
		caseFlashWorth,
		caseFlashAreaPointsUnitPattern,
	});
};
