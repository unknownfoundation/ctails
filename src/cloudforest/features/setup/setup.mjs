import {
	renderGameCatalogueRow,
	renderGameChoice,
} from "./views/game-choice.mjs";
import { renderTableSetup } from "./views/table-setup.mjs";
import {
	readAreaName,
	readAreaNames,
	readSetupNameSuggestions as readNameFields,
} from "./adapters/setup-fields.mjs";
import { isSetupHidden, readSelectedGame } from "./adapters/setup-controls.mjs";
import {
	areaChips,
	showAreasLine,
	checkpointStore,
	bindAreas,
	startAreas,
	populatedAreas,
	tableSettingsStore,
	applyRestoredSettings,
	isSetupReviewActive,
	readSetupAreas,
} from "./managers/areas.mjs";
import {
	gameStorageUnavailable,
	startReplacementGame,
	takeLostGame,
} from "./managers/lost-game.mjs";
import { answerHistory, loadAnswerIndex } from "./managers/answer-index.mjs";
import { readPackedJson } from "./adapters/packed-json.mjs";
import {
	bindAddressOpening,
	startAddress,
	startAddressOpening,
	showReviewNotice,
	showTabsNotice,
} from "./managers/address-opening.mjs";
import { startEntrance } from "./managers/entrance.mjs";
import {
	buildSetupPosition,
	hasValidSetupPortraits,
} from "./managers/setup-draft.mjs";
import {
	hideSetup,
	bindSetup,
	startSetup,
	showSetup,
	paintSetupPrompt,
	bindNextFieldKeyAction,
	applySelectedGame,
	setupDialogElement,
} from "./managers/setup.mjs";
import {
	bindStartTable,
	startTableControls,
	startGame,
} from "./managers/start-table.mjs";

export const isSetupOpen = () => !isSetupHidden(setupDialogElement);
export const readSetupGame = () =>
	setupDialogElement ? readSelectedGame(setupDialogElement) : undefined;
export const readSetupNameSuggestions = () =>
	readNameFields(setupDialogElement);

export {
	renderGameCatalogueRow,
	renderGameChoice,
	renderTableSetup,
	readAreaName,
	readAreaNames,
	areaChips,
	showAreasLine,
	checkpointStore,
	bindAreas,
	gameStorageUnavailable,
	answerHistory,
	startAreas,
	loadAnswerIndex,
	populatedAreas,
	tableSettingsStore,
	readPackedJson,
	startReplacementGame,
	applyRestoredSettings,
	isSetupReviewActive,
	readSetupAreas,
	takeLostGame,
	bindAddressOpening,
	startAddress,
	startAddressOpening,
	showReviewNotice,
	showTabsNotice,
	startEntrance,
	buildSetupPosition,
	hasValidSetupPortraits,
	hideSetup,
	bindSetup,
	startSetup,
	showSetup,
	paintSetupPrompt,
	bindNextFieldKeyAction,
	applySelectedGame,
	bindStartTable,
	startTableControls,
	startGame,
};
