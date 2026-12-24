// Return navigation runs in the page before the reader follows its Back link.
import { RULES_TABLE_FRAGMENT } from "../../consts/table-address.mjs";

// a press goes back through the history when the reader came from this site's own game page, else follows the link
export const renderRulesNavigationScript = () => `{
  // A file navigation supplies no referrer. Keep its departure in this history entry and restore the reading's fragment.
  const prefix='#${RULES_TABLE_FRAGMENT}';
  if(location.protocol==='file:'&&location.hash.startsWith(prefix)){
    const page=new URL(location.href);page.hash=location.hash.slice(prefix.length);
    history.replaceState({...history.state,forestRulesFromTable:true},'',page.href);
  }
  document.querySelector('.rules-back').addEventListener('click',event=>{
  const home=new URL('index.html',location.href),folder=home.pathname.slice(0,-'index.html'.length);
  let from=null;try{from=document.referrer?new URL(document.referrer):null;}catch{from=null;/* an unreadable referrer counts as none: the link leads home */}
  const fromGame=from&&from.origin===home.origin&&(from.pathname===home.pathname||from.pathname===folder);
  const fromFileTable=location.protocol==='file:'&&history.state?.forestRulesFromTable===true;
  if((!fromGame&&!fromFileTable)||history.length<2)return;
  event.preventDefault();history.back();});
}`;
