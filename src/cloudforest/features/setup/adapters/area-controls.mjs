// The offer adapter reads area selections and carries change and press events.
import { START } from "../consts/setup-markup.mjs";
export function readAreaChips(dialog, findElement, selectElements) {
	const box = dialog && findElement(".areas", dialog);
	return { box, chips: box ? selectElements(".chip", box) : [] };
}

export const readAreaId = (chip) => chip.dataset.area;

export const isAreaPressed = (chip) =>
	chip.getAttribute("aria-pressed") === "true";

export function writeAreaSettingListeners(
	dialog,
	selectElements,
	chips,
	seatsParameter,
	{ onLength, onOffer, onArea, onSeats },
) {
	dialog.addEventListener("change", (event) => {
		if (event.target.name === "length") onLength(Number(event.target.value));
		if (event.target.name === "timer" || event.target.name === seatsParameter)
			onOffer();
	});
	for (const chip of chips)
		chip.addEventListener("click", () => onArea(readAreaId(chip)));
	for (const control of selectElements(
		'input[name="' + seatsParameter + '"]',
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
	return selectElements('input[name="' + seatParameter + '"]', dialog).find(
		(input) => input.defaultChecked,
	)?.value;
}

export const readPortraitOption = (option) => option.dataset.portrait;

export const readStartButton = (page) => page.getElementById(START);
