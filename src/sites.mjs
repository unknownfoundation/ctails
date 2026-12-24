// Match the order in the family bar. The Node registry loads a renderer only when it is called.
import { PAGE_CONFIG as soupPages } from "./cloudsoup/build/config.mjs";
import { PAGE_CONFIG as balloonPages } from "./cloudballoon/build/config.mjs";
import {
	COMPONENT_STYLE_FILE,
	PAGE_CONFIG as forestPages,
	SCREEN_STYLE_FILE,
} from "./cloudforest/build/config.mjs";
import { TABLE_STYLE_FILE } from "./cloudforest/consts/resource-addresses.mjs";
import { PAGE_CONFIG as sunsetPages } from "./cloudsunset/build/config.mjs";

export const DATA_FOLDER = "data";
export const FAMILY_FOLDER = "src/shared";
export const SOURCE_FOLDER = "src";

// A locale's physical name can differ from its published word namespace.
export const LOCALE_NAMESPACE_ALIASES = Object.freeze({
	"shared/locales/control": "common",
	"cloudforest/locales/action": "act",
	"cloudforest/locales/game-description": "gamedescription",
});

export const SITES = Object.freeze({
	cloudsoup: Object.freeze({
		config: soupPages,
		pageRegistry: "src/cloudsoup/page-registry.mjs",
		styles: Object.freeze({
			entry: "src/cloudsoup/styles/app.css",
		}),
		scripts: Object.freeze({
			entry: "src/cloudsoup/app.mjs",
		}),
		renderPages: async ({ settings, argumentsList, readStamp, pageAssets }) =>
			(await import("./cloudsoup/build/render-pages.mjs")).renderPages({
				settings,
				argumentsList,
				readStamp,
				pageAssets,
			}),
	}),
	cloudballoon: Object.freeze({
		config: balloonPages,
		pageRegistry: "src/cloudballoon/page-registry.mjs",
		styles: Object.freeze({
			entry: "src/cloudballoon/styles/app.css",
		}),
		scripts: Object.freeze({
			entry: "src/cloudballoon/app.mjs",
		}),
		renderPages: async ({ settings, argumentsList, readStamp, pageAssets }) =>
			(await import("./cloudballoon/build/render-pages.mjs")).renderPages({
				settings,
				argumentsList,
				readStamp,
				pageAssets,
			}),
	}),
	cloudforest: Object.freeze({
		config: forestPages,
		pageRegistry: "src/cloudforest/page-registry.mjs",
		styles: Object.freeze({
			entry: "src/cloudforest/styles/app.css",
		}),
		scripts: Object.freeze({
			entry: "src/cloudforest/app.mjs",
			deferred: Object.freeze({
				entry: "src/cloudforest/deferred-table.mjs",
			}),
		}),
		screenStyles: Object.freeze({
			[COMPONENT_STYLE_FILE]: "src/cloudforest/styles/components.css",
			[TABLE_STYLE_FILE]: "src/cloudforest/styles/table.css",
			[SCREEN_STYLE_FILE]: "src/cloudforest/styles/screens.css",
		}),
		renderPages: async ({ settings, argumentsList, readStamp, pageAssets }) =>
			(await import("./cloudforest/build/render-pages.mjs")).renderPages({
				settings,
				argumentsList,
				readStamp,
				pageAssets,
			}),
	}),
	cloudsunset: Object.freeze({
		config: sunsetPages,
		pageRegistry: "src/cloudsunset/page-registry.mjs",
		styles: Object.freeze({
			entry: "src/cloudsunset/styles/app.css",
		}),
		scripts: Object.freeze({
			entry: "src/cloudsunset/app.mjs",
		}),
		renderPages: async ({ settings, argumentsList, readStamp, pageAssets }) =>
			(await import("./cloudsunset/build/render-pages.mjs")).renderPages({
				settings,
				argumentsList,
				readStamp,
				pageAssets,
			}),
	}),
});

export const FAMILY_ENTRIES = Object.freeze({
	siteBar: "src/shared/navigation/site-bar.html",
	siteFoot: "src/shared/navigation/foot.html",
	keyboard: "src/shared/config/keyboard.mjs",
	robots: "src/shared/config/robots-agents.mjs",
	partsLoader: "src/shared/parts/write-parts-loader.mjs",
	soundPreference: "src/shared/sound/sound-preference.mjs",
	pressSound: "src/shared/sound/bind-press.mjs",
});
