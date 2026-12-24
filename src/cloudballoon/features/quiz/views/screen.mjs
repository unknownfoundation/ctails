export const paintQuizScreen = (world, screen) => {
	world.dataset.state = screen;
};

export const paintQuizButtonsEnabled = (buttons) => {
	for (const button of buttons) button.disabled = false;
};
