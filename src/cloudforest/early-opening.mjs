// Mark a restoring table before styles so the catalogue does not flash.
import { reviewQuerySource } from "../../scripts/build/review-addresses.mjs";
import { savedGameOpeningScript } from "./adapters/checkpoint-store.mjs";

import { SCREEN_CLASSES } from "./pages/page-settings.mjs";
import { installScreenClass } from "./managers/scene/screen-binding.mjs";
import {
	findPhoneDialogClass,
	findScreenClass,
} from "./managers/scene/screen-class.mjs";
const TABLE_PARAMS = ["state", "screen", "game", "seats", "turn", "critter"];
export const EARLY = `(() => {
  const root=document.documentElement, query=${reviewQuerySource(process.env)};
  let table=!query.has('step') && query.get('screen')!=='setup' &&
    ${JSON.stringify(TABLE_PARAMS)}.some(key=>query.has(key));
  if (!query.size) table=${savedGameOpeningScript()};
  if (table) {
    root.dataset.openingTable='';
    addEventListener('error',()=>{ delete root.dataset.openingTable; },{capture:true,once:true});
  }
})();`;

export const SCREEN_CLASS_SCRIPT = `(${installScreenClass})(${JSON.stringify(SCREEN_CLASSES)},${findScreenClass},${findPhoneDialogClass})`;
