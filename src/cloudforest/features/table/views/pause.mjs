// A held game shows its elapsed time and gives the owl its own pointer target.
import { T, wordSpan } from "../../../pages/locales.mjs";
import { drawing, use } from "../../../pages/drawings.mjs";

import { CONFIG } from "../../../pages/page-settings.mjs";
import { resolveRulesFileName } from "../../rules/views/rules.mjs";

export const renderEndGameIcon = () => use("i-exit");

export default () => `<div class="cover" id="cover">
  <div class="pause-content" role="dialog" aria-labelledby="cover-h">
    <div class="pause-art">
      ${drawing("lantern")}
      <button class="pause-owl" data-animated-press type="button" tabindex="-1" aria-label="${T("cover.owl")}">${drawing("owl-asleep")}</button>
      <p class="pause-bubble" role="status"></p>
    </div>
    <h2 id="cover-h" class="sheet-title" tabindex="-1">${wordSpan("timer.paused")}</h2>
    <p class="pause-clock"><span class="visually-hidden">${wordSpan("clock.elapsed")}</span><time class="game-elapsed"></time></p>
    <p class="cover-owl"><span class="pause-pointer">${wordSpan("cover.tap")}</span><span class="pause-keyboard">${wordSpan("cover.keyboard")}</span></p>
    <div class="pause-actions">
      <button class="action-button tool wood" type="button" data-paused-tool="end"><span>${renderEndGameIcon()}<span class="tool-word" data-label="tool.end">${T("tool.end")}</span></span></button>
      <a class="action-button tool wood" data-paused-tool="rules" href="${resolveRulesFileName(CONFIG.firstGame)}"><span>${use("i-rules")}<span class="tool-word" data-label="tool.rules">${T("tool.rules")}</span></span></a>
      <button class="action-button tool wood" type="button" data-go="resume"><span>${use("i-play")}<span class="tool-word" data-label="act.resume">${T("act.resume")}</span></span></button>
    </div>
    <p class="pause-reason" data-label="cover.slept" hidden>${T("cover.slept")}</p>
  </div>
</div>
<dialog id="leave" class="dialog-sheet dialog-sheet-confirmation leave" role="alertdialog" aria-labelledby="leave-h" aria-describedby="leave-owl">
  <header class="sheet-head"><h2 id="leave-h" data-label="leave.title">${T("leave.title")}</h2></header>
  <p id="leave-owl"></p>
  <footer class="dialog-sheet-actions dialog-sheet-actions-natural">
    <button class="action-button quiet-button" type="button" data-go="resume" data-page-main autofocus>${wordSpan("leave.keep")}</button>
    <button class="action-button quiet-button" type="button" data-go="replay">${wordSpan("leave.restart")}</button>
    <a class="action-button leave-button" href="index.html">${wordSpan("common.leave")}</a>
  </footer>
</dialog>
`;
