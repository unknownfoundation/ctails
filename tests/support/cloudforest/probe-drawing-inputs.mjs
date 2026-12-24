import {
	isAboutOpen,
	outsideSheet,
} from "../../../src/cloudforest/features/about/about-adapter.mjs";
import * as areaOffer from "../../../src/cloudforest/features/setup/views/area-offer.mjs";
import * as setupDialog from "../../../src/cloudforest/features/setup/views/setup-dialog.mjs";
import * as setupControls from "../../../src/cloudforest/features/setup/adapters/setup-controls.mjs";
import * as setupDialogEffects from "../../../src/cloudforest/features/setup/managers/setup-dialog-effects.mjs";
import * as areaControls from "../../../src/cloudforest/features/setup/adapters/area-controls.mjs";
import * as endingControls from "../../../src/cloudforest/features/ending/adapters/ending-controls.mjs";
import * as reviewOpening from "../../../src/cloudforest/features/setup/adapters/review-opening.mjs";
import * as owlPromptDrawing from "../../../src/cloudforest/features/table/views/owl-prompt.mjs";
import * as playingSeatDrawing from "../../../src/cloudforest/features/table/views/playing-seat.mjs";
import * as playingTableDrawing from "../../../src/cloudforest/features/table/views/playing-table.mjs";
import * as flightPlaces from "../../../src/cloudforest/features/table/adapters/flight-places.mjs";
import {
	startCreatureMove,
	stopCreatureMove,
} from "../../../src/cloudforest/features/table/managers/creature-gesture.mjs";
import {
	writeCreaturePressListeners,
	isCreatureMoving,
	isOwlCreature,
} from "../../../src/cloudforest/features/table/adapters/creature-controls.mjs";
import {
	writeOutsideCardPressListener,
	hasLiftedCard,
	isTableHidden,
	readCollectMainAction,
	readQuestionMainAction,
} from "../../../src/cloudforest/features/table/adapters/card-controls.mjs";
import { clearLiftedCards } from "../../../src/cloudforest/features/table/views/card-presses.mjs";
import { readQuestionBody } from "../../../src/cloudforest/features/table/views/question-panel.mjs";
import {
	findSteppingBoardFocus,
	findPreviousBoardFocus,
	isBoardCardButton,
	paintBoardMarkup,
	paintBoardState,
	readBoardPanel,
	readPreviousBoardState,
} from "../../../src/cloudforest/features/table/views/board-panel.mjs";
import * as cardFlightDrawing from "../../../src/cloudforest/features/table/views/card-flight.mjs";
import {
	paintCloudTransform,
	showCloud,
} from "../../../src/cloudforest/features/table/views/stump-cloud.mjs";
import {
	paintPageScreen,
	readPageScreen,
} from "../../../src/cloudforest/shared/page-screen.mjs";
import {
	checkNarrowReviewSeat,
	checkReviewAnswer,
	checkReviewSeat,
	paintReviewAnswer,
	paintReviewName,
	paintReviewSeats,
} from "../../../src/cloudforest/features/setup/views/address-opening.mjs";
import {
	readReviewSetupGame,
	readSetupHeading,
	writeOpeningTableRelease,
} from "../../../src/cloudforest/features/setup/adapters/review-opening.mjs";
import {
	beginAwardMotion,
	clearAwardMotion,
	isEndingScreenShown,
	paintAwardLength,
} from "../../../src/cloudforest/features/ending/views/award-ceremony.mjs";
import * as pauseCover from "../../../src/cloudforest/features/table/views/pause-cover.mjs";
import * as pauseControls from "../../../src/cloudforest/features/table/adapters/pause-controls.mjs";
import {
	isQuestionReady,
	isQuestionShowing,
	isQuestionHidden,
	paintTableCover,
	readTableCover,
} from "../../../src/cloudforest/features/table/views/table-cover.mjs";
import {
	animateElement,
	canAnimate,
} from "../../../src/cloudforest/features/table/views/element-motion.mjs";
import {
	drawSeatName,
	drawWrappedNames,
	paintPortraitLabel,
	paintSeatPosition,
	paintSeatScore,
	paintTableCentre,
	readSeatName,
	readTurnSeat,
	toggleHandRail,
} from "../../../src/cloudforest/features/table/views/table-seats.mjs";
import {
	readDrawControl,
	readFocusedCard,
	readTableHeading,
} from "../../../src/cloudforest/features/table/adapters/focus-controls.mjs";
import { showFocusedHandCard } from "../../../src/cloudforest/features/table/managers/focus-effects.mjs";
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
} from "../../../src/cloudforest/features/table/views/question-panel.mjs";
import {
	paintPileFaces,
	paintSuitControls,
	paintSuitHeading,
} from "../../../src/cloudforest/features/table/views/pile-place.mjs";
import {
	bindQuestionControls,
	findQuestionFocus,
	readQuestionHeading,
} from "../../../src/cloudforest/features/table/adapters/question-controls.mjs";
import {
	isControlDisabled,
	paintControlDisabled,
} from "../../../src/cloudforest/features/table/adapters/table-controls.mjs";
import { readSeatId } from "../../../src/cloudforest/features/table/views/acting-seat.mjs";
import { readHandWidths } from "../../../src/cloudforest/features/table/adapters/table-box.mjs";
import { paintHandScroll } from "../../../src/cloudforest/features/table/views/table-layout.mjs";
import {
	paintOpeningSeats,
	paintRulesAddress,
	readTableCreature,
} from "../../../src/cloudforest/features/table/views/table-opening.mjs";
import {
	capturePress,
	isQuestionControl,
	preventPress,
	readBoardMove,
	readChoiceButton,
	readControlAddress,
	readFamilyPress,
	readLeaveControl,
	readPlayControlKind,
	readPressedCard,
	readPressedSuit,
	readRulesPress,
	readTableControl,
	readTableControlKind,
} from "../../../src/cloudforest/features/table/adapters/table-controls.mjs";
import {
	readRemountedFocus,
	isPageFocus,
	readTableFocus,
	isVisiblePlayTarget,
	writeHandoverListeners,
} from "../../../src/cloudforest/features/table/adapters/focus-controls.mjs";
import {
	showPlayFocus,
	showQuietFocus,
} from "../../../src/cloudforest/features/table/managers/focus-effects.mjs";
import { readPausePointer } from "../../../src/cloudforest/features/table/adapters/pause-controls.mjs";
import {
	readCardFace,
	readCardNameFields,
} from "../../../src/cloudforest/features/table/adapters/card-face.mjs";
import {
	bindStartPress,
	readStartFields,
} from "../../../src/cloudforest/features/setup/adapters/setup-fields.mjs";
import {
	writeLogoPressListeners,
	isTwinkling,
	readGrowingGroups,
	readSetupLogo,
} from "../../../src/cloudforest/features/setup/adapters/entrance-controls.mjs";
import {
	stopGrowth,
	startLogoTwinkle,
	startGrowth,
} from "../../../src/cloudforest/features/setup/managers/entrance-motion.mjs";

