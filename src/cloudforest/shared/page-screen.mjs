export const paintPageScreen = (main, screen) => {
	main.dataset.screen = screen;
};

export const readPageScreen = (main) => main.dataset.screen;

export const paintTableSeatCount = (main, table, count) => {
	main.dataset.seats = table.dataset.seats = String(count);
};
