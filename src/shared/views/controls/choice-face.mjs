// Both verdict signs occupy the same space so row height stays stable when the answer appears.
const VERDICT_SIGNS =
	'<svg class="choice-sign" viewBox="0 0 20 20" focusable="false"><use class="choice-sign-right" href="#choice-right"/><use class="choice-sign-wrong" href="#choice-wrong"/></svg>';

export function choiceFace({ text, icon = "", note = "" }) {
	return (
		'<span class="choice-face"><span class="choice-mark" aria-hidden="true">' +
		VERDICT_SIGNS +
		"</span>" +
		icon +
		'<span class="choice-words"><span class="choice-text">' +
		text +
		"</span>" +
		note +
		"</span></span>"
	);
}
