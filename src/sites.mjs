// Match the order in the family bar. The Node registry loads a renderer only when it is called.
import { PAGE_CONFIG as soupPages } from "./cloudsoup/pages/config.mjs";
import { PAGE_CONFIG as balloonPages } from "./cloudballoon/pages/config.mjs";
import {
	COMPONENT_STYLE_FILE,
	PAGE_CONFIG as forestPages,
	SCREEN_STYLE_FILE,
} from "./cloudforest/pages/config.mjs";
import { TABLE_STYLE_FILE } from "./cloudforest/pages/resource-addresses.mjs";
import { PAGE_CONFIG as sunsetPages } from "./cloudsunset/pages/config.mjs";
export const SITES = Object.freeze({
	cloudsoup: Object.freeze({
		config: soupPages,
		styles: Object.freeze({
			entry: "src/cloudsoup/styles/app.css",
		}),
		scripts: Object.freeze({
			entry: "src/cloudsoup/app.mjs",
		}),
		renderPages: async (settings, args) =>
			(await import("./cloudsoup/pages/render-pages.mjs")).renderPages(
				settings,
				args,
			),
	}),
	cloudballoon: Object.freeze({
		config: balloonPages,
		styles: Object.freeze({
			entry: "src/cloudballoon/styles/app.css",
		}),
		scripts: Object.freeze({
			entry: "src/cloudballoon/app.mjs",
		}),
		renderPages: async (settings, args) =>
			(await import("./cloudballoon/pages/render-pages.mjs")).renderPages(
				settings,
				args,
			),
	}),
	cloudforest: Object.freeze({
		config: forestPages,
		styles: Object.freeze({
			entry: "src/cloudforest/styles/app.css",
		}),
		scripts: Object.freeze({
			entry: "src/cloudforest/app.mjs",
			deferred: Object.freeze({
				entry: "src/cloudforest/features/table/board-views.mjs",
			}),
		}),
		screenStyles: Object.freeze({
			[COMPONENT_STYLE_FILE]: "src/cloudforest/styles/components.css",
			[TABLE_STYLE_FILE]: "src/cloudforest/styles/table.css",
			[SCREEN_STYLE_FILE]: "src/cloudforest/styles/screens.css",
		}),
		renderPages: async (settings, args) =>
			(await import("./cloudforest/pages/render-pages.mjs")).renderPages(
				settings,
				args,
			),
	}),
	cloudsunset: Object.freeze({
		config: sunsetPages,
		styles: Object.freeze({
			entry: "src/cloudsunset/styles/app.css",
		}),
		scripts: Object.freeze({
			entry: "src/cloudsunset/app.mjs",
		}),
		renderPages: async (settings, args) =>
			(await import("./cloudsunset/pages/render-pages.mjs")).renderPages(
				settings,
				args,
			),
	}),
});

export const SOURCE_FOLDER = "src";
export const FAMILY_FOLDER = "src/shared";
export const DATA_FOLDER = "data";

export const FAMILY_ENTRIES = Object.freeze({
	keyboard: "src/shared/config/keyboard.json",
	robots: "src/shared/config/robots-agents.json",
	partsLoader: "src/shared/features/loader.mjs",
	soundPreference: "src/shared/sound/sound-preference.mjs",
	pressSound: "src/shared/press-sound.mjs",
});
