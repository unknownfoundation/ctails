// Keep the full and short owl lines in agreement and speak a changed line only while play is uncovered.
import {
	buildOwlLineElements,
	buildOwlPortrait,
	buildTableElement,
} from "../adapters/table-elements.mjs";

import { startMotionAnimation } from "../../../../shared/motion/motion.mjs";
import {
	findElement,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { writeSoundCue } from "../../../adapters/sound-cues.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { JOKER_KIND_ID } from "../../../consts/deck-vocabulary.mjs";
import {
	ACTION_PLAY,
	EFFECT_PENALTY,
	GAME,
	PHASE_READY,
	SOUND_CRITTER,
} from "../../../consts/game-vocabulary.mjs";
import {
	OWL_PORTRAIT_SLOT_PATTERN,
	OWL_SLOT_PATTERN,
} from "../../../engine/owl-prompt.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import { readOwlSpeech } from "../adapters/critter-controls.mjs";
import { PRESENTATION_FOCUS } from "../consts/table-vocabulary.mjs";
import { formatFlashDelta } from "../engine/games/flash-points.mjs";
import { resolveLadderMovement } from "../engine/games/ladder-movement.mjs";
import { resolveQuestionCardEffect } from "../engine/games/last-card-effect.mjs";
import { readJudgedResult, readSeatAnimal } from "../engine/table-scene.mjs";
import {
	paintClearedOwlSpeech,
	paintDealOwlLine,
	paintFullOwlLine,
	paintLongOwl,
	paintOwlSpeech,
	paintShortOwlLine,
} from "../views/owl-prompt.mjs";
import { readCardOf } from "./card-names.mjs";
import { readDeferredGames } from "./deferred-board-views.mjs";
import { buildBoardNames } from "./seat-names.mjs";
import { findPlaySeat, playingCards } from "./table-opening.mjs";
import { tableScene } from "./table-painting.mjs";

let spokenPrompt;

const formatOwlTemplate = (prompt, fields) => {
	return gameData.shared.owlVariants[prompt.key][prompt.index].replace(
		"{detail}",
		() => fields.detail ?? "",
	);
};

const formatOwlText = (prompt, fields) => {
	return formatOwlTemplate(prompt, fields)
		.replace(
			new RegExp(OWL_SLOT_PATTERN.source, OWL_SLOT_PATTERN.flags),
			(_match, key) => fields[key] ?? "",
		)
		.trim();
};

const buildLastCardOwlDetail = (tablePosition, actions, suit) => {
	const drawnForFit = tablePosition.takenThisTurn;
	const joker = actions.find(
		(action) =>
			action.type === ACTION_PLAY &&
			tablePosition.cardPlaces[action.id].kind === JOKER_KIND_ID,
	)?.id;
	const verdict = readJudgedResult(tablePosition);
	const extra = [];
	const effect = tablePosition.question
		? resolveQuestionCardEffect(tablePosition, verdict?.outcome)
		: null;
	if (joker) extra.push(formatWord("owl.detail.joker"));
	if (effect?.kind === EFFECT_PENALTY) {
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
	return { joker, detail, count: effect?.count };
};

const buildLadderOwlDetail = (tablePosition, actions, standings) => {
	let detail = "";
	const rung = formatWord("owl.detail.rung", { count: standings.keys[0] });
	const result = readJudgedResult(tablePosition);
	if (result) {
		const count = Math.abs(result.delta);
		const key = resolveLadderMovement(result.delta);
		detail = formatWord(`ladder.verdict.${key}`, { count, rung }, count);
	} else if (tablePosition.question) {
		const count = readDeferredGames().ladderWeight(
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
			const weight = readDeferredGames().ladderWeight(
				tablePosition.cardPlaces[choice.id],
				tablePosition.rules.game,
			);
			movement = formatWord("ladder.stakes", { count: weight, rung }, weight);
		}
		const receipt = count
			? formatWord("owl.detail.drawnForFit", { count }, count)
			: "";
		detail = [formatWord("ladder.choose", { detail: movement }), receipt]
			.filter(Boolean)
			.join(" ");
	}
	return detail;
};

const buildOwlPrompt = (tablePosition, actions) => {
	const names = buildBoardNames(tablePosition);
	const actor = tableScene.owl.fields.seat;
	const suit = tablePosition.lastCard?.followSuit;
	const card =
		tablePosition.question && playingCards.get(tablePosition.question.id);
	const standings = tableScene.plates[actor];
	let detail = "",
		flashScore = "",
		count,
		joker;
	if (suit)
		({ joker, detail, count } = buildLastCardOwlDetail(
			tablePosition,
			actions,
			suit,
		));
	if (tablePosition.game === GAME.ladder)
		detail = buildLadderOwlDetail(tablePosition, actions, standings);
	if (tablePosition.game === GAME.flash && card) {
		const result = readJudgedResult(tablePosition);
		if (result)
			flashScore = formatWord("owl.detail.flashScore", {
				change: formatFlashDelta(result.delta),
			});
		else
			detail = formatWord("owl.detail.points", {
				count: readDeferredGames().flashPoints(card, tablePosition.rules.game),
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
		count: count ?? tablePosition.owed?.[actor]?.[0]?.count,
	};
	return { prompt, fields, suit, actor, joker };
};

// a whole owl line with the seat's portrait where its name stands in the words, so every line shows the seat the same way: by its animal
export const buildOwlLineParts = ({ tablePosition, prompt, fields, actor }) => {
	const template = formatOwlTemplate(prompt, fields);
	return buildOwlLineElements({
		buildTableElement,
		template,
		fields,
		animals: {
			name: () => readSeatAnimal(tablePosition, actor),
			answerer: () =>
				readSeatAnimal(
					tablePosition,
					tablePosition.question?.seats[0] ?? actor,
				),
		},
	});
};

const applyShortOwl = (
	tablePosition,
	prompt,
	{ suit, actor, joker, fields },
) => {
	const key = prompt.fields.shortKey;
	const namesSeat = new RegExp(
		OWL_PORTRAIT_SLOT_PATTERN.source,
		OWL_PORTRAIT_SLOT_PATTERN.flags,
	).test(formatOwlTemplate(prompt, fields));
	const variants = namesSeat && key && gameData.owlBoardLines[`table.${key}`];
	// a line with no short form of its own is shown whole, in the same line and with the same portrait, so every owl line reads alike
	if (!variants) {
		paintFullOwlLine(table, findElement, () =>
			buildOwlLineParts({ tablePosition, prompt, fields, actor }),
		);
		return;
	}
	const [before, after] = variants[prompt.fields.shortVariant]
		.replace("{count}", String(fields.count))
		.split("{mark}");
	paintShortOwlLine(
		{ table, findElement, selectElements, buildTableElement, readCardOf },
		{
			portrait: buildOwlPortrait(
				buildTableElement,
				readSeatAnimal(tablePosition, actor),
			),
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
};

export const showTableSpeech = () => {
	const speech = readOwlSpeech(table, findElement);
	paintClearedOwlSpeech(speech);
	const duration = readMilliseconds("--table-speech-time");
	const hold = 1 - readMilliseconds("--dur-light") / duration;
	paintOwlSpeech({ speech, duration, hold, startMotionAnimation });
	writeSoundCue(SOUND_CRITTER);
};

export const applyTableOwl = (tablePosition, actions, action) => {
	const { prompt, fields, suit, actor, joker } = buildOwlPrompt(
		tablePosition,
		actions,
	);
	const line = formatOwlText(prompt, fields);
	if (paintLongOwl(table, findElement, line))
		applyShortOwl(tablePosition, prompt, { suit, actor, joker, fields });
	if (
		!tablePosition.covers.length &&
		action !== PRESENTATION_FOCUS &&
		line !== spokenPrompt
	) {
		spokenPrompt = line;
		showTableSpeech();
	}
};

export const applyDealOwl = (tablePosition) => {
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
};
