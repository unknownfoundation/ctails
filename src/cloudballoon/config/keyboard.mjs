// The browser journeys document how the quiz's native controls receive keyboard focus.
export default {
	keys: [],
	browser: [
		{
			keys: ["Enter"],
			page: "cloudballoon/index.html",
			where: "the first link, “Skip to the quiz”",
			does: "moves focus past the family bar to the main content",
		},
		{
			keys: ["Tab", "Shift+Tab"],
			page: "cloudballoon/index.html",
			where: "a dialog is open, with focus initially on its title",
			does: "reaches the controls inside the dialog while the controls behind it are inert",
		},
		{
			keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"],
			page: "cloudballoon/index.html",
			where: "a radio button under “Questions” or “Time” in “Set the quiz”",
			does: "selects another available question count or time per question, skipping disabled counts",
		},
	],
};
