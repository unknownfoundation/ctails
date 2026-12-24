// The offer adapter reads area selections and carries change and press events.
import {
	START,
	AREA_CHIP,
	AREA_BOX,
	LENGTH_INPUT,
	TIMER_INPUT,
} from "../consts/setup-markup.mjs";
export function readAreaChips(dialog, findElement, selectElements) {
	const box = dialog && findElement(AREA_BOX, dialog);
	return { box, chips: box ? selectElements(AREA_CHIP, box) : [] };
}

export const readAreaId = (chip) => chip.dataset.area;

export const isAreaPressed = (chip) =>
	chip.getAttribute("aria-pressed") === "true";

export function bindAreaSettingListeners({
	dialog,
	selectElements,
	chips,
	seatsParameter,
	listeners: { onLength, onOffer, onArea, onSeats },
}) {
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
}

export function readOfferDialog(dialog) {
	return {
		game: dialog.dataset.game,
		showsOffer: !dialog.hidden,
		page: dialog.dataset.page,
	};
}

export function readPreferredSeats(dialog, selectElements, seatParameter) {
	return selectElements(`input[name="${seatParameter}"]`, dialog).find(
		(input) => input.defaultChecked,
	)?.value;
}

export const readPortraitOption = (option) => option.dataset.portrait;

export const readStartButton = (page) => page.getElementById(START);
