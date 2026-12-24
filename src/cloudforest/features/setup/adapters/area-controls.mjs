// The offer adapter reads area selections and carries change and press events.

import {
	AREA_BOX,
	AREA_CHIP,
	LENGTH_INPUT,
	START,
	TIMER_INPUT,
} from "../consts/setup-markup.mjs";
import {
	isSetupHidden,
	readSelectedGame,
	readSetupPage,
} from "./setup-controls.mjs";

export const readAreaChips = (dialog, findElement, selectElements) => {
	const box = findElement(AREA_BOX, dialog);
	return { box, chips: selectElements(AREA_CHIP, box) };
};

export const readAreaId = (chip) => chip.dataset.area;

export const isAreaPressed = (chip) =>
	chip.getAttribute("aria-pressed") === "true";

export const bindAreaSettingListeners = ({
	dialog,
	selectElements,
	chips,
	seatsParameter,
	listeners: { onLength, onOffer, onArea, onSeats },
}) => {
	dialog.addEventListener("change", (event) => {
		if (event.target.name === LENGTH_INPUT)
			onLength(Number(event.target.value));
		if (
			event.target.name === TIMER_INPUT ||
			event.target.name === seatsParameter
		)
			onOffer();
	});
	for (const chip of chips)
		chip.addEventListener("click", () => onArea(readAreaId(chip)));
	for (const control of selectElements(
		`input[name="${seatsParameter}"]`,
		dialog,
	))
		control.addEventListener("change", onSeats);
};

export const readOfferDialog = (dialog) => {
	return {
		game: readSelectedGame(dialog),
		isOpen: !isSetupHidden(dialog),
		page: readSetupPage(dialog),
	};
};

export const readPreferredSeats = (dialog, selectElements, seatParameter) => {
	return selectElements(`input[name="${seatParameter}"]`, dialog).find(
		(input) => input.defaultChecked,
	)?.value;
};

export const readPortraitOption = (option) => option.dataset.portrait;

export const readStartButton = (page) => page.getElementById(START);

export const listAvailablePortraits = (options, used) =>
	options.map(readPortraitOption).filter((animal) => !used.has(animal));
