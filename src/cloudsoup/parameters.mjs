export default [
	{
		name: "dialog",
		pages: ["cloudsoup/storage/index.html"],
		values: "about: the dialog About this page, open",
		appliesTo: "All reference pages with the reference bundle",
		readers: ["src/cloudsoup/app.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
	},
	{
		name: "drawer",
		pages: ["cloudsoup/storage/index.html"],
		values: "open: the side column's drawer, open on a phone",
		appliesTo: "All reference pages with the reference bundle",
		readers: ["src/cloudsoup/app.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
	},
	{
		name: "load",
		pages: ["cloudsoup/storage/index.html"],
		values:
			"loading or failed: the waiting or retry state of a search in a review build",
		appliesTo: "Reference pages with a search query",
		readers: ["src/cloudsoup/app.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
	},
	{
		name: "q",
		pages: ["cloudsoup/storage/index.html"],
		values:
			"searches names, former names and first definitions across all areas. Matching cards appear by area, with the current area first. Matching retirement names appear after the cards.",
		appliesTo: "All reference pages with the reference bundle",
		readers: ["src/cloudsoup/app.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
	},
	{
		name: "search",
		pages: ["cloudsoup/storage/index.html"],
		values: "open: the search, open and empty",
		appliesTo: "All reference pages with the reference bundle",
		readers: ["src/cloudsoup/app.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
	},
	{
		name: "sound",
		pages: ["cloudsoup/storage/index.html"],
		values: "off: the bar's sound switch off",
		appliesTo: "All site pages with the family sound switch",
		readers: ["src/shared/sound/sound-preference.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
	},
];
