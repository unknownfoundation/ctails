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
	areasLine,
	checkpoints,
	connectAreas,
	initializeAreas,
	populatedAreas,
	preferences,
	restoreSettings,
	reviewSetup,
	setupAreas,
} from "./managers/areas.mjs";
import {
	gameStorageUnavailable,
	replaceLostGame,
	takeLostGame,
} from "./managers/lost-game.mjs";
import { history, loadAnswerIndex } from "./managers/answer-index.mjs";
import { readPackedJson } from "./adapters/packed-json.mjs";
import {
	connectAddressOpening,
	initializeAddress,
	openAddress,
	showReviewNotice,
	showTabsNotice,
} from "./managers/address-opening.mjs";
import { initializeEntrance } from "./managers/entrance.mjs";
import { setupPosition, validSetupPortraits } from "./managers/setup-draft.mjs";
import {
	closeSet,
	connectSetup,
	initializeSetup,
	openSet,
	paintSetupPrompt,
	registerNextFieldKeyAction,
	setGame,
	setupDialogElement,
} from "./managers/setup.mjs";
import {
	connectStartTable,
	initializeStartTable,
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
	areasLine,
	checkpoints,
	connectAreas,
	gameStorageUnavailable,
	history,
	initializeAreas,
	loadAnswerIndex,
	populatedAreas,
	preferences,
	readPackedJson,
	replaceLostGame,
	restoreSettings,
	reviewSetup,
	setupAreas,
	takeLostGame,
	connectAddressOpening,
	initializeAddress,
	openAddress,
	showReviewNotice,
	showTabsNotice,
	initializeEntrance,
	setupPosition,
	validSetupPortraits,
	closeSet,
	connectSetup,
	initializeSetup,
	openSet,
	paintSetupPrompt,
	registerNextFieldKeyAction,
	setGame,
	connectStartTable,
	initializeStartTable,
	startGame,
};
