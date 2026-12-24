import { SET_CHOICE, SET_NEXT, START } from "../consts/setup-markup.mjs";
import { RING } from "../../../consts/game-vocabulary.mjs";

export const paintSetupOwl = (dialog, $, text) => {
	$(".setup-owl", dialog).textContent = text;
};

export function paintSetupSeatCount(dialog, count) {
	dialog.dataset.seats = count;
}

export function paintStumpPortrait(dialog, $, index, image) {
	$(".ring .at-" + RING[index], dialog).src = image.src;
}

export function paintSetupGame(
	dialog,
	setup,
	$,
	$$,
	game,
	ways,
	title,
	allowed,
	seatsParameter,
) {
	dialog.dataset.game = game;
	if (setup) setup.dataset.game = game;
	if (ways) dialog.dataset.ways = ways;
	else delete dialog.dataset.ways;
	$(".set-mark use", dialog).setAttribute("href", "#gm-" + game);
	const name = $(".set-game", dialog);
	name.textContent = title;
	name.dataset.label = "game." + game;
	$$('input[name="' + seatsParameter + '"]', dialog).forEach((input) => {
		input.closest(SET_CHOICE).hidden = !allowed.includes(input.value);
	});
}

export function choosePortrait(image, animal) {
	image.dataset.animal = animal;
	image.src = "../shared/animals/" + animal + ".svg";
}

export function paintPortraitOption($, option, held, selected, title, owner) {
	option.disabled = held;
	option.setAttribute("aria-pressed", String(selected));
	option.setAttribute("aria-label", title);
	$(".portrait-owner", option).textContent = held ? owner : "";
}

export function paintSetupPage(dialog, page, $, section, last) {
	dialog.dataset.page = section;
	$(SET_NEXT, dialog).hidden = last;
	page.getElementById(START).hidden = !last;
}

export function paintSetupPageMove(dialog, $, label, direction) {
	$(".set-of", dialog).textContent = label;
	dialog.classList.remove("m-fwd", "m-back");
	void dialog.offsetWidth;
	if (direction) dialog.classList.add(direction);
	$(".set-pages", dialog).scrollTop = 0;
}

export function paintSeatNameLabels($, field, name, animalLabel) {
	const row = field.closest("li");
	const animal = $(".draw-animal .visually-hidden", row);
	if (animal) animal.textContent = animalLabel();
	const badge = $(".draw-name .nm-say", row);
	if (badge) badge.textContent = name;
}

export const paintNameSuggestion = (field, name) => {
	field.placeholder = name;
};
