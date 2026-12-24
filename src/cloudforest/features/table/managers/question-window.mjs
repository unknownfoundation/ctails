// The panel stays mounted while the engine changes what is on the card.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	findElement,
	pageDocument,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { readBoardViews } from "../../../adapters/board-script.mjs";
import { writeSpokenWord } from "../../../adapters/script-words.mjs";
import { writeSoundCue } from "../../../adapters/sound-cues.mjs";
import {
	ACTION_NAME_SUIT,
	GAME,
	PHASE_SUIT,
	SOUND_PICK,
} from "../../../consts/game-vocabulary.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import {
	bindQuestionControls,
	readLiftedCardLabel,
	readQuestionFocus,
	readQuestionHeading,
	readQuestionScroll,
} from "../adapters/question-controls.mjs";
import {
	buildTableElement,
	readSeatId,
	readTableCover,
	readTablePhase,
} from "../adapters/table-elements.mjs";
import {
	CARD_FACE_COLLECT,
	CARD_FACE_PHYSICAL,
} from "../consts/table-vocabulary.mjs";
import { resolveCardFaceEffect } from "../engine/games/last-card-effect.mjs";
import { resolveHandPress } from "../engine/hand-press.mjs";
import { buildCardFaces, findQuestionSeat } from "../engine/table-scene.mjs";
import {
	paintPileFaces,
	paintSuitControls,
	paintSuitHeading,
} from "../views/pile-place.mjs";
import {
	isLiftedCard,
	paintCardMarkup,
	paintClearedCardCaption,
	paintHiddenQuestionPanel,
	paintLiftedCard,
	paintQuestionPanel,
	paintQuestionPortrait,
	paintQuestionScroll,
	paintQuestionTurn,
	paintShownQuestionPanel,
	paintTableHold,
} from "../views/question-panel.mjs";
import { isQuestionHidden, isQuestionShowing } from "../views/table-cover.mjs";
import { formatCardName } from "./card-names.mjs";
import { buildCollectFaceMarkup } from "./collect-face-markup.mjs";
import { buildBoardNames } from "./seat-names.mjs";
import {
	collectServices,
	findPlaySeat,
	playingCards,
	shouldShowCardCaptions,
} from "./table-opening.mjs";

let applyPlayFocus;

let applyQuietFocus;

let applyPointerPause;

let onTablePress;

let clearCardLifts;

let applyPlayIntent;

let readTableScene;

let readSetupAreaName;

export let questionWindow;

let questionTimer;

export let questionPhase;

export let questionFocus;

let questionScroll;

let coveredQuestionFocus;

const buildCardFace = ({ tablePosition, place, copyNumber, followMark }) => {
	const showEffects = tablePosition.game === GAME.lastCard;
	const effect = showEffects
		? resolveCardFaceEffect(tablePosition, place)
		: null;
	return {
		copyNumber,
		followMark,
		showEffects,
		effect,
		areaName: shouldShowCardCaptions
			? readSetupAreaName(readTableScene().captions[place.id])
			: null,
	};
};

const buildPhysicalCardMarkup = ({
	place,
	tablePosition,
	copyNumber,
	followMark,
}) => {
	return place
		? readBoardViews().renderLastCardFace(
				{ ...place, caption: readTableScene().captions[place.id] },
				{
					deck: tablePosition.rules.shared.deck,
					...buildCardFace({ tablePosition, place, copyNumber, followMark }),
					formatWord,
					formatSuitWord,
					escape: formatHtmlText,
				},
			)
		: "";
};

export const bindQuestionWindow = ({
	applyPlayFocus: applyPlayFocusInput,
	applyQuietFocus: applyQuietFocusInput,
	applyPointerPause: applyPointerPauseInput,
	onTablePress: onTablePressInput,
	clearCardLifts: clearCardLiftsInput,
	applyPlayIntent: applyPlayIntentInput,
	readTableScene: readTableSceneInput,
	readSetupAreaName: readSetupAreaNameInput,
}) => {
	applyPlayFocus = applyPlayFocusInput;
	applyQuietFocus = applyQuietFocusInput;
	applyPointerPause = applyPointerPauseInput;
	onTablePress = onTablePressInput;
	clearCardLifts = clearCardLiftsInput;
	applyPlayIntent = applyPlayIntentInput;
	readTableScene = readTableSceneInput;
	readSetupAreaName = readSetupAreaNameInput;
};

