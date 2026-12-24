// Mark a restoring table before styles so the catalogue does not flash.
import {
	buildReviewEnvironment,
	buildReviewQuerySource,
} from "../../../shared/build/review-addresses.mjs";
import { listTableAddressParameters } from "../../adapters/address.mjs";
import {
	CURRENT_GAME_KEY,
	listCheckpointKeys,
} from "../../adapters/checkpoint-keys.mjs";
import { hasSavedGame } from "../../adapters/checkpoint-store.mjs";
import { PAGE_SCREEN } from "../../consts/game-vocabulary.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";

const renderSavedGameOpeningScript = () => {
	return (
		"(" +
		hasSavedGame.toString() +
		")(window," +
		JSON.stringify(CURRENT_GAME_KEY) +
		"," +
		JSON.stringify(listCheckpointKeys()) +
		")"
	);
};

export const renderEarlyOpeningScript = (reviewAddresses) => `(() => {
  const root=document.documentElement, query=${buildReviewQuerySource(buildReviewEnvironment({}, { reviewAddresses }))};
  let table=!query.has('${readForestParameterNames().step}') && query.get('${readForestParameterNames().screen}')!=='${PAGE_SCREEN.setup}' &&
    ${JSON.stringify(listTableAddressParameters(readForestParameterNames()))}.some(key=>query.has(key));
  if (!query.size) table=${renderSavedGameOpeningScript()};
  if (table) {
    root.dataset.openingTable='';
    addEventListener('error',()=>{ delete root.dataset.openingTable; },{capture:true,once:true});
  }
})();`;
