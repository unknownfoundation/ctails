import {
	renderGameCatalogueRow,
	renderGameChoice,
} from "./views/game-choice.mjs";
import { renderTableSetup } from "./views/table-setup.mjs";
import {
	readAreaName,
	readAreaNames,
	readSetupNames as readNameFields,
} from "./adapters/setup-fields.mjs";
import { isSetupHidden, readSelectedGame } from "./adapters/setup-controls.mjs";
import {
	areaChips,
	paintAreasLine,
	checkpoints,
	bindAreas,
	startAreas,
	populatedAreas,
	preferences,
	applyRestoredSettings,
	reviewSetup,
	readSetupAreas,
} from "./managers/areas.mjs";
import {
	gameStorageUnavailable,
	startReplacementGame,
	takeLostGame,
} from "./managers/lost-game.mjs";
import { history, loadAnswerIndex } from "./managers/answer-index.mjs";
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
export const readSetupNames = () => readNameFields(setupDialogElement);

export {
	renderGameCatalogueRow,
	renderGameChoice,
	renderTableSetup,
	readAreaName,
	readAreaNames,
	areaChips,
	paintAreasLine,
	checkpoints,
	bindAreas,
	gameStorageUnavailable,
	history,
	startAreas,
	loadAnswerIndex,
	populatedAreas,
	preferences,
	readPackedJson,
	startReplacementGame,
	applyRestoredSettings,
	reviewSetup,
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
