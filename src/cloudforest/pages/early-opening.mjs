// Mark a restoring table before styles so the catalogue does not flash.
import { buildReviewQuerySource } from "../../shared/build/review-addresses.mjs";
import { savedGameOpeningScript } from "../adapters/checkpoint-store.mjs";

import { SCREEN_CLASSES } from "./page-settings.mjs";
import { installScreenClass } from "../features/table/managers/screen-binding.mjs";
import {
	findPhoneDialogClass,
	findScreenClass,
} from "../features/table/managers/screen-class.mjs";
import { listTableAddressParameters } from "../adapters/address.mjs";
import { readRegisteredQueries } from "../../shared/build/read-registered-queries.mjs";
import { fileURLToPath } from "node:url";

export const renderEarlyOpeningScript = () => `(() => {
  const root=document.documentElement, query=${buildReviewQuerySource(process.env)};
  let table=!query.has('step') && query.get('screen')!=='setup' &&
    ${JSON.stringify(tableAddressParameters())}.some(key=>query.has(key));
  if (!query.size) table=${savedGameOpeningScript()};
  if (table) {
    root.dataset.openingTable='';
    addEventListener('error',()=>{ delete root.dataset.openingTable; },{capture:true,once:true});
  }
})();`;

export const renderScreenClassScript = () =>
	`(${installScreenClass})(${JSON.stringify(SCREEN_CLASSES)},${findScreenClass},${findPhoneDialogClass})`;

function tableAddressParameters() {
	const file = fileURLToPath(new URL("../pages.mjs", import.meta.url));
	const { pageParams } = readRegisteredQueries(file);
	return listTableAddressParameters(
		Object.fromEntries([...pageParams].map((name) => [name, name])),
	);
}
