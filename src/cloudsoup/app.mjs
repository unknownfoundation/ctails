// Start the reference page in the order its controls and address depend on.
import { initializeReferencePage } from "./adapters/reference-page.mjs";
import { bindPageNotices } from "../shared/interaction/page-notices.mjs";
import { bindSiteBar } from "../shared/interaction/hold-site-bar.mjs";
import { bindPhoneLayers } from "./features/phone-layers/managers/phone-layers.mjs";
import {
	bindSearch,
	dismissSearchResults,
} from "./features/search/search-manager.mjs";
import { bindAbout } from "./features/about/about-manager.mjs";
import { bindLayerKeys } from "./features/phone-layers/managers/layer-keys.mjs";
import { bindPageClicks } from "./features/reference/managers/page-clicks.mjs";
import { bindPanelTabs } from "./features/reference/managers/panel-tabs.mjs";
import { bindComparisonTables } from "./features/reference/managers/fit-comparison-tables.mjs";
import { bindHistory } from "./features/reference/managers/history.mjs";
import { openFromAddress } from "./features/reference/managers/start-from-address.mjs";
import { bindBowlLetters } from "./features/reference/managers/bowl-letters.mjs";
import { bindKeyboard } from "../shared/interaction/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/interaction/scrollbar-room.mjs";

export function startPage(settings) {
	initializeReferencePage();
	bindKeyboard(settings.familyBindings, settings.productBindings);
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	bindPhoneLayers(dismissSearchResults);
	bindSearch();
	bindAbout();
	bindLayerKeys();
	bindPageClicks();
	bindPanelTabs();
	bindComparisonTables();
	bindHistory();
	openFromAddress(settings);
	bindBowlLetters();
}
