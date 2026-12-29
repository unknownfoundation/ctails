export default {
	parameterRegistry: "parameters.mjs",
	pages: {
		"cloudballoon/index.html": {
			name: "The quiz",
			is: "Choose an area, play a quiz and read its report. Review addresses open individual examples directly.",
		},
	},
	states: [
		{
			page: "cloudballoon/index.html",
			state: "",
			shows:
				"the home as a plain visit opens it: the large masthead and the list of quizzes",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=home",
			choice: "overview",
			shows: "The home page shows the quizzes under the large masthead.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=home&dialog=about",
			choice: "about",
			shows: "The About this page dialog sits over the dimmed home page.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=home&notice=1",
			choice: "lost-answers",
			shows:
				"A notice says the saved answers are lost. The quizzes remain available.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=home&notice=unavailable",
			shows:
				"The home with an information notice about unavailable answer storage. A reader can still open a quiz.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=home&sound=off",
			shows: "the home with the bar's sound switch off",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup",
			choice: "ready-to-start",
			shows: "The Storage icons sit above the quiz lengths and time limits.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question",
			choice: "one-answer",
			shows:
				"Question 3 of 8 needs one answer. A full clock sits above the choices.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&q=5&clean",
			shows:
				"question 5 of 8 with every answer before it right: the aerostat four steps up",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&steps=12&clean",
			shows:
				"Question 3 of 12 after two right answers, with the aerostat above its starting point",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&area=all&time=120&signal=60",
			shows:
				"a question of all areas at one minute left: the timer's first signal and its line",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&signal=10",
			choice: "ten-seconds-left",
			shows: "The number and the clock bar change colour at ten seconds.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&time=120",
			shows: "Time set to two minutes per question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&dialog=away",
			choice: "paused",
			shows: "A paused question waits with its clock stopped.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&dialog=leave",
			choice: "leaving",
			shows: "The leave dialog offers a return to the current question.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=picktwo",
			shows:
				"the pick of two with two choices picked, selection marks and Confirm ready",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=picktwo&picked=1",
			shows:
				"the pick of two with one choice picked and “Pick 1 more to confirm”",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=right",
			shows:
				"Question 3 with “Right”, the judged choices, each with its own explanation and “Next question”. The aerostat is one step higher.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=right&q=6",
			shows:
				"A Storage verdict with a Cloud Soup card link and a direct AWS page link.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=wrong",
			choice: "wrong",
			shows: "The verdict marks the wrong answer and explains each choice.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=wrong140",
			shows:
				"question 4 answered wrong, a long statement for the selected answer",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=late",
			choice: "time-up",
			design: "?state=timeout",
			shows: "The clock runs out. The verdict marks the right answer.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=end",
			choice: "some-missed",
			shows:
				"The report shows five right answers and three misses. The flag sits halfway up the pole.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=summit",
			choice: "nothing-missed",
			shows: "The report says “Nothing missed.” The flag sits at the top.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=noscript",
			shows:
				"The static home, sample questions with their answers open, the report and About this page in reading order. The Sound switch and dialog Close button are hidden.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=storage",
			shows:
				"Storage setup: the area's name and icons, the lengths and the time per question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=identity",
			shows: "Identity with 20 selected and 40 and 60 disabled",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=compute&length=60",
			shows: "Compute with sixty questions selected",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=databases&length=40",
			shows: "Databases with forty questions selected",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=all&length=60",
			shows: "All areas with 60 questions selected",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=analytics",
			shows:
				"Analytics setup with lengths calculated from the full Analytics pool",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=business-applications",
			shows: "Business applications setup",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&load=loading",
			choice: "loading-quiz",
			shows:
				"The loading message replaces the questions. Start is unavailable.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&load=failed",
			choice: "failed-quiz",
			shows: "The failure notice offers Retry. Start stays unavailable.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=all&load=loading",
			shows: "Sequential loading progress for All areas",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=sentence",
			shows: "A sentence choice wraps in full",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=facts",
			shows:
				"A question whose choices are types of one service, before the answer: each choice is its name alone",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=statements",
			shows:
				"The verdict of a question whose choices are types: each choice’s value with its attribute’s name, explanation and sources",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=evidence",
			shows: "The Amazon EFS verdict with its Cloud Soup and AWS page chips",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=paired-evidence",
			choice: "right",
			shows:
				"The verdict explains both right answers and links to their sources.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=paired-services",
			shows:
				"Two correct services with named evidence chips and a web search after the second",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=longstem&area=analytics",
			choice: "two-answers",
			shows:
				"Two marked choices fill the longest question. The confirmation button is ready.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=longstem&area=analytics&notice=1",
			shows:
				"The lost-answers notice beside the longest two-answer stem, with Confirm ready",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=longstem&area=analytics&notice=1&picked=1",
			shows:
				"The lost-answers notice beside the longest two-answer stem, with “Pick 1 more to confirm”",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=longest-single-stem",
			shows: "The longest single-answer stem with its choices",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&q=1",
			shows: "The whole aerostat at the start of the first question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&q=8&clean",
			shows: "The whole aerostat seven steps into an eight-question quiz",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&time=120&signal=30",
			shows: "The question clock at thirty seconds",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=sentencepair",
			shows: "A sentence pick of two",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=longest-single",
			shows: "The longest answer choice in a single-answer question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=longest-pair",
			shows:
				"The longest answer choice in a two-answer question with Confirm ready",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=sources",
			shows: "Cloud Soup and AWS page chips for the sentence answer",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=cost",
			shows: "Cost with its entire 18-question pool and no length choices",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&area=identity&steps=12",
			shows: "Setup with a 12-question review pool and no length choices",
		},
	],
	animations: [
		{
			choice: "page-opens",
			page: "cloudballoon/index.html",
			state: "",
			plays:
				"The clouds part and the logo’s aerostat rises. The sun opens its rays.",
		},
		{
			choice: "logo-pressed",
			page: "cloudballoon/index.html",
			state: "?state=home",
			press: ".masthead-large .masthead-logo",
			plays: "The logo’s aerostat dips and rises again.",
		},
		{
			choice: "sun-pressed",
			page: "cloudballoon/index.html",
			state: "?state=home",
			press: ".sun",
			plays: "The sun opens its rays.",
		},
		{
			choice: "aerostat-pressed",
			page: "cloudballoon/index.html",
			state: "?state=home",
			press: ".flyer .aerostat",
			plays: "The burner lights and lifts the aerostat above the score.",
		},
		{
			choice: "right",
			page: "cloudballoon/index.html",
			state: "?state=question",
			press:
				'.question.is-current [data-choice="bucket-event-destination-notifications"]',
			plays:
				"The aerostat climbs as the clouds sink. The sun turns behind the verdict.",
		},
		{
			choice: "wrong",
			page: "cloudballoon/index.html",
			state: "?state=question",
			press:
				'.question.is-current [data-choice]:not([data-choice="bucket-event-destination-notifications"])',
			plays: "A cloud crosses the sun and the verdict appears.",
		},
		{
			choice: "next-question",
			page: "cloudballoon/index.html",
			state: "?state=right",
			press: ".question.is-current .next",
			plays: "The next question slides in and the clock bar runs down.",
		},
		{
			choice: "report-opens",
			page: "cloudballoon/index.html",
			state: "?state=right&q=8",
			press: ".question.is-current .next",
			plays: "The aerostat flies away as the flag rises and the sun grows.",
		},
		{
			choice: "nothing-missed",
			page: "cloudballoon/index.html",
			state: "?state=summit",
			plays: "The sun’s rays turn three times and come to rest.",
		},
		{
			choice: "notice-appears",
			page: "cloudballoon/index.html",
			state: "?state=home&notice=1",
			plays: "The notice slides in over the home page.",
		},
		{
			choice: "notice-closes",
			page: "cloudballoon/index.html",
			state: "?state=home&notice=1",
			press: "[data-notice-acknowledge]",
			plays: "The notice slides away.",
		},
	],
	sounds: [
		{ name: "choose" },
		{ name: "soft" },
		{ name: "right" },
		{ name: "climb" },
		{ name: "wrong" },
		{ name: "late" },
		{ name: "summit" },
		{ name: "puff" },
	],
};
