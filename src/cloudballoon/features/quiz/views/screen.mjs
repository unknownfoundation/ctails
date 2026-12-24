export function paintScreen(world, state) {
	world.dataset.state = state;
}

export function paintQuizButtonsEnabled(buttons) {
	for (const button of buttons) button.disabled = false;
}
