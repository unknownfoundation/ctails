// Render the presentation entry without drawing a new prompt.
import { suitWord } from "../../../shared/suit-words.mjs";
import { gameData } from "../../../game-tables.mjs";
import { playElement } from "./question-window.mjs";
import { $, table, $$ } from "../../../board-page.mjs";
import {
	drawOwlLine,
	paintDealOwlLine,
	paintFullOwlLine,
	paintLongOwl,
	paintOwlSpeech,
	paintShortOwlLine,
	stopOwlSpeech,
} from "../views/owl-prompt.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { playSeat, playingCards } from "./table-opening.mjs";
import { cardOf } from "./card-names.mjs";
import { boardNames, readScheduledGames } from "./deferred-board-views.mjs";
import { tableScene } from "./table-painting.mjs";
import {
	LAST_CARD_JOKER,
	questionCardEffect,
} from "../engine/games/last-card-effect.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";

let spokenPrompt;
// a whole owl line with the seat's portrait where its name stands in the words, so every line shows the seat the same way: by its animal
export function owlLineParts(t, prompt, fields, actor) {
	const template = owlTemplate(prompt, fields);
	return drawOwlLine(playElement, template, fields, {
		name: () => readSpeakingAnimal(t, actor),
		answerer: () => readSpeakingAnimal(t, t.question?.seats[0] ?? actor),
	});
}
export function paintTableOwl(t, actions, action) {
	const { prompt, fields, suit, actor, joker } = projectOwlPrompt(t, actions);
	const line = owlText(prompt, fields);
	if (paintLongOwl(table, $, line))
		paintShortOwl(t, prompt, { suit, actor, joker, fields });
	if (!t.covers.length && action !== "focus" && line !== spokenPrompt) {
		spokenPrompt = line;
		showTableSpeech();
	}
}
export function showTableSpeech() {
	const speech = stopOwlSpeech(table, $);
	const duration = readMilliseconds("--table-speech-time");
	const hold = 1 - readMilliseconds("--dur-light") / duration;
	paintOwlSpeech(speech, duration, hold);
	if (soundOn) play("critter");
}
export function paintDealOwl(t) {
	const prompt = tableScene.dealOwl;
	spokenPrompt = owlText(prompt, { name: boardNames(t)[t.starter] });
	paintDealOwlLine(table, $, spokenPrompt, () =>
		owlLineParts(t, prompt, {}, t.starter),
	);
	showTableSpeech();
}

function owlTemplate(prompt, fields) {
	return gameData.shared.owlVariants[prompt.key][prompt.index].replace(
		"{detail}",
		() => fields.detail ?? "",
	);
}

function owlText(prompt, fields) {
	return owlTemplate(prompt, fields)
		.replace(/\{(\w+)\}/g, (_, key) => fields[key] ?? "")
		.trim();
}

function readSpeakingAnimal(t, actor) {
	return t.seats.find((seat) => seat.id === actor).animals[0];
}

function paintShortOwl(t, prompt, { suit, actor, joker, fields }) {
	const key = prompt.fields.shortKey;
	const namesSeat = /\{(?:name|answerer)\}/.test(owlTemplate(prompt, fields));
	const variants = namesSeat && key && gameData.owlBoardLines["table." + key];
	// a line with no short form of its own is shown whole, in the same line and with the same portrait, so every owl line reads alike
	if (!variants) {
		paintFullOwlLine(table, $, () => owlLineParts(t, prompt, fields, actor));
		return;
	}
	const [before, after] = variants[prompt.fields.shortVariant].split("{mark}");
	paintShortOwlLine(
		{ table, $, $$, playElement, cardOf },
		{
			animal: readSpeakingAnimal(t, actor),
			before,
			after,
			suit: suit && (after !== undefined || t.question) ? suit : undefined,
			suitLabel: () => word(suitWord(suit)),
			joker: joker && key === "choose" && !t.question ? joker : undefined,
			readSeat: () => playSeat(actor),
		},
	);
}

function projectOwlPrompt(t, actions) {
	const names = boardNames(t);
	const actor = tableScene.owl.fields.seat;
	const suit = t.lastCard?.followSuit;
	const card = t.question && playingCards.get(t.question.id);
	const standings = tableScene.plates[actor];
	let detail = "",
		flashScore = "",
		joker,
		rung;
	if (suit) {
		const drawnForFit = t.takenThisTurn;
		joker = actions.find(
			(a) => a.type === "play" && t.cardPlaces[a.id].kind === LAST_CARD_JOKER,
		)?.id;
		const judged = t.question?.judged && t.results.at(-1);
		const extra = [];
		const effect = t.question ? questionCardEffect(t, judged?.outcome) : null;
		if (joker) extra.push(word("owl.detail.joker"));
		if (effect?.kind === "penalty") {
			extra.push(
				word(effect.count ? "owl.detail.missDraw" : "owl.detail.noPenalty", {
					count: effect.count,
				}),
			);
		} else if (effect) {
			extra.push(
				word(
					"card.effect." + effect.kind,
					{ count: effect.count },
					effect.count,
				),
			);
		}
		if (drawnForFit)
			extra.push(
				word("owl.detail.drawnForFit", { count: drawnForFit }, drawnForFit),
			);
		detail = [
			word("owl.detail.suit", { suit: word(suitWord(suit)) }),
			...extra,
		].join(" ");
	}
	if (t.game === GAME.ladder) {
		rung = word("owl.detail.rung", { count: standings.keys[0] });
		const result = t.question?.judged ? t.results.at(-1) : null;
		if (result) {
			const count = Math.abs(result.delta);
			const key = result.delta > 0 ? "up" : result.delta < 0 ? "down" : "stay";
			detail = word("ladder.verdict." + key, { count, rung }, count);
		} else if (t.question) {
			const count = readScheduledGames().ladderWeight(
				t.cardPlaces[t.question.placeId],
				t.rules.game,
			);
			detail = word("ladder.stakes", { count, rung }, count);
		} else if (tableScene.owl.key === "choose") {
			const cardId = tableScene.owl.fields.focusedCard;
			const choice = actions.find(
				(action) => action.type === "play" && action.id === cardId,
			);
			const count = t.takenThisTurn;
			let movement = "";
			if (choice) {
				const weight = readScheduledGames().ladderWeight(
					t.cardPlaces[choice.id],
					t.rules.game,
				);
				movement = word("ladder.stakes", { count: weight, rung }, weight);
			}
			const receipt = count ? word("ladder.drawReceipt", { count }, count) : "";
			detail = [word("ladder.choose", { detail: movement }), receipt]
				.filter(Boolean)
				.join(" ");
		}
	}
	if (t.game === GAME.flash && card) {
		const result = t.question.judged ? t.results.at(-1) : null;
		if (result)
			flashScore = word("owl.detail.flashScore", {
				change: result.delta > 0 ? "+" + result.delta : result.delta,
			});
		else
			detail = word("owl.detail.points", {
				count: readScheduledGames().flashPoints(card, t.rules.game),
			});
	}
	if (t.game === GAME.collect && t.phase === "ready")
		detail = word("owl.detail.source");
	const prompt = tableScene.owl;
	const fields = {
		name: names[actor],
		answerer: names[t.question?.seats[0] ?? actor],
		detail,
		flashScore,
	};
	return { prompt, fields, suit, actor, joker };
}
