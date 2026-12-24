// The panel stays mounted while the engine changes what is on the card.
import { readBoardViews } from "../adapters/board-script.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import {
	pageDocument,
	findElement,
	table,
	selectElements,
} from "../../../board-page.mjs";
import { findPlaySeat, showCardCaptions } from "./table-opening.mjs";
import {
	formatWord,
	writeSpokenWord,
} from "../../../adapters/script-words.mjs";
import { readNameOf } from "./seats.mjs";
import { resolveHandPress } from "../engine/hand-press.mjs";
import { play } from "../../../adapters/sound-cues.mjs";
import { formatCardName } from "./card-names.mjs";
import { GAME, PHASE_SUIT } from "../../../consts/game-vocabulary.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { buildCollectFaceMarkup } from "./collect-face-markup.mjs";
import {
	buildPlayElement,
	paintClearedCardCaption,
	hideQuestionPanel,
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
	readQuestionFocus,
	readQuestionHeading,
} from "../adapters/question-controls.mjs";

let focusPlay;
let focusQuiet;
let applyPointerPause;
let onTablePress;
let clearCardLifts;
let applyPlayIntent;
let readTableScene;
let buildBoardNames;
let readSetupAreaName;

export function bindQuestionWindow({
	focusPlay: focusPlayInput,
	focusQuiet: focusQuietInput,
	applyPointerPause: recordPointerPauseInput,
	onTablePress: routeTablePressInput,
	clearCardLifts: lowerLiftedCardsInput,
	applyPlayIntent: sendPlayInput,
	readTableScene: readTableSceneInput,
	buildBoardNames: boardNamesInput,
	readSetupAreaName: readAreaName,
}) {
	focusPlay = focusPlayInput;
	focusQuiet = focusQuietInput;
	applyPointerPause = recordPointerPauseInput;
	onTablePress = routeTablePressInput;
	clearCardLifts = lowerLiftedCardsInput;
	applyPlayIntent = sendPlayInput;
	readTableScene = readTableSceneInput;
	buildBoardNames = boardNamesInput;
	readSetupAreaName = readAreaName;
}

export let questionWindow;
let questionTimer;
export let questionPhase;
export let questionFocus;
let questionScroll;
let coveredQuestionFocus;
export function buildTableElement(tag, className, text) {
	return buildPlayElement({ page: pageDocument, tag, className, text });
}
export function hideQuestionWindow(covered = false) {
	if (!isQuestionShowing(questionWindow)) return;
	if (covered) coveredQuestionFocus = questionFocus;
	questionScroll = readQuestionScroll(questionWindow, findElement);
	hideQuestionPanel(questionWindow);
	applyTableHold();
}
export function applyTableHold() {
	const questionOpen = Boolean(isQuestionShowing(questionWindow));
	const covered = Boolean(readTableCover(table));
	const choosingSuit = readTablePhase(table) === PHASE_SUIT;
	paintTableHold({
		table,
		findElement,
		selectElements,
		hold: {
			questionOpen,
			held: questionOpen || covered || choosingSuit,
			suitOpen: choosingSuit && !covered,
		},
	});
}
export function paintQuestionContents(game, view) {
	if (!isQuestionHidden(questionWindow))
		questionScroll = readQuestionScroll(questionWindow, findElement);
	paintQuestionPanel({
		dialog: questionWindow,
		findElement,
		game,
		timerMarkup: questionTimer,
		view,
	});
}
export function paintQuestionAttribution(tablePosition, actor) {
	const seat =
		tablePosition.question.seats.length === 1
			? findPlaySeat(tablePosition.question.seats[0])
			: null;
	paintQuestionPortrait({
		dialog: questionWindow,
		findElement,
		selectElements,
		seat,
	});
	const announcement = actor
		? formatWord("announce.turn", { name: readNameOf(actor) })
		: "";
	paintQuestionTurn(questionWindow, findElement, announcement);
}
export function showQuestionWindow() {
	if (!isQuestionHidden(questionWindow)) return;
	showQuestionPanel(questionWindow);
	applyTableHold();
}
export function focusStoredQuestionTarget(phase, priorFocus = questionFocus) {
	const identity = coveredQuestionFocus ?? priorFocus;
	coveredQuestionFocus = null;
	const changed = questionPhase !== phase;
	questionPhase = phase;
	if (changed) questionFocus = null;
	paintQuestionScroll(
		questionWindow,
		findElement,
		changed ? 0 : questionScroll,
	);
	const target =
		changed || identity === null
			? null
			: readQuestionFocus(questionWindow, selectElements, identity);
	if (target) focusPlay(target);
	else focusQuiet(readQuestionHeading(pageDocument));
}
// A touch first lifts a card so the player can read it before playing it.
export function onTableCardPress({ button, event, row, action }) {
	const decision = resolveHandPress({
		legal: Boolean(action),
		touch: event.pointerType === "touch",
		revealed: isLiftedCard(row),
	});
	if (decision === "ignore") return;
	clearCardLifts();
	if (decision === "reveal") {
		paintLiftedCard(row);
		focusQuiet(button);
		play("pick");
		writeSpokenWord(
			formatWord("announce.lifted", {
				card: readLiftedCardLabel(button, findElement, formatCardName),
			}),
		);
		return;
	}
	const { type, ...fields } = action;
	return applyPlayIntent(type, fields);
}
export function paintTableCard(container, card) {
	paintCardMarkup(container, card?.face ?? "");
	if (!showCardCaptions) paintClearedCardCaption(container, findElement);
}
export function paintPhysicalCard({
	container,
	place,
	tablePosition,
	copyNumber,
	followMark,
}) {
	paintCardMarkup(
		container,
		renderPhysicalCard({ place, tablePosition, copyNumber, followMark }),
	);
}

