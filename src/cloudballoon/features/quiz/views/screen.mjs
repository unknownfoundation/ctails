export function paintQuizScreen(world, screen) {
	world.dataset.state = screen;
}

export function paintQuizButtonsEnabled(buttons) {
	for (const button of buttons) button.disabled = false;
}
