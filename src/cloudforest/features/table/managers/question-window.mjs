// The panel stays mounted while the engine changes what is on the card.
import { readBoardViews } from "../adapters/board-script.mjs";
import { suitWord } from "../../../shared/suit-words.mjs";
import { pageDocument, $, table, $$ } from "../../../board-page.mjs";
import {
	playSeat,
	showCardCaptions,
	collectServices,
} from "./table-opening.mjs";
import { word, tell } from "../../../adapters/script-words.mjs";
import { nameOf } from "./seats.mjs";
import { handPress } from "../engine/hand-press.mjs";
import { play } from "../../../adapters/sound-cues.mjs";
import { cardName } from "./card-names.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	buildPlayElement,
	clearCardCaption,
	closeQuestionPanel,
	isLiftedCard,
	paintCardMarkup,
	paintLiftedCard,
	paintQuestionPanel,
	paintQuestionPortrait,
	paintQuestionScroll,
	paintQuestionTurn,
	paintTableHold,
	readLiftedCardLabel,
	readQuestionScroll,
	readTablePhase,
	showQuestionPanel,
} from "../views/question-panel.mjs";
import {
	isQuestionHidden,
	isQuestionShowing,
	readTableCover,
} from "../views/table-cover.mjs";
import {
	paintPileFaces,
	paintSuitControls,
	paintSuitHeading,
} from "../views/pile-place.mjs";
import {
	bindQuestionControls,
	findQuestionFocus,
	readQuestionHeading,
} from "../adapters/question-controls.mjs";

let focusPlay;
let focusQuiet;
let recordPointerPause;
let routeTablePress;
let lowerLiftedCards;
let sendPlay;
let readTableScene;
let boardNames;
let readSetupAreaName;

export function connectQuestionWindow({
	focusPlay: focusPlayInput,
	focusQuiet: focusQuietInput,
	recordPointerPause: recordPointerPauseInput,
	routeTablePress: routeTablePressInput,
	lowerLiftedCards: lowerLiftedCardsInput,
	sendPlay: sendPlayInput,
	readTableScene: readTableSceneInput,
	boardNames: boardNamesInput,
	readSetupAreaName: readAreaName,
}) {
	focusPlay = focusPlayInput;
	focusQuiet = focusQuietInput;
	recordPointerPause = recordPointerPauseInput;
	routeTablePress = routeTablePressInput;
	lowerLiftedCards = lowerLiftedCardsInput;
	sendPlay = sendPlayInput;
	readTableScene = readTableSceneInput;
	boardNames = boardNamesInput;
	readSetupAreaName = readAreaName;
}

