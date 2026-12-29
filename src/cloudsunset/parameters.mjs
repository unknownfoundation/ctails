export default [
	{
		name: "day",
		calendar: "day",
		pages: ["cloudsunset/index.html"],
		values:
			"A day in YYYY-MM or YYYY-MM-DD. A month alone opens on its first day.",
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/features/register/adapters/addressed-entry.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
		hidesPage: true,
	},
	{
		name: "day-moves-to",
		calendar: "month",
		pages: ["cloudsunset/index.html"],
		values: "The month to reach after the entrance, as YYYY-MM.",
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/app.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
	{
		name: "dialog",
		pages: ["cloudsunset/index.html"],
		values: {
			about: "About this page",
		},
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/app.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
		hidesPage: true,
	},
	{
		name: "heron",
		pages: ["cloudsunset/index.html"],
		values: {
			pecks: "The heron pecks once",
		},
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/app.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
	{
		name: "search",
		pages: ["cloudsunset/index.html"],
		values: "Text to find in entry names. Leave it empty to open the search.",
		appliesTo: "The registered page",
		readers: ["src/cloudsunset/app.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
		hidesPage: true,
	},
	{
		name: "sound",
		pages: ["cloudsunset/index.html"],
		values: {
			off: "The sound switch in the family bar is off",
		},
		appliesTo: "All site pages with the family sound switch",
		readers: ["src/shared/sound/sound-preference.mjs"],
		writers: ["src/cloudsunset/page-registry.mjs#states"],
	},
];
