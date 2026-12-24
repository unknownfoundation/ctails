// Immediate day projection while the range input is held.
import { DAYS_LEFT_WORD } from "../../../consts/register-vocabulary.mjs";

export const paintDateAnnotations = (annotations) => {
	for (const {
		binding,
		daysText,
		daysLeft,
		urgency,
		labelText,
		labelKey,
		isVisible,
	} of annotations) {
		if (binding.days) {
			binding.days.textContent = daysText;
			if (daysText) {
				binding.days.dataset.label = DAYS_LEFT_WORD;
				binding.days.dataset.labelFill = JSON.stringify({ n: daysLeft });
			} else {
				delete binding.days.dataset.label;
				delete binding.days.dataset.labelFill;
			}
		}
		binding.element.dataset.soon = urgency;
		if (binding.label) {
			binding.label.textContent = labelText;
			binding.label.dataset.label = labelKey;
		}
		if (binding.isInNextList) binding.element.hidden = !isVisible;
	}
};

export const paintNextEmpty = (empty, visible) => {
	empty.hidden = !visible;
};

export const paintPeriodTile = (
	binding,
	{ passed, urgency, label, labelKey },
) => {
	binding.element.toggleAttribute("data-passed", passed);
	binding.element.dataset.soon = urgency;
	binding.verb.textContent = label;
	binding.verb.dataset.label = labelKey;
};

export const paintPlateUrgency = (plate, urgency) => {
	plate.element.dataset.soon = urgency;
};

export const paintLinePosition = (root, position) =>
	root.style.setProperty("--now-position", position);

export const paintSelectedDay = (
	{ root, input, backButton, times },
	{ text, day, moved },
) => {
	for (const { time, fillDay } of times) {
		time.textContent = text;
		time.dateTime = day;
		if (fillDay)
			time.parentElement.dataset.labelFill = JSON.stringify({
				date: { day: time.dateTime },
			});
	}
	root.toggleAttribute("data-moved", moved);
	input.setAttribute("aria-valuetext", text);
	backButton.disabled = !moved;
};

export const paintPeriodLabel = (target, { text, markup }) => {
	if (text === undefined) target.innerHTML = markup;
	else target.textContent = text;
};

export const paintPeriodFacts = (button) => {
	const facts = button.previousElementSibling;
	button.querySelector(".cell-facts").prepend(...facts.childNodes, " ");
	facts.remove();
};

export const paintPeriodJump = (button) => {
	button.hidden = false;
};
