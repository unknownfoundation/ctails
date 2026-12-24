// The setup adapter reads controls and registers their pointer and field events.
import {
	ANSWERS_INPUT,
	DRAW_ANIMAL_CLASS,
	DRAW_ANIMAL_IMAGE,
	DRAW_NAME_CLASS,
	GAME_OPEN,
	NAME_INPUT,
	PORTRAIT_CHOICES_ID,
	PORTRAIT_OPTION,
	SET_BACK_CLASS,
	SET_NEXT,
	SETUP_DIALOG_HEADING_ID,
	SETUP_DIALOG_ID,
	TIMER_INPUT,
} from "../consts/setup-markup.mjs";

export const readSetupControls = (page, selectElements) => {
	const dialog = page.getElementById(SETUP_DIALOG_ID);
	const portraits = page.getElementById(PORTRAIT_CHOICES_ID);
	return {
		dialog,
		portraits,
		options: selectElements(PORTRAIT_OPTION, portraits),
	};
};

export const readCheckedSetupValue = (findElement, name) => {
	const selected = findElement(`input[name="${name}"]:checked`);
	return selected ? selected.value : "";
};

export const readSetupSeatCount = (dialog) => dialog.dataset.seats;

export const readSetupWays = (dialog) => dialog.dataset.ways;

export const readSelectedGame = (dialog) => dialog.dataset.game;

export const readSetupPage = (dialog) => dialog.dataset.page;

export const isSetupHidden = (dialog) => dialog.hidden;

export const isBlockingDialogOpen = (dialog) => dialog.open;

export const readSetupPortraits = (dialog, selectElements) =>
	selectElements(DRAW_ANIMAL_IMAGE, dialog);

export const readAssignedAnimal = (image) => image.dataset.animal;

export const readGameCard = (setup, findElement, game) =>
	findElement(`.game[data-game="${game}"] ${GAME_OPEN}`, setup);

export const readSetupDialogHeading = (page, section) =>
	page.getElementById(section ? `${section}-heading` : SETUP_DIALOG_HEADING_ID);

export const readSetupOpener = (page) => page.activeElement;

export const isSetupOpenerAvailable = (page, opener) =>
	opener?.isConnected && opener !== page.body;

export const readOpenerPortrait = (opener, findElement) =>
	findElement("img", opener);

export const bindGameChoiceListener = (setup, choose) => {
	setup.addEventListener("click", (event) => {
		const opener = event.target.closest(GAME_OPEN);
		if (opener) choose(opener.dataset.game, opener);
	});
};

export const readSuggestedNames = (dialog) =>
	dialog.dataset.names.split("|").filter(Boolean);

export const bindSetupFieldListeners = ({
	dialog,
	selectElements,
	seatsParameter,
	listeners: { onChange, onNames, onSeats, onCancel, onPointer },
}) => {
	for (const image of readSetupPortraits(dialog, selectElements)) {
		image.dataset.defaultAnimal = readAssignedAnimal(image);
	}
	dialog.addEventListener("change", (event) => {
		onChange();
		if (event.target.matches(NAME_INPUT))
			onNames(selectElements(NAME_INPUT, dialog).map((field) => field.value));
	});
	for (const input of selectElements(
		`input[name="${seatsParameter}"], input[name="${TIMER_INPUT}"], input[name="${ANSWERS_INPUT}"]`,
		dialog,
	)) {
		input.addEventListener("change", onSeats);
	}
	dialog.addEventListener("cancel", (event) => {
		event.preventDefault();
		onCancel();
	});
	dialog.addEventListener("click", (event) => {
		onPointer(
			event,
			() => event.target.closest(`.${SET_BACK_CLASS}`),
			() => event.target.closest(SET_NEXT),
		);
	});
};

export const bindPortraitChoiceListeners = ({
	dialog,
	choices,
	selectElements,
	onOpen,
	onSelect,
}) => {
	for (const opener of selectElements(`.${DRAW_ANIMAL_CLASS}`, dialog))
		opener.addEventListener("click", () => onOpen(opener));
	choices.addEventListener("click", (event) => {
		const option = event.target.closest(PORTRAIT_OPTION);
		if (option && !option.disabled) onSelect(option.dataset.portrait);
	});
};

export const readNameOfField = (field) =>
	field.value.trim() || field.placeholder;

export const readNameSuggestions = (dialog, selectElements, field) => ({
	placeholder: field.placeholder,
	taken: selectElements(NAME_INPUT, dialog)
		.filter((other) => other !== field)
		.map(readNameOfField),
});

export const bindPlayerNameListeners = ({
	dialog,
	findElement,
	selectElements,
	listeners: { onName, onDraw, onDrawn, cappedName },
}) => {
	for (const input of selectElements(NAME_INPUT, dialog)) {
		input.addEventListener("input", () => {
			input.value = input.value.replace(/[\r\n]+/g, " ");
			onName(input);
		});
		input.addEventListener("blur", () => {
			input.value = cappedName(input.value);
			onName(input);
		});
	}
	for (const button of selectElements(`.${DRAW_NAME_CLASS}`, dialog)) {
		button.addEventListener("click", () => {
			const input = findElement(NAME_INPUT, button.parentElement);
			onDraw(input);
			input.value = "";
			onName(input);
			onDrawn();
		});
	}
};
