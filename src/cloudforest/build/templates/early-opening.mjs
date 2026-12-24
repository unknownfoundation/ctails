// Mark a restoring table before styles so the catalogue does not flash.
import { buildReviewQuerySource } from "../../../shared/build/review-addresses.mjs";
import { renderSavedGameOpeningScript } from "../../adapters/checkpoint-store.mjs";

import { listTableAddressParameters } from "../../adapters/address.mjs";
import { readRegisteredQueries } from "../../../shared/build/read-registered-queries.mjs";
import { fileURLToPath } from "node:url";

export const renderEarlyOpeningScript = () => `(() => {
  const root=document.documentElement, query=${buildReviewQuerySource(process.env)};
  let table=!query.has('step') && query.get('screen')!=='setup' &&
    ${JSON.stringify(readTableAddressParameters())}.some(key=>query.has(key));
  if (!query.size) table=${renderSavedGameOpeningScript()};
  if (table) {
    root.dataset.openingTable='';
    addEventListener('error',()=>{ delete root.dataset.openingTable; },{capture:true,once:true});
  }
})();`;

function readTableAddressParameters() {
	const file = fileURLToPath(
		new URL("../../page-registry.mjs", import.meta.url),
	);
	const { pageParameters } = readRegisteredQueries(file);
	return listTableAddressParameters(
		Object.fromEntries([...pageParameters].map((name) => [name, name])),
	);
}
