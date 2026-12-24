// Frames reserve room for each specimen while the reader changes width.
export const DEFAULT_FRAME_HEIGHT = 112;
export const ROW_FRAMES = Object.freeze([
	{ name: "Disclosure row", height: 200 },
	{ name: "Kind signs", height: 160 },
	{ name: "Reading window", height: 480, behavior: "modal" },
	{ name: "Confirmation window", height: 480, behavior: "modal" },
	{ name: "Setup window actions", height: 480, behavior: "modal" },
	{ name: "Notice", height: 240, behavior: "notice" },
	{ name: "Credits", height: 160 },
	{ name: "Site bar", height: DEFAULT_FRAME_HEIGHT, edge: true },
	{ name: "Masthead", height: 160 },
	{ name: "Footer", height: 320, edge: true },
]);
