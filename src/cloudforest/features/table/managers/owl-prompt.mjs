// Keep the full and short owl lines in agreement and speak a changed line only while play is uncovered.
import { JOKER_KIND_ID } from "../../../engine/deck/deck-vocabulary.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import { gameData } from "../../../game-tables.mjs";
import { buildTableElement } from "./question-window.mjs";
import { findElement, table, selectElements } from "../../../board-page.mjs";
import {
	drawOwlLine,
	paintDealOwlLine,
	paintFullOwlLine,
	paintLongOwl,
	paintOwlSpeech,
	paintShortOwlLine,
	stopOwlSpeech,
} from "../views/owl-prompt.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { findPlaySeat, playingCards } from "./table-opening.mjs";
import { readCardOf } from "./card-names.mjs";
import {
	buildBoardNames,
	readScheduledGames,
} from "./deferred-board-views.mjs";
import { tableScene } from "./table-painting.mjs";
import { resolveQuestionCardEffect } from "../engine/games/last-card-effect.mjs";
import {
	GAME,
	PHASE_READY,
	ACTION_PLAY,
} from "../../../consts/game-vocabulary.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { startMotionAnimation } from "../../../../shared/motion/motion.mjs";

const owlNameSlotPattern = /\{(?:name|answerer)\}/;

let spokenPrompt;
// a whole owl line with the seat's portrait where its name stands in the words, so every line shows the seat the same way: by its animal
export function buildOwlLineParts({ tablePosition, prompt, fields, actor }) {
	const template = formatOwlTemplate(prompt, fields);
	return drawOwlLine({
		buildTableElement,
		template,
		fields,
		animals: {
			name: () => readSpeakingAnimal(tablePosition, actor),
			answerer: () =>
				readSpeakingAnimal(
					tablePosition,
					tablePosition.question?.seats[0] ?? actor,
				),
		},
	});
}
export function paintTableOwl(tablePosition, actions, action) {
	const { prompt, fields, suit, actor, joker } = buildOwlPrompt(
		tablePosition,
		actions,
	);
	const line = formatOwlText(prompt, fields);
	if (paintLongOwl(table, findElement, line))
		paintShortOwl(tablePosition, prompt, { suit, actor, joker, fields });
	if (
		!tablePosition.covers.length &&
		action !== "focus" &&
		line !== spokenPrompt
	) {
		spokenPrompt = line;
		showTableSpeech();
	}
}
export function showTableSpeech() {
	const speech = stopOwlSpeech(table, findElement);
	const duration = readMilliseconds("--table-speech-time");
	const hold = 1 - readMilliseconds("--dur-light") / duration;
	paintOwlSpeech({ speech, duration, hold, startMotionAnimation });
	if (soundOn) play("critter");
}
export function paintDealOwl(tablePosition) {
	const prompt = tableScene.dealOwl;
	spokenPrompt = formatOwlText(prompt, {
		name: buildBoardNames(tablePosition)[tablePosition.starter],
	});
	paintDealOwlLine({
		table,
		findElement,
		spoken: spokenPrompt,
		parts: () =>
			buildOwlLineParts({
				tablePosition,
				prompt,
				fields: {},
				actor: tablePosition.starter,
			}),
	});
	showTableSpeech();
}

function formatOwlTemplate(prompt, fields) {
	return gameData.shared.owlVariants[prompt.key][prompt.index].replace(
		"{detail}",
		() => fields.detail ?? "",
	);
}

function formatOwlText(prompt, fields) {
	return formatOwlTemplate(prompt, fields)
		.replace(/\{(\w+)\}/g, (_match, key) => fields[key] ?? "")
		.trim();
}

function readSpeakingAnimal(tablePosition, actor) {
	return tablePosition.seats.find((seat) => seat.id === actor).animals[0];
}

function paintShortOwl(tablePosition, prompt, { suit, actor, joker, fields }) {
	const key = prompt.fields.shortKey;
	const namesSeat = owlNameSlotPattern.test(formatOwlTemplate(prompt, fields));
	const variants = namesSeat && key && gameData.owlBoardLines[`table.${key}`];
	// a line with no short form of its own is shown whole, in the same line and with the same portrait, so every owl line reads alike
	if (!variants) {
		paintFullOwlLine(table, findElement, () =>
			buildOwlLineParts({ tablePosition, prompt, fields, actor }),
		);
		return;
	}
	const [before, after] = variants[prompt.fields.shortVariant].split("{mark}");
	paintShortOwlLine(
		{ table, findElement, selectElements, buildTableElement, readCardOf },
		{
			animal: readSpeakingAnimal(tablePosition, actor),
			before,
			after,
			suit:
				suit && (after !== undefined || tablePosition.question)
					? suit
					: undefined,
			suitLabel: () => formatWord(formatSuitWord(suit)),
			joker:
				joker && key === "choose" && !tablePosition.question
					? joker
					: undefined,
			readSeat: () => findPlaySeat(actor),
		},
	);
}

