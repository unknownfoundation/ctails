// The family keyboard actions apply to windows and the main action of each interactive page.
export default {
	keys: [
		{
			keys: ["Escape"],
			action: "closeTopLayer",
			where: "a window or layer is open",
			does: "closes the top window or layer and returns focus to its opener",
		},
		{
			keys: [" "],
			action: "pressMainAction",
			where: "an open window, the quiz or the game, outside a field or control",
			does: "presses the main action. With no action on a reading page, scrolls the page",
		},
	],
};