export let questionWindow;
let questionTimer;
export let questionPhase;
export let questionFocus;
let questionScroll;
let coveredQuestionFocus;
export function playElement(tag, cls, text) {
	return buildPlayElement(pageDocument, tag, cls, text);
}
export function closeQuestionWindow(covered = false) {
	if (!isQuestionShowing(questionWindow)) return;
	if (covered) coveredQuestionFocus = questionFocus;
	questionScroll = readQuestionScroll(questionWindow, $);
	closeQuestionPanel(questionWindow);
	holdTable();
}
export function holdTable() {
	const questionOpen = Boolean(isQuestionShowing(questionWindow));
	const covered = Boolean(readTableCover(table));
	const choosingSuit = readTablePhase(table) === "suit";
	paintTableHold(table, $, $$, {
		questionOpen,
		held: questionOpen || covered || choosingSuit,
		suitOpen: choosingSuit && !covered,
	});
}
export function paintQuestionContents(game, view) {
	if (!isQuestionHidden(questionWindow))
		questionScroll = readQuestionScroll(questionWindow, $);
	paintQuestionPanel(questionWindow, $, game, questionTimer, view);
}
export function paintQuestionAttribution(t, actor) {
	const seat =
		t.question.seats.length === 1 ? playSeat(t.question.seats[0]) : null;
	paintQuestionPortrait(questionWindow, $, $$, seat);
	const announcement = actor
		? word("announce.turn", { name: nameOf(actor) })
		: "";
	paintQuestionTurn(questionWindow, $, announcement);
}
export function openQuestionWindow() {
	if (!isQuestionHidden(questionWindow)) return;
	showQuestionPanel(questionWindow);
	holdTable();
}
export function restoreQuestionFocus(phase, priorFocus = questionFocus) {
	const identity = coveredQuestionFocus ?? priorFocus;
	coveredQuestionFocus = null;
	const changed = questionPhase !== phase;
	questionPhase = phase;
	if (changed) questionFocus = null;
	paintQuestionScroll(questionWindow, $, changed ? 0 : questionScroll);
	const target =
		changed || identity === null
			? null
			: findQuestionFocus(questionWindow, $$, identity);
	if (target) focusPlay(target);
	else focusQuiet(readQuestionHeading(pageDocument));
}
// A touch first lifts a card so the player can read it before playing it.
export function pressTableCard(button, event, row, action) {
	const decision = handPress({
		legal: !!action,
		touch: event.pointerType === "touch",
		revealed: isLiftedCard(row),
	});
	if (decision === "ignore") return;
	lowerLiftedCards();
	if (decision === "reveal") {
		paintLiftedCard(row);
		focusQuiet(button);
		play("pick");
		tell(
			word("announce.lifted", {
				card: readLiftedCardLabel(button, $, cardName),
			}),
		);
		return;
	}
	const { type, ...fields } = action;
	return sendPlay(type, fields);
}
export function paintTableCard(container, card) {
	paintCardMarkup(container, card?.face ?? "");
	if (!showCardCaptions) clearCardCaption(container, $);
}
export function paintPhysicalCard(container, place, t, copyNumber, followMark) {
	paintCardMarkup(
		container,
		renderPhysicalCard(place, t, copyNumber, followMark),
	);
}

function renderPhysicalCard(place, t, copyNumber, followMark) {
	return place
		? readBoardViews().renderLastCardFace(
				{ ...place, caption: readTableScene().captions[place.id] },
				{
					deck: t.rules.shared.deck,
					rule: t.rules.game,
					...projectCardFace(t, place, copyNumber, followMark),
					word,
					suitWord,
					escape: formatHtmlText,
				},
			)
		: "";
}
export function readCardCopyNumbers(t) {
	return readBoardViews().numberLastCardCopies(Object.values(t.cardPlaces));
}
export function paintPile(t) {
	const { pile, followMark, controls } = readTableScene();
	const top = pile.at(-1);
	const copies = !t.collect && top && readCardCopyNumbers(t);
	paintPileFaces({ table, $, $$, playElement }, pile, top, (layer, id) => {
		const place = t.cardPlaces[id];
		if (t.collect)
			paintCardMarkup(
				layer,
				readBoardViews().collectFace(place, {
					service: collectServices.get(place.service),
					word,
					suitWord,
					escape: formatHtmlText,
				}),
			);
		else
			paintPhysicalCard(
				layer,
				place,
				t,
				copies?.get(id),
				id === top ? followMark : null,
			);
	});
	if (t.phase === "suit")
		paintSuitHeading(
			table,
			$,
			word("heap.nameSuit", { name: boardNames(t)[t.turnSeat] }),
		);
	paintSuitControls(
		table,
		$$,
		controls
			.filter(({ action }) => action.type === "nameSuit")
			.map(({ action }) => action.suit),
	);
}

export function setQuestionWindow(element, timer) {
	questionWindow = element;
	questionTimer = timer;
}
export function clearQuestionPhase() {
	questionPhase = null;
}

export function initializeQuestionWindow() {
	questionFocus = null;
	questionScroll = 0;
	coveredQuestionFocus = null;
	bindQuestionControls(pageDocument, {
		focus(identity) {
			questionFocus = identity;
		},
		pausePointer: recordPointerPause,
		press: routeTablePress,
	});
}

function projectCardFace(t, place, copyNumber, followMark) {
	return {
		copyNumber,
		followMark,
		showEffects: t.game === GAME.lastCard,
		again: t.seats.length === 2,
		areaName: showCardCaptions
			? readSetupAreaName(readTableScene().captions[place.id])
			: null,
	};
}
