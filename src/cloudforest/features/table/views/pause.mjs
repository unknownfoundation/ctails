// A held game shows its elapsed time and gives the owl its own pointer target.
export const renderEndGameIcon = (use) => use("i-exit");

export const renderPause = ({
	renderWord,
	renderWordSpan,
	drawing,
	use,
	rulesAddress,
}) => `<div class="cover" id="cover">
  <div class="pause-content" role="dialog" aria-labelledby="cover-h">
    <div class="pause-art">
      ${drawing("lantern")}
      <button class="pause-owl" data-animated-press type="button" tabindex="-1" aria-label="${renderWord("cover.owl")}">${drawing("owl-asleep")}</button>
      <p class="pause-bubble" role="status"></p>
    </div>
    <h2 id="cover-h" class="sheet-title" tabindex="-1">${renderWordSpan("timer.paused")}</h2>
    <p class="pause-clock"><span class="visually-hidden">${renderWordSpan("clock.elapsed")}</span><time class="game-elapsed"></time></p>
    <p class="cover-owl"><span class="pause-pointer">${renderWordSpan("cover.tap")}</span><span class="pause-keyboard">${renderWordSpan("cover.keyboard")}</span></p>
    <div class="pause-actions">
      <button class="action-button tool wood" type="button" data-paused-tool="end"><span>${renderEndGameIcon(use)}<span class="tool-word" data-label="tool.end">${renderWord("tool.end")}</span></span></button>
      <a class="action-button tool wood" data-paused-tool="rules" href="${rulesAddress}"><span>${use("i-rules")}<span class="tool-word" data-label="tool.rules">${renderWord("tool.rules")}</span></span></a>
      <button class="action-button tool wood" type="button" data-go="resume"><span>${use("i-play")}<span class="tool-word" data-label="act.resume">${renderWord("act.resume")}</span></span></button>
    </div>
    <p class="pause-reason" data-label="cover.slept" hidden>${renderWord("cover.slept")}</p>
  </div>
</div>
<dialog id="leave" class="dialog-sheet dialog-sheet-confirmation leave" role="alertdialog" aria-labelledby="leave-h" aria-describedby="leave-owl">
  <header class="sheet-head"><h2 id="leave-h" data-label="leave.title">${renderWord("leave.title")}</h2></header>
  <p id="leave-owl"></p>
  <footer class="dialog-sheet-actions dialog-sheet-actions-natural">
    <button class="action-button quiet-button" type="button" data-go="resume" data-page-main autofocus>${renderWordSpan("leave.keep")}</button>
    <button class="action-button quiet-button" type="button" data-go="replay">${renderWordSpan("leave.restart")}</button>
    <a class="action-button leave-button" href="index.html">${renderWordSpan("common.leave")}</a>
  </footer>
</dialog>
`;
