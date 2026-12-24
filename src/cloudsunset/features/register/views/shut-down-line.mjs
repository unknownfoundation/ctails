// The line at the head of Ended: what has ended by the date chosen, folded to one line that opens to its rows;
// empty and hidden until the page's script moves the day past an end date.

import { ENDED_BY_GROUP } from "../../../consts/register-vocabulary.mjs";
import { ROWS_CLASS } from "../consts/register-selectors.mjs";

const renderShutDownLine = () => {
	return (
		`<details class="${ENDED_BY_GROUP}" hidden><summary><span class="gone-by-words"></span>` +
		`<span class="group-knob" aria-hidden="true"></span></summary><ol class="${ROWS_CLASS}"></ol></details>`
	);
};

export { renderShutDownLine };
