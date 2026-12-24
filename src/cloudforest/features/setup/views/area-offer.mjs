import {
	CAPTION_OFF,
	CAPTION_SWITCH,
	DECKS_FIELD,
	DRAW_ANIMAL_IMAGE,
	LENGTH_FIELD,
	NAME_INPUT,
} from "../consts/setup-markup.mjs";

export function paintPressedAreas(chips, pressed) {
	for (const chip of chips) paintAreaPress(chip, pressed(chip));
}

export function paintAreaPress(chip, pressed) {
	chip.setAttribute("aria-pressed", String(pressed));
}

export function paintChosenSeats(dialog, $$, seatParameter, seatsValue) {
	$$('input[name="' + seatParameter + '"]', dialog).find(
		(input) => input.value === seatsValue,
	).checked = true;
}

export function paintCaptionChoice(dialog, $, visible, checked) {
	const caption = $(CAPTION_SWITCH, dialog);
	caption.closest(".caption-setting").hidden = !visible;
	caption.checked = checked;
	$(CAPTION_OFF, dialog).checked = !caption.checked;
}

export function paintDraftNames(dialog, $$, names, onName) {
	$$(NAME_INPUT, dialog).forEach((field, index) => {
		field.value = names[index] || "";
		onName(field);
	});
}

export function drawDraftPortraits(dialog, $$, assignAnimal) {
	$$(DRAW_ANIMAL_IMAGE, dialog).forEach((image, index) => {
		assignAnimal(image, index, image.dataset.defaultAnimal);
	});
}

export function paintDraftRules(dialog, $$, way, answerSeconds) {
	$$('input[name="answers"]', dialog).forEach((input) => {
		input.checked = input.value === way;
	});
	$$('input[name="timer"]', dialog).forEach((input) => {
		input.checked = Number(input.value) === answerSeconds;
	});
}

export function holdUnavailableStart(start, dialog, $) {
	start.disabled = true;
	start.setAttribute("aria-disabled", "true");
	$(LENGTH_FIELD, dialog).hidden = true;
}

export function paintStartDisabled(start, disabled) {
	start.disabled = disabled;
}

export function paintStartAvailability(start, disabled) {
	if (disabled) start.setAttribute("aria-disabled", "true");
	else start.removeAttribute("aria-disabled");
}

export function paintOfferReason(dialog, $, reason) {
	const line = $(".start-reason", dialog);
	line.textContent = reason;
	line.hidden = !reason;
}

export function paintDeckChoices(dialog, $, $$, page, deckChoices, wanted) {
	const field = $(DECKS_FIELD, dialog);
	field.hidden = !deckChoices;
	if (field.hidden) return;
	const choices = $(".deck-choices", field);
	drawNumberChoices(choices, page, "decks", deckChoices);
	$$("input", choices).forEach((input) => {
		input.checked = Number(input.value) === wanted;
	});
}

export function paintLengthChoices(
	dialog,
	$,
	$$,
	page,
	label,
	menu,
	unit,
	selectable,
	chosen,
) {
	const field = $(LENGTH_FIELD, dialog);
	field.hidden = !menu.length;
	if (field.hidden) return;
	const legend = $("legend", field);
	legend.textContent = label;
	legend.dataset.label = "setup." + unit;
	const choices = $(".length-choices", field);
	drawNumberChoices(choices, page, "length", menu, unit);
	$$("input", choices).forEach((input) => {
		input.checked = Number(input.value) === chosen;
		input.disabled = !selectable.includes(Number(input.value));
	});
}

// Keep the checked control when a repaint offers the same choices.
function drawNumberChoices(choices, page, name, values, unit = "") {
	const signature = unit + "-" + values.join("-");
	if (choices.dataset.menu === signature) return;
	choices.replaceChildren(
		...values.map((value) => {
			const label = page.createElement("label"),
				input = page.createElement("input"),
				number = page.createElement("span");
			label.className = "set-choice press-control";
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
