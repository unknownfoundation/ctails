// Both choice groups use the same native radio control and disabled hint.
import { escapeHtml } from "../../../../src/shared/lib/escape.mjs";
export function renderRadios(name, choices, say) {
	return choices
		.map(
			({ value, label, checked, disabled }) =>
				'<label class="len-choice btn btn-quiet"' +
				(disabled ? ' aria-disabled="true"' : "") +
				'><input type="radio" name="' +
				name +
				'" value="' +
				value +
				'"' +
				(checked ? " checked" : "") +
				(disabled ? " disabled" : "") +
				"><span>" +
				escapeHtml(label) +
				(disabled
					? '<span class="vh">, ' +
						escapeHtml(say("setup.lengthShort")) +
						"</span>"
					: "") +
				"</span></label>",
		)
		.join("");
}

export function copyQuizName(target, source) {
	target.textContent = source.textContent;
	for (const mark of ["data-field", "data-label"]) {
		const value = source.getAttribute(mark);
		if (value === null) target.removeAttribute(mark);
		else target.setAttribute(mark, value);
	}
}
