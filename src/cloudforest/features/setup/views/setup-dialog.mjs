import { SET_CHOICE, SET_NEXT, START } from "../consts/setup-markup.mjs";
import { ring } from "../../../consts/game-vocabulary.mjs";

export const paintSetupOwl = (dialog, findElement, text) => {
	findElement(".setup-owl", dialog).textContent = text;
};

export function paintSetupSeatCount(dialog, count) {
	dialog.dataset.seats = count;
}

export function paintStumpPortrait({ dialog, findElement, index, image }) {
	findElement(`.ring .at-${ring[index]}`, dialog).src = image.src;
}

export function paintSetupGame({
	dialog,
	setup,
	findElement,
	selectElements,
	game,
	ways,
	title,
	allowed,
	seatsParameter,
}) {
	dialog.dataset.game = game;
	if (setup) setup.dataset.game = game;
	if (ways) dialog.dataset.ways = ways;
	else delete dialog.dataset.ways;
	findElement(".set-mark use", dialog).setAttribute(
		"href",
		`#game-mark-${game}`,
	);
	const name = findElement(".set-game", dialog);
	name.textContent = title;
	name.dataset.label = `game.${game}`;
	for (const input of selectElements(
		`input[name="${seatsParameter}"]`,
		dialog,
	)) {
		input.closest(SET_CHOICE).hidden = !allowed.includes(input.value);
	}
}

export function paintPortraitChoice(image, animal) {
	image.dataset.animal = animal;
	image.src = `../shared/animals/${animal}.svg`;
}

export function paintPortraitOption({
	findElement,
	option,
	held,
	selected,
	title,
	owner,
}) {
	option.disabled = held;
	option.setAttribute("aria-pressed", String(selected));
	option.setAttribute("aria-label", title);
	findElement(".portrait-owner", option).textContent = held ? owner : "";
}

export function paintSetupPage({ dialog, page, findElement, section, last }) {
	dialog.dataset.page = section;
	findElement(SET_NEXT, dialog).hidden = last;
	page.getElementById(START).hidden = !last;
}

export function paintSetupPageMove({ dialog, findElement, label, direction }) {
	findElement(".set-of", dialog).textContent = label;
	dialog.classList.remove("page-turn-forward", "page-turn-back");
	const _layoutWidth = dialog.offsetWidth;
	if (direction) dialog.classList.add(direction);
	findElement(".set-pages", dialog).scrollTop = 0;
}

export function paintSeatNameLabels({ findElement, field, name, animalLabel }) {
	const row = field.closest("li");
	const animal = findElement(".draw-animal .visually-hidden", row);
	if (animal) animal.textContent = animalLabel();
	const badge = findElement(".draw-name .name-say", row);
	if (badge) badge.textContent = name;
}

export const paintNameSuggestion = (field, name) => {
	field.placeholder = name;
};
