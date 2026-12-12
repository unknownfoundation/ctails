// Render the presentation entry without drawing a new prompt.
import { suitWord } from "../../../shared/suit-words.mjs";
import { gameData } from "../../../game-tables.mjs";
import { playElement } from "./question-window.mjs";
import { $, table, $$ } from "../../../board-page.mjs";
import {
	SHORT_OWL_LINE,
	HAND_CARD_ITEM,
} from "../../../consts/table-markup.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { playSeat, playingCards } from "./table-opening.mjs";
import { cardOf } from "./card-names.mjs";
import { boardNames, readScheduledGames } from "./deferred-board-views.mjs";
import { tableScene } from "./table-painting.mjs";
import {
	LAST_CARD_JOKER,
	questionCardEffect,
} from "../../../engine/games/last-card-effect.mjs";
import { GAME } from "../../../engine/offer.mjs";
import { readMilliseconds } from "./token-reads.mjs";
import { soundOn, play } from "./sound-cues.mjs";

const TABLE_OWL = ".owl-prompt";
let spokenPrompt;
// a whole owl line with the seat's portrait where its name stands in the words, so every line shows the seat the same way: by its animal
export function owlLineParts(t, prompt, fields, actor) {
	const template = owlTemplate(prompt, fields);
	const seats = { name: actor, answerer: t.question?.seats[0] ?? actor };
	return template.split(/(\{(?:name|answerer)\})/).flatMap((part) => {
		const slot = part.slice(1, -1);
		if (Object.hasOwn(seats, slot) && part === "{" + slot + "}") {
			const portrait = owlPortrait(t, seats[slot]);
			portrait.alt = fields[slot] ?? "";
			return [portrait];
		}
		const words = part.replace(/\{(\w+)\}/g, (_, key) => fields[key] ?? "");
		return words.trim() ? [playElement("span", "owl-words", words)] : [];
	});
}
export function paintTableOwl(t, actions, action) {
	const { prompt, fields, suit, actor, joker } = projectOwlPrompt(t, actions);
	const line = owlText(prompt, fields);
	const tablePrompt = $(TABLE_OWL, table);
	tablePrompt.textContent = line;
	if (tablePrompt.parentElement?.classList.contains("table-speech"))
		paintShortOwl(t, prompt, { suit, actor, joker, fields });
	if (!t.covers.length && action !== "focus" && line !== spokenPrompt) {
		spokenPrompt = line;
		showTableSpeech();
	}
}
export function showTableSpeech() {
	const speech = $(".table-speech", table);
	speech.getAnimations().forEach((animation) => {
		animation.cancel();
	});
	const duration = readMilliseconds("--table-speech-time");
	const hold = 1 - readMilliseconds("--dur-light") / duration;
	speech.animate(
		[{ opacity: 1 }, { opacity: 1, offset: hold }, { opacity: 0 }],
		{ duration, fill: "forwards" },
	);
	if (soundOn) play("critter");
}
export function paintDealOwl(t) {
	const prompt = tableScene.dealOwl;
	spokenPrompt = owlText(prompt, { name: boardNames(t)[t.starter] });
	$(TABLE_OWL, table).textContent = spokenPrompt;
	$(SHORT_OWL_LINE, table).replaceChildren(
		...owlLineParts(t, prompt, {}, t.starter),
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

function owlPortrait(t, actor) {
	const portrait = playElement("img", "owl-actor");
	portrait.src =
		"../shared/animals/" +
		t.seats.find((seat) => seat.id === actor).animals[0] +
		".svg";
	portrait.alt = "";
	return portrait;
}

function paintShortOwl(t, prompt, { suit, actor, joker, fields }) {
	const line = $(SHORT_OWL_LINE, table);
	const key = prompt.fields.shortKey;
	const namesSeat = /\{(?:name|answerer)\}/.test(owlTemplate(prompt, fields));
	const variants = namesSeat && key && gameData.owlBoardLines["table." + key];
	// a line with no short form of its own is shown whole, in the same line and with the same portrait, so every owl line reads alike
	if (!variants) {
		line.replaceChildren(...owlLineParts(t, prompt, fields, actor));
		return;
	}
	const [before, after] = variants[prompt.fields.shortVariant].split("{mark}");
	const seat = owlPortrait(t, actor);
	const words = playElement("span", "owl-words owl-short-words", before);
	if (suit && (after !== undefined || t.question)) {
		const sign = $(
			'.suits [data-suit="' + CSS.escape(suit) + '"] .sign',
			table,
		).cloneNode(true);
		sign.setAttribute("class", "suit-sign");
		sign.dataset.suit = suit;
		sign.removeAttribute("aria-hidden");
		sign.setAttribute("role", "img");
		sign.setAttribute("aria-label", word(suitWord(suit)));
		words.append(sign, after ?? "");
	}
	line.replaceChildren(seat, words);
	if (joker && key === "choose" && !t.question) {
		const row = $$(HAND_CARD_ITEM, playSeat(actor)).find(
			(row) => row.dataset.card === joker,
		);
		const mark = $(".art", cardOf(row)).cloneNode(true);
		mark.classList.replace("art", "owl-joker");
		line.append(mark);
	}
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