const drawings = {
	...areaOffer,
	...setupDialog,
	...setupControls,
	...setupDialogEffects,
	...areaControls,
	...endingControls,
	...reviewOpening,
	...pauseCover,
	...pauseControls,
	...owlPromptDrawing,
	...playingSeatDrawing,
	...playingTableDrawing,
	...flightPlaces,
	...cardFlightDrawing,
	readQuestionBody,
	findSteppingBoardFocus,
	findPreviousBoardFocus,
	isBoardCardButton,
	paintBoardMarkup,
	paintBoardState,
	readBoardPanel,
	readPreviousBoardState,
	writeCreaturePressListeners,
	stopCreatureMove,
	isCreatureMoving,
	isOwlCreature,
	writeOutsideCardPressListener,
	clearLiftedCards,
	hasLiftedCard,
	isTableHidden,
	readCollectMainAction,
	readQuestionMainAction,
	readEndingAction: () => undefined,
	paintPageScreen,
	readPageScreen,
	isAboutOpen,
	outsideSheet,
	readSeatId,
	readHandWidths,
	paintHandScroll,
	paintOpeningSeats,
	paintRulesAddress,
	readTableCreature,
	capturePress,
	isQuestionControl,
	preventPress,
	readBoardMove,
	readChoiceButton,
	readControlAddress,
	readFamilyPress,
	readLeaveControl,
	readPlayControlKind,
	readPressedCard,
	readPressedSuit,
	readRulesPress,
	drawSeatName,
	drawWrappedNames,
	paintPortraitLabel,
	paintSeatPosition,
	paintSeatScore,
	paintTableCentre,
	readSeatName,
	readTurnSeat,
	toggleHandRail,
	readDrawControl,
	readFocusedCard,
	readTableHeading,
	showFocusedHandCard,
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
	paintPileFaces,
	paintSuitControls,
	paintSuitHeading,
	bindQuestionControls,
	findQuestionFocus,
	readQuestionHeading,
	isQuestionHidden,
	isControlDisabled,
	paintControlDisabled,
	readTableControl,
	readTableControlKind,
	checkNarrowReviewSeat,
	checkReviewAnswer,
	checkReviewSeat,
	paintReviewAnswer,
	paintReviewName,
	paintReviewSeats,
	readReviewSetupGame,
	readSetupHeading,
	writeOpeningTableRelease,
	beginAwardMotion,
	clearAwardMotion,
	isEndingScreenShown,
	paintAwardLength,
	isQuestionReady,
	isQuestionShowing,
	paintTableCover,
	readTableCover,
	canAnimate,
	animateElement,
	readRemountedFocus,
	isPageFocus,
	writeHandoverListeners,
	showPlayFocus,
	showQuietFocus,
	readPausePointer,
	readCardFace,
	readCardNameFields,
	bindStartPress,
	readStartFields,
	writeLogoPressListeners,
	stopGrowth,
	isTwinkling,
	readGrowingGroups,
	readSetupLogo,
	startLogoTwinkle,
	startGrowth,
	readTableFocus,
	isVisiblePlayTarget,
	paintCloudTransform,
	showCloud,
};

