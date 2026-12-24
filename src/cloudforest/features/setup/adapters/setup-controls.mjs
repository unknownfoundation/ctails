// The setup adapter reads controls and registers their pointer and field events.
import {
	DRAW_ANIMAL_IMAGE,
	NAME_INPUT,
	PORTRAIT_OPTION,
	SET_NEXT,
} from "../consts/setup-markup.mjs";
export function readSetupControls(page, $$) {
	const dialog = page.getElementById("set");
	const portraits = page.getElementById("portrait-choices");
	return {
		dialog,
		portraits,
		options: portraits ? $$(PORTRAIT_OPTION, portraits) : [],
	};
}

export function readCheckedSetupValue($, name) {
	const selected = $('input[name="' + name + '"]:checked');
	return selected ? selected.value : "";
}

export const readSetupSeatCount = (dialog) => dialog.dataset.seats;

export const readSetupWays = (dialog) => dialog?.dataset.ways;

export const readSelectedGame = (dialog) => dialog.dataset.game;

export const readSetupPage = (dialog) => dialog.dataset.page;

export const isSetupHidden = (dialog) => !dialog || dialog.hidden;

export const isBlockingDialogOpen = (dialog) => dialog?.open;

export const readSetupPortraits = (dialog, $$) => $$(DRAW_ANIMAL_IMAGE, dialog);

export const readAssignedAnimal = (image) => image.dataset.animal;

export const readGameCard = (setup, $, game) =>
	$('.game[data-game="' + game + '"] .g-open', setup);

export const readSetupDialogHeading = (page, section = "set") =>
	page.getElementById(section + "-h");

export const readSetupOpener = (page) => page.activeElement;

export const isSetupOpenerAvailable = (page, opener) =>
	opener?.isConnected && opener !== page.body;

export const readOpenerPortrait = (opener, $) => $("img", opener);

export function writeGameChoiceListener(setup, choose) {
	setup?.addEventListener("click", (event) => {
		const opener = event.target.closest(".g-open");
		if (opener) choose(opener.dataset.game, opener);
	});
}

export const readSuggestedNames = (dialog) =>
	(dialog.dataset.names || "").split("|").filter(Boolean);

export function writeSetupFieldListeners(
	dialog,
	$$,
	seatsParameter,
	{ onChange, onNames, onSeats, onCancel, onPointer },
) {
	readSetupPortraits(dialog, $$).forEach((image) => {
		image.dataset.defaultAnimal = readAssignedAnimal(image);
	});
	dialog.addEventListener("change", (event) => {
		onChange();
		if (event.target.matches(NAME_INPUT))
			onNames($$(NAME_INPUT, dialog).map((field) => field.value));
	});
	$$(
		'input[name="' +
			seatsParameter +
			'"], input[name="timer"], input[name="answers"]',
		dialog,
	).forEach((input) => {
		input.addEventListener("change", onSeats);
	});
	dialog.addEventListener("cancel", (event) => {
		event.preventDefault();
		onCancel();
	});
	dialog.addEventListener("click", (event) => {
		onPointer(
			event,
			() => event.target.closest(".set-back"),
			() => event.target.closest(SET_NEXT),
		);
	});
}

export function writePortraitChoiceListeners(
	dialog,
	choices,
	$$,
	onOpen,
	onSelect,
) {
	for (const opener of $$(".draw-animal", dialog))
		opener.addEventListener("click", () => onOpen(opener));
	choices?.addEventListener("click", (event) => {
		const option = event.target.closest(PORTRAIT_OPTION);
		if (option && !option.disabled) onSelect(option.dataset.portrait);
	});
}

export const readNameOfField = (field) =>
	field.value.trim() || field.placeholder;

export const readNameSuggestions = (dialog, $$, field) => ({
	placeholder: field.placeholder,
	taken: $$(NAME_INPUT, dialog)
		.filter((other) => other !== field)
		.map(readNameOfField),
});

export function writePlayerNameListeners(
	dialog,
	$,
	$$,
	{ onName, onDraw, onDrawn, cappedName },
) {
	$$(NAME_INPUT, dialog).forEach((input) => {
		input.addEventListener("input", () => {
			input.value = input.value.replace(/[\r\n]+/g, " ");
			onName(input);
		});
		input.addEventListener("blur", () => {
			input.value = cappedName(input.value);
			onName(input);
		});
	});
	$$(".draw-name", dialog).forEach((button) => {
		button.addEventListener("click", () => {
			const input = $(NAME_INPUT, button.parentElement);
			onDraw(input);
			input.value = "";
			onName(input);
			onDrawn();
		});
	});
}
