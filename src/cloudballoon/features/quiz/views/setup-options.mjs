// Both choice groups use the same native radio control and disabled hint.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	LENGTH_CHOICES,
	QUIZ_ICONS,
	TIME_CHOICES,
} from "../consts/quiz-selectors.mjs";
export function renderRadios(name, choices, say) {
	return choices
		.map(
			({ value, label, checked, disabled }) =>
				'<label class="len-choice action-button quiet-button"' +
				(disabled ? ' aria-disabled="true"' : "") +
				'><input type="radio" name="' +
				name +
				'" value="' +
				value +
				'"' +
				(checked ? " checked" : "") +
				(disabled ? " disabled" : "") +
				"><span>" +
				formatHtmlText(label) +
				(disabled
					? '<span class="visually-hidden">, ' +
						formatHtmlText(say("setup.lengthShort")) +
						"</span>"
					: "") +
				"</span></label>",
		)
		.join("");
}

export function paintSetupQuiz(sheet, { area, name, marks, icons }) {
	sheet.dataset.area = area;
	const heading = sheet.querySelector(".set-name");
	heading.textContent = name;
	for (const [mark, value] of marks) {
		if (value === null) heading.removeAttribute(mark);
		else heading.setAttribute(mark, value);
	}
	sheet.querySelector(QUIZ_ICONS).innerHTML = icons;
}

export function paintSetupLoad(start, status, { isReady, word, n, m }, put) {
	start.disabled = !isReady;
	if (word) {
		put(status, word, { n, m });
		return;
	}
	status.textContent = "";
	status.removeAttribute("data-label");
	status.removeAttribute("data-label-fill");
}

export function paintSetupOptions(sheet, { lengths, times, say }) {
	const options = sheet.querySelector(LENGTH_CHOICES);
	options.closest("fieldset").hidden = lengths.length === 0;
	options.innerHTML = lengths.length ? renderRadios("len", lengths, say) : "";
	sheet.querySelector(TIME_CHOICES).innerHTML = renderRadios(
		"time",
		times,
		say,
	);
}