function buildOwlPrompt(tablePosition, actions) {
	const names = buildBoardNames(tablePosition);
	const actor = tableScene.owl.fields.seat;
	const suit = tablePosition.lastCard?.followSuit;
	const card =
		tablePosition.question && playingCards.get(tablePosition.question.id);
	const standings = tableScene.plates[actor];
	let detail = "",
		flashScore = "",
		joker;
	if (suit)
		({ joker, detail } = buildLastCardOwlDetail(tablePosition, actions, suit));
	if (tablePosition.game === GAME.ladder)
		detail = buildLadderOwlDetail(tablePosition, actions, standings);
	if (tablePosition.game === GAME.flash && card) {
		const result = tablePosition.question.judged
			? tablePosition.results.at(-1)
			: null;
		if (result)
			flashScore = formatWord("owl.detail.flashScore", {
				change: result.delta > 0 ? `+${result.delta}` : result.delta,
			});
		else
			detail = formatWord("owl.detail.points", {
				count: readScheduledGames().flashPoints(card, tablePosition.rules.game),
			});
	}
	if (
		tablePosition.game === GAME.collect &&
		tablePosition.phase === PHASE_READY
	)
		detail = formatWord("owl.detail.source");
	const prompt = tableScene.owl;
	const fields = {
		name: names[actor],
		answerer: names[tablePosition.question?.seats[0] ?? actor],
		detail,
		flashScore,
	};
	return { prompt, fields, suit, actor, joker };
}

function buildLastCardOwlDetail(tablePosition, actions, suit) {
	const drawnForFit = tablePosition.takenThisTurn;
	const joker = actions.find(
		(action) =>
			action.type === ACTION_PLAY &&
			tablePosition.cardPlaces[action.id].kind === JOKER_KIND_ID,
	)?.id;
	const verdict =
		tablePosition.question?.judged && tablePosition.results.at(-1);
	const extra = [];
	const effect = tablePosition.question
		? resolveQuestionCardEffect(tablePosition, verdict?.outcome)
		: null;
	if (joker) extra.push(formatWord("owl.detail.joker"));
	if (effect?.kind === "penalty") {
		extra.push(
			formatWord(
				effect.count ? "owl.detail.missDraw" : "owl.detail.noPenalty",
				{
					count: effect.count,
				},
			),
		);
	} else if (effect) {
		extra.push(
			formatWord(
				`card.effect.${effect.kind}`,
				{ count: effect.count },
				effect.count,
			),
		);
	}
	if (drawnForFit)
		extra.push(
			formatWord("owl.detail.drawnForFit", { count: drawnForFit }, drawnForFit),
		);
	const detail = [
		formatWord("owl.detail.suit", { suit: formatWord(formatSuitWord(suit)) }),
		...extra,
	].join(" ");
	return { joker, detail };
}

function buildLadderOwlDetail(tablePosition, actions, standings) {
	let detail = "";
	const rung = formatWord("owl.detail.rung", { count: standings.keys[0] });
	const result = tablePosition.question?.judged
		? tablePosition.results.at(-1)
		: null;
	if (result) {
		const count = Math.abs(result.delta);
		let key;
		if (result.delta > 0) {
			key = "up";
		} else {
			if (result.delta < 0) {
				key = "down";
			} else {
				key = "stay";
			}
		}
		detail = formatWord(`ladder.verdict.${key}`, { count, rung }, count);
	} else if (tablePosition.question) {
		const count = readScheduledGames().ladderWeight(
			tablePosition.cardPlaces[tablePosition.question.placeId],
			tablePosition.rules.game,
		);
		detail = formatWord("ladder.stakes", { count, rung }, count);
	} else if (tableScene.owl.key === "choose") {
		const cardId = tableScene.owl.fields.focusedCard;
		const choice = actions.find(
			(action) => action.type === ACTION_PLAY && action.id === cardId,
		);
		const count = tablePosition.takenThisTurn;
		let movement = "";
		if (choice) {
			const weight = readScheduledGames().ladderWeight(
				tablePosition.cardPlaces[choice.id],
				tablePosition.rules.game,
			);
			movement = formatWord("ladder.stakes", { count: weight, rung }, weight);
		}
		const receipt = count
			? formatWord("ladder.drawReceipt", { count }, count)
			: "";
		detail = [formatWord("ladder.choose", { detail: movement }), receipt]
			.filter(Boolean)
			.join(" ");
	}
	return detail;
}
