// Setup, leave, pause and About sheets.
import { E } from '../../build/html.mjs';
import { L, say, ABOUT } from '../../build/locales.mjs';
import { drawing } from '../../build/drawings.mjs';
import { ABOUT_CREDITS, QUIZ } from '../../build/content.mjs';
import { maker } from '../../../../family/components/about/maker.mjs';
import { awsDocumentation, awsLicences, bundledCredits } from '../../../../family/components/about/credits.mjs';
import { renderAboutBody } from '../../../../family/components/about/about.mjs';
import { renderConfirmationSheet, renderReadingSheet, renderRuledSheetActions } from '../../../../family/components/sheet/sheet.mjs';
import { renderNamedSourceLink } from '../../../../family/components/source-links/source-links.mjs';

function outLink(address, title) {
  if (/(^|\.)aws\.amazon\.com$/.test(new URL(address).hostname)) {
    const [, label] = title.match(/data-label="([^"]+)"/);
    return renderNamedSourceLink({ source: { address, label, name: say(label) }, word: say, escape: E });
  }
  return `<a href="${E(address)}" target="_blank" rel="noopener">${title} ${L('common.newTab', {}, 'span', ' class="vh"')}</a>`;
}

const attribution = { product: 'cloudballoon', ...ABOUT_CREDITS, word: key =>
  L(key === 'credits.textLicence' ? 'attribution.documentationLicence' : key), outLink };
const creditRow = (term, content) => `${L(term, {}, 'dt')}<dd>${content}</dd>`;
function credits() {
  return awsLicences(attribution) + bundledCredits(attribution)
    + `<ul class="credits"><li class="credit"><h4>${L('credits.own')}</h4><dl>${[
      creditRow('credits.what', L('credits.ownWhat')),
      creditRow('credits.credit', L('common.maker')),
      creditRow('credits.licence', L('credits.ownLicence')),
    ].join('')}</dl></li></ul>`;
}

function aboutSheet() {
  const body = renderAboutBody({ id: 'd-about', about: ABOUT, product: 'cloudballoon', label: L,
    facts: awsDocumentation(attribution).replace('<p>', '<p class="source-links">'),
    privacy: L('about.parts.privacy.cloudballoon', {}, 'p'), credits: credits(),
    maker: maker(ABOUT.foot.makerAddress, L, outLink) });
  return renderReadingSheet({ id: 'd-about', heading: L('about.project'), close: L('common.close'), body,
    initiallyOpen: true, ruledActions: true });
}

function setupActions() {
  return renderRuledSheetActions([
    `<button class="btn btn-quiet" type="button" data-do="back">${L('common.back')}</button>`,
    `<button class="btn btn-quiet btn-mark" type="button" data-do="retry-load" data-family-main hidden><span>${drawing('reset')}${L('setup.retry')}</span></button>`,
    `<button class="btn" type="button" data-do="start" data-family-main>${L('setup.start')}</button>`,
  ].join(''));
}

const dialogs = () => `  <dialog class="family-sheet family-sheet-confirmation" id="d-set" aria-labelledby="d-set-heading" data-area="${E(QUIZ.id)}">
    ${L('setup.title', {}, 'h2', ' id="d-set-heading" tabindex="-1"')}
    <div class="set-fields">
      <div class="set-load"><span class="set-load-space" aria-hidden="true">${L('setup.failedCatalogue')}</span><span role="status"></span></div>
      <p class="set-what"><span class="qz-icons" aria-hidden="true"></span><b class="set-name" data-field="${E(QUIZ.field)}">${E(QUIZ.name)}</b></p>
      <fieldset class="set-len" hidden>${L('setup.length', {}, 'legend')}<div class="len-choices"></div></fieldset>
      <fieldset class="set-len set-time">${L('timer.toAnswer', {}, 'legend')}<div class="len-choices time-choices"></div></fieldset>
    </div>
    ${setupActions()}
  </dialog>
  ${renderConfirmationSheet({ id: 'd-leave', question: L('leave.title'), consequence: L('leave.consequence'), urgent: true, compactActions: true, ruledActions: true,
    safe: { label: L('leave.stay'), action: 'stay' }, commit: { label: L('leave.go'), action: 'leave' } })}
  <dialog class="family-sheet family-sheet-confirmation" id="d-away" aria-labelledby="d-away-heading">
    ${L('timer.paused', {}, 'h2', ' id="d-away-heading" tabindex="-1"')}
    ${renderRuledSheetActions(`<button class="btn" type="button" data-do="resume" data-family-main>${L('timer.resume')}</button>`)}
  </dialog>
  ${aboutSheet()}`;

export { dialogs };
