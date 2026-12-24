export default [
	{
		name: "at",
		pages: ["cloudsunset/index.html"],
		values:
			"a day of the line's window, as YYYY-MM (read as the month's first day) or YYYY-MM-DD: the page as of that day, the list settled on it",
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/features/register/adapters/addressed-entry.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
	{
		name: "dialog",
		pages: ["cloudsunset/index.html"],
		values: "about: the dialog About this page, open",
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/app.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
	{
		name: "peck",
		pages: ["cloudsunset/index.html"],
		values:
			"no value: the heron plays one peck as soon as it is in view, and rests",
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/app.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
	{
		name: "q",
		pages: ["cloudsunset/index.html"],
		values:
			"filters entry names, including both names of a rename. Years containing a match open, the status reports the result, and the search comes into view.",
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/app.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
	{
		name: "sound",
		pages: ["cloudsunset/index.html"],
		values: "off: the bar's sound switch off",
		appliesTo: "All site pages with the family sound switch",
		readers: ["src/shared/sound/sound-preference.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
	{
		name: "walk",
		pages: ["cloudsunset/index.html"],
		values:
			"a month, as YYYY-MM: after the entrance the day moves to the month's first day, the sun travelling there",
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/app.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
];
