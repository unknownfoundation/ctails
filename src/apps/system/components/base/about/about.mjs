// The two System sheets credit the Foundation and shared assets in the same place.
import { T } from '../../../build/locales.mjs';
import { ABOUT_LINKS } from '../../../build/config.mjs';
import { E } from '../../../../../../scripts/build/escape.mjs';
import { maker } from '../../../../../shared/views/windows/maker-link.mjs';

export function aboutFoot({ serviceIcons = false } = {}) {
  const link = (address, name) => `<a href="${E(address)}" target="_blank" rel="noopener">${name}<span class="vh"> ${T('common.newTab')}</span></a>`;
  const icons = serviceIcons ? `<p>${T('about.serviceArtwork', {
    icons: link(ABOUT_LINKS.architectureIcons, T('credits.architectureIcons')),
    terms: link(ABOUT_LINKS.awsSiteTerms, T('attribution.siteTerms')),
  })}</p>\n  ` : '';
  return `<footer class="sh-wrap sh-foot" id="about">
  <h2>${T('about.foot.button')}</h2>
  <p>${T('credits.codeLicence')}</p>
  <p>${T('about.parts.unofficial.text')}</p>
  <p>${T('credits.textLicence')} ${link(ABOUT_LINKS.documentationLicence, T('credits.ownLicence'))}.</p>
  <p>${T('about.fonts')} ${link(ABOUT_LINKS.fontsLicence, T('credits.facesLicence'))}.</p>
  ${icons}${maker(T('about.foot.makerAddress'), T, link)}
</footer>`;
}
