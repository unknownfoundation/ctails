import { startBoardPage } from "../../../src/cloudforest/adapters/board-page.mjs";
import { hasReviewAddress } from "../../../src/cloudforest/adapters/address.mjs";
import { buildCheckpointStore } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import {
	hasValidSetupPortraits,
	gameData,
	startGameTables,
} from "../../../src/cloudforest/adapters/game-tables.mjs";
import { buildPartLoader } from "../../../src/cloudforest/adapters/parts.mjs";
import { buildReviewPreferenceOrigin } from "../../../src/cloudforest/adapters/preference-origin.mjs";
import { writeScriptWordsFromPage } from "../../../src/cloudforest/adapters/script-words.mjs";
import { bindSoundCues } from "../../../src/cloudforest/adapters/sound-cues.mjs";
import { buildTableSettings } from "../../../src/cloudforest/adapters/table-settings.mjs";
import { findSeatRange } from "../../../src/cloudforest/engine/offer.mjs";
import { resolveTableArrangement } from "../../../src/cloudforest/features/layout/layout.mjs";
import {
	answerHistory,
	applyAnswerIndex,
	startAnswerIndex,
} from "../../../src/cloudforest/adapters/answer-index.mjs";
import {
	applyRestoredSettings,
	bindAreas,
	lengthChoice,
	readSetupAreas,
	showAreasLine,
	startAreas,
} from "../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	showAnswerStorageNotice,
	startLostGameRecovery,
} from "../../../src/cloudforest/features/setup/managers/lost-game.mjs";
import {
	bindSetup,
	startSetup,
} from "../../../src/cloudforest/features/setup/managers/setup.mjs";
import { buildSetupDraft } from "../../../src/cloudforest/features/setup/managers/setup-draft.mjs";
import {
	isStartPending,
	startGame,
} from "../../../src/cloudforest/features/setup/managers/start-table.mjs";
import { bindTableScenery } from "../../../src/cloudforest/features/table/managers/table-scenery.mjs";
import { bindPageNotices } from "../../../src/shared/windows/page-notices.mjs";
import { builtDocument } from "../shared/built-document.mjs";
import { openNoticePanel } from "../shared/notice-panel.mjs";

export const buildSetupFixture =
	({ params, noop, chunks, html }) =>
	(query, testContext) => {
		const page = builtDocument(html);
		const storage = new Map();
		const address = new URLSearchParams(query);
		const notices = openNoticePanel();
		testContext.after(() => Reflect.deleteProperty(globalThis, "document"));
		testContext.after(() => Reflect.deleteProperty(globalThis, "window"));
		globalThis.document = notices.document;
		bindPageNotices();
		globalThis.document = page;
		globalThis.window = Object.assign(new EventTarget(), {
			navigator: { locks: { request: (_name, operation) => operation() } },
			IntersectionObserver: class {
				observe = () => undefined;
				unobserve = () => undefined;
			},
			history: { state: null },
			location: { hash: "" },
			localStorage: {
				getItem: (key) => storage.get(key) ?? null,
				setItem: (key, value) => storage.set(key, value),
				get length() {
					return storage.size;
				},
				key: (index) => [...storage.keys()][index],
				removeItem: (key) => storage.delete(key),
			},
			CTales: {
				parts: {
					start: () => ({
						retry: async (name) => ({ state: "ready", content: chunks[name] }),
					}),
				},
			},
		});
		page.getElementById("about").open = false;
		const dialog = page.getElementById("set");
		for (const field of page.querySelectorAll("input")) {
			field.defaultChecked = field.checked;
			field.name = field.getAttribute("name");
			field.placeholder = field.getAttribute("placeholder") ?? "";
		}
		startBoardPage({ params, reviewQuery: address });
		buildPartLoader();
		writeScriptWordsFromPage();
		startGameTables(() => "wide");
		bindTableScenery({
			resolveArrangement: resolveTableArrangement,
			applySeatLights: noop,
			applySeatLightOrder: noop,
		});
		bindSoundCues();
		let checkpointStore, tableSettingsStore;
		bindSetup({
			applyQuietFocus: noop,
			buildPresentationSeed: () => 0,
			applyRestoredSettings,
			showAreasLine,
			readSetupAreas,
			startGame,
			readAbout: () => page.getElementById("about"),
			applyAnswerIndex,
			readPreferences: () => tableSettingsStore,
			isOutsideSheet: () => false,
		});
		startSetup();
		bindAreas({
			startGame,
			buildSetupDraft,
			hasValidSetupPortraits,
			isStartPending,
		});
		const seatLimits = {
			maximumCharacters: gameData.shared.seatNames.maximumCharacters,
			maximumSeats: findSeatRange(
				Object.values(gameData.offers).flatMap((rule) => rule.seats),
			).maximum,
		};
		startAreas(() => {
			const source = hasReviewAddress(address, params)
				? buildReviewPreferenceOrigin(window)
				: { origin: window };
			const recovery = startLostGameRecovery({
				readAreas: readSetupAreas,
				startTable: startGame,
			});
			checkpointStore = buildCheckpointStore({
				readClock: Date.now,
				fingerprint: gameData.fingerprint,
				...source,
				...recovery,
			});
			startAnswerIndex(source, showAnswerStorageNotice);
			tableSettingsStore = buildTableSettings({
				...source,
				...seatLimits,
			});
			return tableSettingsStore;
		});
		const state = {
			tableSettingsStore,
			checkpointStore,
			applyAnswerIndex,
			get answerHistory() {
				return answerHistory;
			},
			get lengthChoice() {
				return lengthChoice;
			},
		};
		return { state, storage, page, dialog, notices };
	};
