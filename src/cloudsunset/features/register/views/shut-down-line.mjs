// The line at the head of Ended: what has ended by the date chosen, folded to one line that opens to its rows;
// empty and hidden until the page's script moves the day past an end date.

function renderShutDownLine() {
	return (
		'<details class="gone-by" hidden><summary><span class="gone-by-words"></span>' +
		'<span class="group-knob" aria-hidden="true"></span></summary><ol class="rows"></ol></details>'
	);
}

export { renderShutDownLine };
