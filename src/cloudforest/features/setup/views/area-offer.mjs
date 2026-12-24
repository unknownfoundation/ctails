import {
	CAPTION_OFF,
	CAPTION_SWITCH,
	DECKS_FIELD,
	DRAW_ANIMAL_IMAGE,
	LENGTH_FIELD,
	NAME_INPUT,
	SET_CHOICE_CLASS,
	ANSWERS_INPUT,
	TIMER_INPUT,
	LENGTH_INPUT,
	DECKS_INPUT,
} from "../consts/setup-markup.mjs";

export function paintPressedAreas(chips, pressed) {
	for (const chip of chips) paintAreaPress(chip, pressed(chip));
}

export function paintAreaPress(chip, pressed) {
	chip.setAttribute("aria-pressed", String(pressed));
}

export function paintChosenSeats({
	dialog,
	selectElements,
	seatParameter,
	seatsValue,
}) {
	selectElements(`input[name="${seatParameter}"]`, dialog).find(
		(input) => input.value === seatsValue,
	).checked = true;
}

export function paintCaptionChoice({ dialog, findElement, visible, checked }) {
	const caption = findElement(CAPTION_SWITCH, dialog);
	caption.closest(".caption-setting").hidden = !visible;
	caption.checked = checked;
	findElement(CAPTION_OFF, dialog).checked = !caption.checked;
}

export function paintDraftNames({ dialog, selectElements, names, onName }) {
	selectElements(NAME_INPUT, dialog).forEach((field, index) => {
		field.value = names[index] || "";
		onName(field);
	});
}

export function paintDraftPortraits(dialog, selectElements, assignAnimal) {
	selectElements(DRAW_ANIMAL_IMAGE, dialog).forEach((image, index) => {
		assignAnimal(image, index, image.dataset.defaultAnimal);
	});
}

export function paintDraftRules({
	dialog,
	selectElements,
	way,
	answerSeconds,
}) {
	for (const input of selectElements(
		`input[name="${ANSWERS_INPUT}"]`,
		dialog,
	)) {
		input.checked = input.value === way;
	}
	for (const input of selectElements(`input[name="${TIMER_INPUT}"]`, dialog)) {
		input.checked = Number(input.value) === answerSeconds;
	}
}

export function paintUnavailableStart(start, dialog, findElement) {
	start.disabled = true;
	start.setAttribute("aria-disabled", "true");
	findElement(LENGTH_FIELD, dialog).hidden = true;
}

export function paintStartDisabled(start, disabled) {
	start.disabled = disabled;
}

export function paintStartAvailability(start, disabled) {
	if (disabled) start.setAttribute("aria-disabled", "true");
	else start.removeAttribute("aria-disabled");
}

export function paintOfferReason(dialog, findElement, reason) {
	const line = findElement(".start-reason", dialog);
	line.textContent = reason;
	line.hidden = !reason;
}

export function paintDeckChoices({
	dialog,
	findElement,
	selectElements,
	page,
	deckChoices,
	wanted,
}) {
	const field = findElement(DECKS_FIELD, dialog);
	field.hidden = !deckChoices;
	if (field.hidden) return;
	const choices = findElement(".deck-choices", field);
	paintNumberChoices({ choices, page, name: DECKS_INPUT, values: deckChoices });
	for (const input of selectElements("input", choices)) {
		input.checked = Number(input.value) === wanted;
	}
}

export function paintLengthChoices({
	dialog,
	findElement,
	selectElements,
	page,
	label,
	menu,
	unit,
	selectable,
	chosen,
}) {
	const field = findElement(LENGTH_FIELD, dialog);
	field.hidden = !menu.length;
	if (field.hidden) return;
	const legend = findElement("legend", field);
	legend.textContent = label;
	legend.dataset.label = `setup.${unit}`;
	const choices = findElement(".length-choices", field);
	paintNumberChoices({ choices, page, name: LENGTH_INPUT, values: menu, unit });
	for (const input of selectElements("input", choices)) {
		input.checked = Number(input.value) === chosen;
		input.disabled = !selectable.includes(Number(input.value));
	}
}

// Keep the checked control when a repaint offers the same choices.
function paintNumberChoices({ choices, page, name, values, unit = "" }) {
	const signature = `${unit}-${values.join("-")}`;
	if (choices.dataset.menu === signature) return;
	choices.replaceChildren(
		...values.map((value) => {
			const label = page.createElement("label"),
				input = page.createElement("input"),
				number = page.createElement("span");
			label.className = `${SET_CHOICE_CLASS} press-control`;
			number.className = "press-face";
			input.type = "radio";
			input.name = name;
			input.value = value;
			number.textContent = value;
			label.append(input, number);
			return label;
		}),
	);
	choices.dataset.menu = signature;
}
