// Return navigation runs in the page before the reader follows its Back link.
import { HOME_PAGE } from "../../consts/resource-addresses.mjs";
import { RULES_TABLE_FRAGMENT } from "../../consts/table-address.mjs";
import { RULES_BACK_CLASS } from "./consts/rules-markup.mjs";

// a press goes back through the history when the reader came from this site's own game page, else follows the link
export const renderRulesNavigationScript = () => `{
  // A file navigation supplies no referrer. Keep its departure in this history entry and restore the reading's fragment.
  const prefix='#${RULES_TABLE_FRAGMENT}';
  if(location.protocol==='file:'&&location.hash.startsWith(prefix)){
    const page=new URL(location.href);page.hash=location.hash.slice(prefix.length);
    history.replaceState({...history.state,forestRulesFromTable:true},'',page.href);
  }
  document.querySelector('.${RULES_BACK_CLASS}').addEventListener('click',event=>{
  const home=new URL('${HOME_PAGE}',location.href),folder=home.pathname.slice(0,-'${HOME_PAGE}'.length);
  const from=document.referrer?new URL(document.referrer):null;
  const fromGame=from&&from.origin===home.origin&&(from.pathname===home.pathname||from.pathname===folder);
  const fromFileTable=location.protocol==='file:'&&history.state?.forestRulesFromTable===true;
  if((!fromGame&&!fromFileTable)||history.length<2)return;
  event.preventDefault();history.back();});
}`;
