// The motion specimen and family reference use the same chip markup.
import { renderWord } from '../../../build/locales.mjs';

const renderChip = (chipSample, className = '', attributes = '', count = chipSample.count) => `<button class="chip${className}" type="button"${attributes}><span>${renderWord(chipSample.name)}<span class="n">${count}</span></span></button>`;

export { renderChip };
