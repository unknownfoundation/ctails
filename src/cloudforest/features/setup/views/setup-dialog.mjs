import { formatPortraitAddress } from "../../../shared/format-portrait-address.mjs";
import {
	DRAW_ANIMAL_CLASS,
	DRAW_NAME_CLASS,
	PORTRAIT_OWNER_CLASS,
	SET_CHOICE,
	SET_GAME_CLASS,
	SET_MARK_CLASS,
	SET_NEXT,
	SET_OF_CLASS,
	SET_PAGES_CLASS,
	SETUP_OWL_CLASS,
	START,
} from "../consts/setup-markup.mjs";

export const paintSetupOwl = (dialog, findElement, text) => {
	findElement(`.${SETUP_OWL_CLASS}`, dialog).textContent = text;
};

export const paintSetupSeatCount = (dialog, count) => {
	dialog.dataset.seats = count;
};

export const paintStumpPortrait = ({ dialog, findElement, place, image }) => {
	findElement(`.ring .at-${place}`, dialog).src = image.src;
};

export const paintSetupGame = ({
	dialog,
	setup,
	findElement,
	selectElements,
	game,
	ways,
	title,
	allowed,
	seatsParameter,
}) => {
	dialog.dataset.game = game;
	setup.dataset.game = game;
	if (ways) dialog.dataset.ways = ways;
	else delete dialog.dataset.ways;
	findElement(`.${SET_MARK_CLASS} use`, dialog).setAttribute(
		"href",
		`#game-mark-${game}`,
	);
	const name = findElement(`.${SET_GAME_CLASS}`, dialog);
	name.textContent = title;
	name.dataset.label = `game.${game}`;
	for (const input of selectElements(
		`input[name="${seatsParameter}"]`,
		dialog,
	)) {
		input.closest(SET_CHOICE).hidden = !allowed.includes(input.value);
	}
};

export const paintPortraitChoice = (image, animal) => {
	image.dataset.animal = animal;
	image.src = formatPortraitAddress(animal);
};

export const paintPortraitOption = ({
	findElement,
	option,
	held,
	selected,
	title,
	owner,
}) => {
	option.disabled = held;
	option.setAttribute("aria-pressed", String(selected));
	option.setAttribute("aria-label", title);
	findElement(`.${PORTRAIT_OWNER_CLASS}`, option).textContent = held
		? owner
		: "";
};

export const paintSetupPage = ({
	dialog,
	page,
	findElement,
	section,
	last,
}) => {
	dialog.dataset.page = section;
	findElement(SET_NEXT, dialog).hidden = last;
	page.getElementById(START).hidden = !last;
};

export const paintSetupPageMove = ({
	dialog,
	findElement,
	label,
	direction,
}) => {
	findElement(`.${SET_OF_CLASS}`, dialog).textContent = label;
	dialog.classList.remove("page-turn-forward", "page-turn-back");
	const _layoutWidth = dialog.offsetWidth;
	if (direction) dialog.classList.add(direction);
	findElement(`.${SET_PAGES_CLASS}`, dialog).scrollTop = 0;
};

export const paintSeatNameLabels = ({
	findElement,
	field,
	name,
	animalLabel,
}) => {
	const row = field.closest("li");
	const animal = findElement(`.${DRAW_ANIMAL_CLASS} .visually-hidden`, row);
	animal.textContent = animalLabel();
	const badge = findElement(`.${DRAW_NAME_CLASS} .name-say`, row);
	badge.textContent = name;
};

export const paintNameSuggestion = (field, name) => {
	field.placeholder = name;
};
