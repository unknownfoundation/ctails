// A held game shows its elapsed time and gives the owl its own pointer target.
import { T, wordSpan } from '../../../build/locales.mjs';
import { drawing } from '../../../build/drawings.mjs';
import { CONFIG } from '../../../build/config.mjs';
import { rulesFile } from '../../shared/rules/rules.mjs';

export default () => `<div class="cover" id="cover">
  <div class="pause-content" role="dialog" aria-labelledby="cover-h">
    <div class="pause-art">
      ${drawing('lantern-out')}
      <button class="pause-owl" data-animated-press type="button" tabindex="-1" aria-label="${T('cover.owl')}">${drawing('owl-asleep')}</button>
      <p class="pause-bubble" role="status"></p>
    </div>
    <h2 id="cover-h" class="sheet-title" tabindex="-1">${wordSpan('timer.paused')}</h2>
    <p class="pause-clock"><span class="vh">${wordSpan('clock.elapsed')}</span><time class="game-elapsed"></time></p>
    <p class="cover-owl"><span class="pause-pointer">${wordSpan('cover.tap')}</span><span class="pause-keyboard">${wordSpan('cover.keyboard')}</span></p>
    <div class="pause-actions">
      <button class="btn wood btn-leave" type="button" data-paused-tool="leave"><span>${wordSpan('tool.end')}</span></button>
      <a class="btn wood" data-paused-tool="rules" href="${rulesFile(CONFIG.firstGame)}"><span>${wordSpan('tool.rules')}</span></a>
      <button class="btn wood" type="button" data-go="resume"><span>${wordSpan('act.resume')}</span></button>
    </div>
    <p class="pause-reason" data-label="cover.slept" hidden>${T('cover.slept')}</p>
  </div>
</div>
<dialog id="leave" class="family-sheet family-sheet-confirmation leave" role="alertdialog" aria-labelledby="leave-h">
  <header class="sheet-head"><h2 id="leave-h" data-label="leave.title">${T('leave.title')}</h2></header>
  <footer class="family-sheet-actions family-sheet-actions-natural">
    <button class="btn btn-quiet" type="button" data-go="resume" data-family-main autofocus>${wordSpan('leave.keep')}</button>
    <button class="btn btn-quiet" type="button" data-go="replay">${wordSpan('leave.restart')}</button>
    <a class="btn btn-leave" href="index.html">${wordSpan('common.leave')}</a>
  </footer>
</dialog>
`;
