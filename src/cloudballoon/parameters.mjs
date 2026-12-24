export default [
	{
		name: "area",
		pages: ["cloudballoon/index.html"],
		values:
			"The id of an area on the home page, or all for a mixed quiz. Most reviews default to Storage. A review tied to a particular question opens the area that holds it.",
		appliesTo: "The registered page",
		readers: [
			"src/cloudballoon/features/quiz/managers/start-visit.mjs",
			"src/cloudballoon/features/quiz/managers/review-address.mjs",
			"src/cloudballoon/features/quiz/managers/quiz-visit.mjs",
		],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "clean",
		pages: ["cloudballoon/index.html"],
		values:
			"In a question review, every earlier answer is right. Without this parameter the second question is a miss if it precedes the one shown.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/managers/review-address.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "dialog",
		pages: ["cloudballoon/index.html"],
		values:
			"away opens “Paused” after a hidden tab, leave opens “Leave the quiz?” over a question, and about opens “About this page”.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/managers/review-address.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "length",
		pages: ["cloudballoon/index.html"],
		values:
			"The preferred length in Set the quiz. A retired length uses the closest configured choice, within the selected pool’s capacity.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/managers/start-visit.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "load",
		pages: ["cloudballoon/index.html"],
		values: "loading or failed, the waiting and retry forms of Set the quiz",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/managers/start-visit.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "notice",
		pages: ["cloudballoon/index.html"],
		values:
			"1 shows the lost-answers notice. unavailable shows the storage notice. Both leave the quiz available.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/adapters/storage-notices.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "picked",
		pages: ["cloudballoon/index.html"],
		values:
			"1 leaves one choice selected in a two-answer question review. Otherwise both picks are selected.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/managers/review-address.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "q",
		pages: ["cloudballoon/index.html"],
		values:
			"Position in the review quiz, limited to its length. The usual position is question 3. The long-statement review uses question 4, and the two-pick review uses question 6.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/managers/review-address.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "signal",
		pages: ["cloudballoon/index.html"],
		values:
			"60, 30 or 10 seconds left on the question clock. Choose a longer time than the threshold to see its signal and announcement.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/managers/review-address.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "sound",
		pages: ["cloudballoon/index.html"],
		values: "off: the bar's sound switch off",
		appliesTo: "All site pages with the family sound switch",
		readers: ["src/shared/sound/sound-preference.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "state",
		pages: ["cloudballoon/index.html"],
		values:
			"The screen or example to open, as listed below. The plain address opens the home with its entrance.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/adapters/core.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "time",
		pages: ["cloudballoon/index.html"],
		values: "60, 120 or 180 seconds per question. The default is 120.",
		appliesTo: "The registered page",
		readers: ["src/cloudballoon/features/quiz/managers/review-address.mjs"],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
	{
		name: "steps",
		pages: ["cloudballoon/index.html"],
		values:
			"Review length from 2 to 30, limited to the available questions. In an area’s setup, a value below the first offered size previews a smaller pool.",
		appliesTo: "The registered page",
		readers: [
			"src/cloudballoon/features/quiz/managers/start-visit.mjs",
			"src/cloudballoon/features/quiz/managers/review-address.mjs",
		],
		writers: ["src/cloudballoon/page-registry.mjs#states"],
	},
];
