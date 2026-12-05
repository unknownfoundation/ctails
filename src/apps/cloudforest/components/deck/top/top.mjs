// A game's rules page, its head: the game's name and the green Back. Back returns where the reader came from: the
// playing table (whose saved game the browser's history holds) or "Choose a game"; opened from anywhere else it goes to
// "Choose a game". The page is drawn in the game's engine, so the game's cards on it look as its table draws them.
import { T } from '../../../build/locales.mjs';
import { use } from '../../../build/drawings.mjs';

// a press goes back through the history when the reader came from this site's own game page, else follows the link
const RETURN_SCRIPT = `{
  // A file navigation supplies no referrer. Keep its departure in this history entry and restore the reading's fragment.
  const prefix='#from-table:';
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

export default game => `<main id="main" class="sheet" data-engine="${game}">
  <header class="sheet-head">
    <div class="title">
      <h1 data-label="game.${game}">${T('game.' + game)}</h1>
    </div>
    <a class="btn tool wood rules-back" href="index.html"><span>${use('i-back')}<span class="tool-word" data-label="common.back">${T('common.back')}</span></span></a>
  </header>
  <script>${RETURN_SCRIPT}</script>

`;
