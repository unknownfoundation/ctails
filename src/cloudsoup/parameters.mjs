export default [
	{
		name: "dialog",
		pages: ["cloudsoup/storage/index.html"],
		values: {
			about: "About this page",
			areas: "Open the area list on a phone",
		},
		appliesTo: "All reference pages",
		readers: ["src/cloudsoup/app.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
		hidesPage: true,
	},
	{
		name: "loading",
		pages: ["cloudsoup/storage/index.html"],
		values: {
			waiting: "The request is in progress",
			failed: "The request failed",
		},
		appliesTo: "An open search",
		readers: ["src/cloudsoup/app.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
	},
	{
		name: "search",
		pages: ["cloudsoup/storage/index.html"],
		values:
			"Text to find across areas. Leave the text empty to open the search.",
		appliesTo: "All reference pages with the reference bundle",
		readers: ["src/cloudsoup/app.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
		hidesPage: true,
	},
	{
		name: "sound",
		pages: ["cloudsoup/storage/index.html"],
		values: {
			off: "The sound switch in the family bar is off",
		},
		appliesTo: "All site pages with the family sound switch",
		readers: ["src/shared/sound/sound-preference.mjs"],
		writers: ["src/cloudsoup/page-registry.mjs#states"],
	},
];
