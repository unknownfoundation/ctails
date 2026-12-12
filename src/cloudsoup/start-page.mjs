// Start the reference page in the order its controls and address depend on.
import { initializeReferencePage } from "./reference-page.mjs";
import { bindPageNotices } from "../shared/interaction/page-notices.mjs";
import { bindSiteBar } from "../shared/interaction/hold-site-bar.mjs";
import { bindPhoneLayers } from "./managers/navigation/phone-layers.mjs";
import { bindSearch, dismissSearchResults } from "./managers/search/search.mjs";
import { bindAbout } from "./managers/navigation/about.mjs";
import { bindLayerKeys } from "./managers/navigation/layer-keys.mjs";
import { bindPageClicks } from "./managers/navigation/page-clicks.mjs";
import { bindPanelTabs } from "./managers/navigation/panel-tabs.mjs";
import { bindComparisonTables } from "./managers/scene/fit-comparison-tables.mjs";
import { bindHistory } from "./managers/navigation/history.mjs";
import { openFromAddress } from "./managers/navigation/start-from-address.mjs";
import { bindBowlLetters } from "./managers/scene/bowl-letters.mjs";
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
