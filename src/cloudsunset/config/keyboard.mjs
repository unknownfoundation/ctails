// The date slider uses the browser's own keyboard actions.
export default {
	keys: [],
	browser: [
		{
			keys: ["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"],
			page: "cloudsunset/index.html",
			where: "the date slider",
			does: "moves the day, as the browser's own slider does",
		},
	],
};