export const readDrawingInputs = (sandbox) => ({
	...drawings,
	settleHandArrival: (table, id) =>
		playingSeatDrawing.settleHandArrival(table, id, sandbox.CSS?.escape),
	readPileFace: (table, $, id) =>
		flightPlaces.readPileFace(table, $, id, sandbox.CSS?.escape),
	readHandFlightWidth: (table) =>
		flightPlaces.readHandFlightWidth(table, sandbox.getComputedStyle),
	paintShortOwlLine: (handles, model) =>
		owlPromptDrawing.paintShortOwlLine(handles, model, sandbox.CSS?.escape),
	showNextNameFocus: (dialog, $$, event) =>
		setupDialogEffects.showNextNameFocus(
			dialog,
			$$,
			event,
			sandbox.Node?.DOCUMENT_POSITION_FOLLOWING,
		),
	startCreatureMove: (creature, $) =>
		startCreatureMove(creature, $, sandbox.CSSAnimation),
	focusPlay: (element) =>
		showPlayFocus(element, sandbox.pageDocument, sandbox.narrow),
	focusQuiet: (element) => showQuietFocus(element, sandbox.narrow),
	isSetupOpen: () => !setupControls.isSetupHidden(sandbox.setupDialogElement),
	isTableLayerOpen: () =>
		isQuestionShowing(sandbox.questionWindow) || sandbox.table?.dataset?.cover,
	readSetupGame: () =>
		sandbox.setupDialogElement &&
		setupControls.readSelectedGame(sandbox.setupDialogElement),
	readReplayControl: (page = sandbox.pageDocument) =>
		page.getElementById("end-again"),
	readSetupNames: (dialog = sandbox.setupDialogElement) =>
		sandbox.$$(sandbox.NAME_INPUT, dialog).map((field) => field.placeholder),
	readAreaName: (chips, area) =>
		chips
			.find((chip) => chip.dataset.area === area)
			?.querySelector(sandbox.FIELD_MARK)?.textContent,
	readAreaNames: (chips) =>
		Object.fromEntries(
			chips
				.filter((chip) => chip.dataset.area !== sandbox.ALL_AREAS)
				.map((chip) => [
					chip.dataset.area,
					sandbox.$(sandbox.FIELD_MARK, chip).textContent,
				]),
		),
});
