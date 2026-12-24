// Both setup option groups use the same native radio control and disabled hint.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	LENGTH_OPTIONS,
	QUIZ_ICONS,
	TIME_OPTIONS,
} from "../consts/quiz-selectors.mjs";

export const renderSetupOptions = (name, options, formatWord) => {
	return options
		.map(
			({ value, label, checked, disabled }) =>
				'<label class="length-choice action-button quiet-button"' +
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
						formatHtmlText(formatWord("setup.lengthShort")) +
						"</span>"
					: "") +
				"</span></label>",
		)
		.join("");
};

export const paintSetupQuiz = (sheet, { area, name, marks, icons }) => {
	sheet.dataset.area = area;
	const heading = sheet.querySelector(".set-name");
	heading.textContent = name;
	for (const [mark, value] of marks) {
		if (value === null) heading.removeAttribute(mark);
		else heading.setAttribute(mark, value);
	}
	sheet.querySelector(QUIZ_ICONS).innerHTML = icons;
};

export const paintSetupLoad = ({
	start,
	status,
	load: { isReady, word, n: loadedCount, m: totalCount },
	writeWord,
}) => {
	start.disabled = !isReady;
	if (word) {
		writeWord(status, word, { n: loadedCount, m: totalCount });
		return;
	}
	status.textContent = "";
	status.removeAttribute("data-label");
	status.removeAttribute("data-label-fill");
};

export const paintSetupOptions = (sheet, { lengths, times, formatWord }) => {
	const options = sheet.querySelector(LENGTH_OPTIONS);
	options.closest("fieldset").hidden = lengths.length === 0;
	options.innerHTML = lengths.length
		? renderSetupOptions("len", lengths, formatWord)
		: "";
	sheet.querySelector(TIME_OPTIONS).innerHTML = renderSetupOptions(
		"time",
		times,
		formatWord,
	);
};
