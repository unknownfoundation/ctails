import {
	hasTableAddress,
	readReviewNormalization,
} from "../../../src/cloudforest/adapters/address.mjs";
import { ENDED_VISIT } from "../../../src/cloudforest/consts/table-address.mjs";
import {
	GAME,
	PAGE_SCREEN,
	STATE_QUESTION,
	VERDICT_LATE,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import * as endingAwards from "../../../src/cloudforest/config/ending-awards.mjs";
import * as podium from "../../../src/cloudforest/config/podium.mjs";
import { SETUP_PAGE_COUNT } from "../../../src/cloudforest/config/setup.mjs";
import {
	shuffleFallsIndex,
	SHUFFLE_LAYER_COUNT,
} from "../../../src/cloudforest/config/table-motion.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../src/shared/consts/time.mjs";
import { buildElapsedClock } from "../../../src/shared/controls/clock-figure.mjs";
import { buildOpeningSettings } from "../../../src/cloudforest/engine/offer.mjs";
import { startAnswerIndex } from "../../../src/cloudforest/features/setup/managers/answer-index.mjs";
import { startLostGameRecovery } from "../../../src/cloudforest/features/setup/managers/lost-game.mjs";
import { showAnswerStorageNotice } from "../../../src/cloudforest/features/setup/managers/lost-game.mjs";
import {
	PARTS_DIRECTORY,
	TABLE_STYLE_FILE,
	DEFERRED_BOARD_FILE,
} from "../../../src/cloudforest/consts/resource-addresses.mjs";
import {
	buildEngineDraft,
	hasValidSeatPortraits,
} from "../../../src/cloudforest/engine/table-seats.mjs";

export function readStateInputs(sandbox) {
	const assign = (field) => (value) => {
		sandbox[field] = value;
	};
	const clear = (field) => () => {
		sandbox[field] = null;
	};
	return {
		applyBoardDetail: assign("boardDetail"),
		applyBackCover: assign("backCover"),
		clearPreviousView: clear("previousView"),
		applyLostTable: () => {
			sandbox.lostTable = true;
		},
		clearTurnLightHold: () => {
			sandbox.holdTurnLight = false;
		},
		clearQuestionPhase: clear("questionPhase"),
		clearTablePauseFocus: clear("tablePauseFocus"),
		applyStoredTableScene: assign("tableScene"),
		applyStoredEndingFocus: (control) => {
			sandbox.tablePauseFocus = { control };
		},
		applyQuietRulesReturn: () => {
			sandbox.quietRulesReturn = true;
		},
		applySeatLightOrder: assign("lightSeatOrder"),
		takeLostGame: () => {
			const game = sandbox.lostGame;
			sandbox.lostGame = null;
			return game;
		},
		bindQuestionWindowElements: (element, timer) => {
			sandbox.questionWindow = element;
			sandbox.questionTimer = timer;
		},
		hasTableAddress,
		readReviewNormalization,
		ENDED_VISIT,
		GAME,
		PAGE_SCREEN,
		STATE_QUESTION,
		VERDICT_LATE,
		VERDICT_RIGHT,
		VERDICT_WRONG,
		...endingAwards,
		...podium,
		SETUP_PAGE_COUNT,
		shuffleFallsIndex,
		SHUFFLE_LAYER_COUNT,
		MILLISECONDS_PER_SECOND,
		buildElapsedClock,
		buildOpeningSettings,
		startAnswerIndex,
		startLostGameRecovery,
		showAnswerStorageNotice,
		PARTS_DIRECTORY,
		TABLE_STYLE_FILE,
		DEFERRED_BOARD_FILE,
		applyReviewAddressNormalization: ({ invalidGame, state }) => {
			if (invalidGame) sandbox.address.delete(sandbox.parameterNames.game);
			if (state !== undefined)
				sandbox.address.set(sandbox.parameterNames.state, state);
		},
		applyTableWords: (words) => Object.assign(sandbox.words, words),
		bindTableSeats: assign("seats"),
		bindEndingDrawings: assign("endDrawings"),
		bindEndingScreen: assign("end"),
		bindSpokenWordField: assign("say"),
		bindPauseControls: (lantern, tablePauseButton, lampB) =>
			Object.assign(sandbox, {
				lantern,
				tablePauseButton,
				lanternButton: lampB,
			}),
		buildEngineDraft,
		hasValidSeatPortraits,
	};
}
