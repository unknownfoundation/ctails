import {
	hasTableAddress,
	readReviewNormalization,
} from "../../../src/cloudforest/adapters/address.mjs";
import { ENDED_VISIT } from "../../../src/cloudforest/consts/table-address.mjs";
import * as gameVocabulary from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import * as tableMarkup from "../../../src/cloudforest/features/table/consts/table-markup.mjs";
import * as setupMarkup from "../../../src/cloudforest/features/setup/consts/setup-markup.mjs";
import * as pageMarkup from "../../../src/cloudforest/consts/page-markup.mjs";
import * as endingMarkup from "../../../src/cloudforest/features/ending/consts/ending-markup.mjs";
import * as endingAwards from "../../../src/cloudforest/config/ending-awards.mjs";
import * as podium from "../../../src/cloudforest/config/podium.mjs";
import { SETUP_PAGE_COUNT } from "../../../src/cloudforest/config/setup.mjs";
import * as tableMotion from "../../../src/cloudforest/config/table-motion.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../src/shared/consts/time.mjs";
import { buildElapsedClock } from "../../../src/shared/controls/clock-figure.mjs";
import { buildOpeningSettings } from "../../../src/cloudforest/engine/offer.mjs";
import { startAnswerIndex } from "../../../src/cloudforest/features/setup/managers/answer-index.mjs";
import { startLostGameRecovery } from "../../../src/cloudforest/features/setup/managers/lost-game.mjs";
import { showAnswerStorageNotice } from "../../../src/cloudforest/features/setup/managers/lost-game.mjs";
import * as resourceAddresses from "../../../src/cloudforest/consts/resource-addresses.mjs";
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
			sandbox.isTableLost = true;
		},
		clearTurnLightHold: () => {
			sandbox.isTurnLightHeld = false;
		},
		clearQuestionPhase: clear("questionPhase"),
		clearTablePauseFocus: clear("tablePauseFocus"),
		applyStoredTableScene: assign("tableScene"),
		applyStoredEndingFocus: (control) => {
			sandbox.tablePauseFocus = { control };
		},
		writeQuietRulesReturn: () => {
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
		...gameVocabulary,
		...tableMarkup,
		...setupMarkup,
		...pageMarkup,
		...endingMarkup,
		...endingAwards,
		...podium,
		SETUP_PAGE_COUNT,
		...tableMotion,
		MILLISECONDS_PER_SECOND,
		buildElapsedClock,
		buildOpeningSettings,
		startAnswerIndex,
		startLostGameRecovery,
		showAnswerStorageNotice,
		...resourceAddresses,
		applyReviewAddressNormalization: ({ invalidGame, state }) => {
			if (invalidGame) sandbox.address.delete(sandbox.parameterNames.game);
			if (state !== undefined)
				sandbox.address.set(sandbox.parameterNames.state, state);
		},
		writeTableWords: (words) => Object.assign(sandbox.words, words),
		bindTableSeats: assign("tableSeats"),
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
