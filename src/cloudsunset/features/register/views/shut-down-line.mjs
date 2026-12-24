// The line at the head of Ended: what has ended by the date chosen, folded to one line that opens to its rows;
// empty and hidden until the page's script moves the day past an end date.

import { GROUP_GONE_BY } from "../../../consts/register-vocabulary.mjs";

function renderShutDownLine() {
	return (
		`<details class="${GROUP_GONE_BY}" hidden><summary><span class="gone-by-words"></span>` +
		'<span class="group-knob" aria-hidden="true"></span></summary><ol class="rows"></ol></details>'
	);
}

export { renderShutDownLine };
