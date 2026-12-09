// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
// Supply the ending shell. The accepted table supplies every result written into it.
import { T } from '../../../../../cloudforest/build/locales.mjs';
import { mastheadHome } from '../../../../../cloudforest/views/masthead.mjs';

export default () => `<section class="screen end" id="end" aria-labelledby="end-h" hidden>
  <div class="screen-in">
    <header class="end-heading">
      ${mastheadHome()}
      <h1 id="end-h" tabindex="-1"><span class="end-winner"></span><span class="end-game-line"><span class="end-game"></span><span class="end-time"></span><span class="end-turns"></span></span></h1>
      <p class="end-owl"></p>
    </header>
    <div class="end-places"></div>
    <div class="family-sheet-actions family-sheet-actions-natural">
      <a class="btn btn-leave" id="end-other" href="index.html"><span data-label="leave.other">${T('leave.other')}</span></a>
      <button class="btn" id="end-again" type="button"><span data-label="leave.again">${T('leave.again')}</span></button>
    </div>
    <section class="panel end-misses" aria-labelledby="ms-h" hidden>
      <h2 id="ms-h" data-label="end.missed">${T('end.missed')}</h2>
      <ol class="missed"></ol>
    </section>
  </div>
</section>
`;
