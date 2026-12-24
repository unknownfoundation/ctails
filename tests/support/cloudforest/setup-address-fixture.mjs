import { runForestModules } from "./module-probe.mjs";
import { savedGame } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { settings } from "../../../src/cloudforest/adapters/table-settings.mjs";
import { answers } from "../../../src/cloudforest/adapters/answer-history.mjs";

export const buildSetupFixture =
	({ params, noop, gameData, chunks }) =>
	(query) => {
		const handlers = {};
		const storage = new Map();
		const box = {
			dataset: { page: "3", game: "last-card" },
			addEventListener(type, fn) {
				handlers[type] ??= [];
				handlers[type].push(fn);
			},
		};
		const state = {
			setupDialogElement: box,
			$: () => ({}),
			$$: () => [],
			PARAM: params,
			SEATS_PARAMETER: "seats",
			STORE_NOTICE: "notice",
			registerKeyAction: noop,
			address: new URLSearchParams(query),
			settings,
			savedGame,
			answers,
			gameData: gameData,
			isHiddenGameAddress: () => false,
			atob,
			Blob,
			DecompressionStream,
			Response,
			part: async (name) => chunks[name],
			window: {
				navigator: {},
				localStorage: {
					getItem: (key) => storage.get(key) ?? null,
					setItem: (key, value) => storage.set(key, value),
					get length() {
						return storage.size;
					},
					key: (index) => [...storage.keys()][index],
					removeItem: (key) => storage.delete(key),
				},
			},
		};
		Object.assign(
			state,
			runForestModules(
				[
					"features/setup/managers/address-opening.mjs",
					"features/setup/managers/areas.mjs",
					"features/setup/managers/answer-index.mjs",
					"features/setup/managers/lost-game.mjs",
					"features/setup/adapters/packed-json.mjs",
				],
				"\n({preferences,checkpoints});",
				state,
				{ skipInitializers: ["features/setup/managers/address-opening.mjs"] },
			),
		);
		return { state, storage, handlers };
	};
