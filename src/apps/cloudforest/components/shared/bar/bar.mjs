// The body's opening: the skip link, the first stop, then the family's bar (scripts/build/bar.mjs), Cloud Forest the
// item marked current, in a header: the page's masthead stands inside its main, so the bar is its banner. Dressed by
// data-product alone.
import { bar as familyBar } from '../../../../../../scripts/build/bar.mjs';
import { T, used } from '../../../build/locales.mjs';
import { PAGE } from '../../../build/paths.mjs';

// `page` the body's own class, `skip` the skip link's word
const bar = (page, skip) => `<body class="${page ? page + ' ' : ''}ft-page">
<a class="skip" href="#main" data-label="${skip}">${T(skip)}</a>
${familyBar(PAGE, { banner: true, used })}

`;

export { bar };
