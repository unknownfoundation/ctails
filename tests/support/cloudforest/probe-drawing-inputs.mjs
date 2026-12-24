import {
	isAboutOpen,
	isOutsideSheet,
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
	startCreatureAnimation,
	stopCreatureAnimation,
} from "../../../src/cloudforest/features/table/managers/creature-gesture.mjs";
import {
	bindCreaturePressListeners,
	isCreatureMoving,
	isOwlCreature,
} from "../../../src/cloudforest/features/table/adapters/creature-controls.mjs";
import {
	bindOutsideCardPressListener,
	hasLiftedCard,
	isTableHidden,
	readCollectMainAction,
	readQuestionMainAction,
} from "../../../src/cloudforest/features/table/adapters/card-controls.mjs";
import { paintClearedCardLifts } from "../../../src/cloudforest/features/table/views/card-presses.mjs";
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
	paintCloudVisibility,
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
	paintAwardMotionStart,
	paintAwardMotionEnd,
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
import { hasAnimationSupport } from "../../../src/cloudforest/features/table/views/element-motion.mjs";
import {
	paintSeatNameWords,
	paintWrappedNameWords,
	paintPortraitLabel,
	paintSeatPosition,
	paintSeatScore,
	paintTableCentre,
	readSeatName,
	readTurnSeat,
	applyHandRailToggle,
} from "../../../src/cloudforest/features/table/views/table-seats.mjs";
import {
	readDrawControl,
	readFocusedCard,
	readTableHeading,
} from "../../../src/cloudforest/features/table/adapters/focus-controls.mjs";
import { showFocusedHandCard } from "../../../src/cloudforest/features/table/managers/focus-effects.mjs";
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
} from "../../../src/cloudforest/features/table/views/question-panel.mjs";
import {
	paintPileFaces,
	paintSuitControls,
	paintSuitHeading,
} from "../../../src/cloudforest/features/table/views/pile-place.mjs";
import {
	bindQuestionControls,
	readQuestionFocus,
	readQuestionHeading,
} from "../../../src/cloudforest/features/table/adapters/question-controls.mjs";
import {
	isControlDisabled,
	writeControlDisabled,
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
	stopPressPropagation,
	isQuestionControl,
	stopPressDefault,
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
	bindHandoverListeners,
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
	bindLogoPressListeners,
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
	bindCreaturePressListeners,
	stopCreatureAnimation,
	isCreatureMoving,
	isOwlCreature,
	bindOutsideCardPressListener,
	paintClearedCardLifts,
	hasLiftedCard,
	isTableHidden,
	readCollectMainAction,
	readQuestionMainAction,
	readEndingAction: () => undefined,
	paintPageScreen,
	readPageScreen,
	isAboutOpen,
	isOutsideSheet,
	readSeatId,
	readHandWidths,
	paintHandScroll,
	paintOpeningSeats,
	paintRulesAddress,
	readTableCreature,
	stopPressPropagation,
	isQuestionControl,
	stopPressDefault,
	readBoardMove,
	readChoiceButton,
	readControlAddress,
	readFamilyPress,
	readLeaveControl,
	readPlayControlKind,
	readPressedCard,
	readPressedSuit,
	readRulesPress,
	paintSeatNameWords,
	paintWrappedNameWords,
	paintPortraitLabel,
	paintSeatPosition,
	paintSeatScore,
	paintTableCentre,
	readSeatName,
	readTurnSeat,
	applyHandRailToggle,
	readDrawControl,
	readFocusedCard,
	readTableHeading,
	showFocusedHandCard,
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
	paintPileFaces,
	paintSuitControls,
	paintSuitHeading,
	bindQuestionControls,
	readQuestionFocus,
	readQuestionHeading,
	isQuestionHidden,
	isControlDisabled,
	writeControlDisabled,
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
	paintAwardMotionStart,
	paintAwardMotionEnd,
	isEndingScreenShown,
	paintAwardLength,
	isQuestionReady,
	isQuestionShowing,
	paintTableCover,
	readTableCover,
	hasAnimationSupport,
	readRemountedFocus,
	isPageFocus,
	bindHandoverListeners,
	showPlayFocus,
	showQuietFocus,
	readPausePointer,
	readCardFace,
	readCardNameFields,
	bindStartPress,
	readStartFields,
	bindLogoPressListeners,
	stopGrowth,
	isTwinkling,
	readGrowingGroups,
	readSetupLogo,
	startLogoTwinkle,
	startGrowth,
	readTableFocus,
	isVisiblePlayTarget,
	paintCloudTransform,
	paintCloudVisibility,
};

export const readDrawingInputs = (sandbox) => ({
	...drawings,
	paintSettledHandArrival: (table, id) =>
		playingSeatDrawing.paintSettledHandArrival(table, id, sandbox.CSS?.escape),
	readPileFace: ({ table, findElement, id }) =>
		flightPlaces.readPileFace({
			table,
			findElement,
			id,
			escapeSelector: sandbox.CSS?.escape,
		}),
	readHandFlightWidth: (table) =>
		flightPlaces.readHandFlightWidth(table, sandbox.getComputedStyle),
	paintShortOwlLine: (handles, model) =>
		owlPromptDrawing.paintShortOwlLine(handles, model, sandbox.CSS?.escape),
	showNextNameFocus: ({ dialog, selectElements, event }) =>
		setupDialogEffects.showNextNameFocus({
			dialog,
			selectElements,
			event,
			following: sandbox.Node?.DOCUMENT_POSITION_FOLLOWING,
		}),
	startCreatureAnimation: (creature, findElement) =>
		startCreatureAnimation(creature, findElement, sandbox.CSSAnimation),
	focusPlay: (element) =>
		showPlayFocus(element, sandbox.pageDocument, sandbox.stackedArrangement),
	focusQuiet: (element) => showQuietFocus(element, sandbox.stackedArrangement),
	isSetupOpen: () => !setupControls.isSetupHidden(sandbox.setupDialogElement),
	isTableLayerOpen: () =>
		isQuestionShowing(sandbox.questionWindow) || sandbox.table?.dataset?.cover,
	readSetupGame: () =>
		sandbox.setupDialogElement &&
		setupControls.readSelectedGame(sandbox.setupDialogElement),
	readReplayControl: (page = sandbox.pageDocument) =>
		page.getElementById("end-again"),
	readSetupNameSuggestions: (dialog = sandbox.setupDialogElement) =>
		sandbox
			.selectElements(sandbox.NAME_INPUT, dialog)
			.map((field) => field.placeholder),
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
					sandbox.findElement(sandbox.FIELD_MARK, chip).textContent,
				]),
		),
});