function renderPhysicalCard({ place, tablePosition, copyNumber, followMark }) {
	return place
		? readBoardViews().renderLastCardFace(
				{ ...place, caption: readTableScene().captions[place.id] },
				{
					deck: tablePosition.rules.shared.deck,
					rule: tablePosition.rules.game,
					...buildCardFace({ tablePosition, place, copyNumber, followMark }),
					formatWord,
					formatSuitWord,
					escape: formatHtmlText,
				},
			)
		: "";
}
export function readCardCopyNumbers(tablePosition) {
	return readBoardViews().buildNumberedLastCardCopies(
		Object.values(tablePosition.cardPlaces),
	);
}
export function paintPile(tablePosition) {
	const { pile, followMark, controls } = readTableScene();
	const top = pile.at(-1);
	const copies =
		!tablePosition.collect && top && readCardCopyNumbers(tablePosition);
	paintPileFaces({
		presentation: { table, findElement, selectElements, buildTableElement },
		ids: pile,
		topId: top,
		paintFace: (layer, id) => {
			const place = tablePosition.cardPlaces[id];
			if (tablePosition.collect)
				paintCardMarkup(layer, buildCollectFaceMarkup(place));
			else
				paintPhysicalCard({
					container: layer,
					place,
					tablePosition,
					copyNumber: copies?.get(id),
					followMark: id === top ? followMark : null,
				});
		},
	});
	if (tablePosition.phase === PHASE_SUIT)
		paintSuitHeading(
			table,
			findElement,
			formatWord("heap.nameSuit", {
				name: buildBoardNames(tablePosition)[tablePosition.turnSeat],
			}),
		);
	paintSuitControls(
		table,
		selectElements,
		controls
			.filter(({ action }) => action.type === "nameSuit")
			.map(({ action }) => action.suit),
	);
}

export function bindQuestionWindowElements(element, timer) {
	questionWindow = element;
	questionTimer = timer;
}
export function clearQuestionPhase() {
	questionPhase = null;
}

export function startQuestionWindow() {
	questionFocus = null;
	questionScroll = 0;
	coveredQuestionFocus = null;
	bindQuestionControls(pageDocument, {
		onFocus(identity) {
			questionFocus = identity;
		},
		pausePointer: applyPointerPause,
		press: onTablePress,
	});
}

function buildCardFace({ tablePosition, place, copyNumber, followMark }) {
	return {
		copyNumber,
		followMark,
		showEffects: tablePosition.game === GAME.lastCard,
		again: tablePosition.seats.length === 2,
		areaName: showCardCaptions
			? readSetupAreaName(readTableScene().captions[place.id])
			: null,
	};
}
