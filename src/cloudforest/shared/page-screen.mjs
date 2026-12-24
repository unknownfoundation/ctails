export const paintPageScreen = (main, screen) => {
	main.dataset.screen = screen;
};

export const readPageScreen = (main) => main.dataset.screen;