export const applyTableHold = () => {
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
};

export const hideQuestionWindow = (covered = false) => {
	if (!isQuestionShowing(questionWindow)) return;
	if (covered) coveredQuestionFocus = questionFocus;
	questionScroll = readQuestionScroll(questionWindow, findElement);
	paintHiddenQuestionPanel(questionWindow);
	applyTableHold();
};

export const applyQuestionContents = (game, view) => {
	if (!isQuestionHidden(questionWindow))
		questionScroll = readQuestionScroll(questionWindow, findElement);
	paintQuestionPanel({
		dialog: questionWindow,
		findElement,
		game,
		timerMarkup: questionTimer,
		view,
	});
};

export const applyQuestionAttribution = (tablePosition, actor) => {
	const questionSeat = findQuestionSeat(tablePosition);
	const seat = questionSeat ? findPlaySeat(questionSeat) : null;
	paintQuestionPortrait({
		dialog: questionWindow,
		findElement,
		selectElements,
		seat,
	});
	const announcement = actor
		? formatWord("announce.turn", {
				name: buildBoardNames(tablePosition)[readSeatId(actor)],
			})
		: "";
	paintQuestionTurn(questionWindow, findElement, announcement);
};

export const showQuestionWindow = () => {
	if (!isQuestionHidden(questionWindow)) return;
	paintShownQuestionPanel(questionWindow);
	applyTableHold();
};

export const applyStoredQuestionFocus = (phase, priorFocus = questionFocus) => {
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
	if (target) applyPlayFocus(target);
	else applyQuietFocus(readQuestionHeading(pageDocument));
};

// A touch first lifts a card so the player can read it before playing it.
export const onTableCardPress = ({ button, event, row, action }) => {
	const decision = resolveHandPress({
		legal: Boolean(action),
		touch: event.pointerType === "touch",
		revealed: isLiftedCard(row),
	});
	if (decision === "ignore") return;
	clearCardLifts();
	if (decision === "reveal") {
		paintLiftedCard(row);
		applyQuietFocus(button);
		writeSoundCue(SOUND_PICK);
		writeSpokenWord(
			formatWord("announce.lifted", {
				card: readLiftedCardLabel(button, findElement, formatCardName),
			}),
		);
		return;
	}
	const { type, ...fields } = action;
	return applyPlayIntent(type, fields);
};

export const applyTableCard = (container, card, shouldShowCaption) => {
	paintCardMarkup(container, card.face);
	if (!shouldShowCaption) paintClearedCardCaption(container, findElement);
};

export const applyPhysicalCard = ({
	container,
	place,
	tablePosition,
	copyNumber,
	followMark,
}) => {
	paintCardMarkup(
		container,
		buildPhysicalCardMarkup({ place, tablePosition, copyNumber, followMark }),
	);
};

export const applyCardFace = ({
	container,
	tablePosition,
	id,
	faceKind,
	copyNumber,
	followMark,
}) => {
	if (faceKind === CARD_FACE_COLLECT)
		paintCardMarkup(
			container,
			buildCollectFaceMarkup(tablePosition.cardPlaces[id], collectServices),
		);
	else if (faceKind === CARD_FACE_PHYSICAL)
		applyPhysicalCard({
			container,
			place: tablePosition.cardPlaces[id],
			tablePosition,
			copyNumber,
			followMark,
		});
	else applyTableCard(container, playingCards.get(id), shouldShowCardCaptions);
};

export const applyPile = (tablePosition) => {
	const { pile, followMark, controls } = readTableScene();
	const top = pile.at(-1);
	const { kind, copies } = buildCardFaces(tablePosition);
	paintPileFaces({
		presentation: { table, findElement, selectElements, buildTableElement },
		ids: pile,
		topId: top,
		paintFace: (layer, id) => {
			applyCardFace({
				container: layer,
				tablePosition,
				id,
				faceKind: kind,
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
			.filter(({ action }) => action.type === ACTION_NAME_SUIT)
			.map(({ action }) => action.suit),
	);
};

export const bindQuestionWindowElements = (element, timer) => {
	questionWindow = element;
	questionTimer = timer;
};

export const clearQuestionPhase = () => {
	questionPhase = null;
};

export const startQuestionWindow = () => {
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
};
