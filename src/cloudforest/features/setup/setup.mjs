import { isSetupHidden, readSelectedGame } from "./adapters/setup-controls.mjs";
import {
	readAreaName,
	readAreaNames,
	readNameSuggestions,
} from "./adapters/setup-fields.mjs";
import { SETUP_PAGE_COUNT } from "./consts/setup-pages.mjs";
import {
	bindAddressOpening,
	showReviewNotice,
	showTabsNotice,
	startAddress,
	startAddressOpening,
} from "./managers/address-opening.mjs";
import {
	applyRestoredSettings,
	areaChips,
	bindAreas,
	isSetupReviewActive,
	populatedAreas,
	readSetupAreas,
	showAreasLine,
	startAreas,
} from "./managers/areas.mjs";
import { startEntrance } from "./managers/entrance.mjs";
import {
	isGameStorageUnavailable,
	showAnswerStorageNotice,
	startLostGameRecovery,
	startReplacementGame,
	takeLostGame,
} from "./managers/lost-game.mjs";
import {
	applySelectedGame,
	applySetupPrompt,
	bindNextFieldKeyAction,
	bindSetup,
	hideSetup,
	setupDialogElement,
	showSetup,
	startSetup,
} from "./managers/setup.mjs";
import { buildSetupDraft } from "./managers/setup-draft.mjs";
import {
	bindStartTable,
	isStartPending,
	startGame,
	startTableControls,
} from "./managers/start-table.mjs";
import { renderGameChoice } from "./views/game-choice.mjs";
import { renderTableSetup } from "./views/table-setup.mjs";

export const isSetupOpen = () => !isSetupHidden(setupDialogElement);

export const readSetupGame = () => readSelectedGame(setupDialogElement);

export const readSetupNameSuggestions = () =>
	readNameSuggestions(setupDialogElement);

export {
	applyRestoredSettings,
	applySelectedGame,
	applySetupPrompt,
	areaChips,
	bindAddressOpening,
	bindAreas,
	bindNextFieldKeyAction,
	bindSetup,
	bindStartTable,
	buildSetupDraft,
	hideSetup,
	isGameStorageUnavailable,
	isSetupReviewActive,
	isStartPending,
	populatedAreas,
	readAreaName,
	readAreaNames,
	readSetupAreas,
	renderGameChoice,
	renderTableSetup,
	SETUP_PAGE_COUNT,
	showAreasLine,
	showAnswerStorageNotice,
	showReviewNotice,
	showSetup,
	showTabsNotice,
	startAddress,
	startAddressOpening,
	startAreas,
	startEntrance,
	startGame,
	startLostGameRecovery,
	startReplacementGame,
	startSetup,
	startTableControls,
	takeLostGame,
};
