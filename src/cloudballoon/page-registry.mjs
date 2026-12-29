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
			state: "?screen=home",
			group: "main-page",
			choice: "overview",
			shows: "The home page shows the quizzes under the large masthead.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home&dialog=about",
			group: "main-page",
			choice: "about",
			shows: "The About this page dialog sits over the dimmed home page.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home&notice=progress-lost",
			group: "main-page",
			choice: "answers-lost",
			shows:
				"A notice says the saved answers are lost. The quizzes remain available.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home&notice=storage-unavailable",
			group: "main-page",
			choice: "storage-unavailable",
			shows:
				"A notice warns that answers cannot be saved. The quiz list is still available.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home&sound=off",
			shows: "the home with the bar's sound switch off",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup",
			group: "quiz-setup",
			choice: "ready-to-start",
			shows: "The Storage icons sit above the quiz lengths and time limits.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question",
			group: "question",
			choice: "one-answer",
			shows:
				"Question 3 of 8 needs one answer. A full clock sits above the choices.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&earlier-answers=all-right&question-number=5",
			shows:
				"question 5 of 8 with every answer before it right: the aerostat four steps up",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&earlier-answers=all-right&quiz-length=12",
			shows:
				"Question 3 of 12 after two right answers, with the aerostat above its starting point",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&area=all&question-time=120&seconds-left=60",
			shows:
				"a question of all areas at one minute left: the timer's first signal and its line",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&seconds-left=10",
			group: "question",
			choice: "ten-seconds-left",
			shows: "The number and the clock bar change colour at ten seconds.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&question-time=120",
			shows: "Time set to two minutes per question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&pause=tab-hidden",
			group: "question",
			choice: "paused",
			shows: "A paused question waits with its clock stopped.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&dialog=leave",
			group: "question",
			choice: "leaving",
			shows: "The leave dialog offers a return to the current question.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=picked&example=two-answers",
			group: "question",
			choice: "two-answers",
			shows: "Two answers are marked. The Confirm button is ready.",
		},
		{
			page: "cloudballoon/index.html",
			state:
				"?screen=question&state=picked&example=two-answers&answers-picked=1",
			group: "question",
			choice: "one-of-two",
			shows: "One answer is marked. The button asks for one more answer.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=right",
			group: "answer",
			choice: "right",
			shows:
				"The verdict reads Right. The choices have explanations and a Next question button follows them.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=right&question-number=6",
			shows:
				"A Storage verdict with a Cloud Soup card link and a direct AWS page link.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=right&question-number=8",
			shows: "The last question is right and the report is ready to open.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=wrong",
			group: "answer",
			choice: "wrong",
			shows: "The verdict marks the wrong answer and explains each choice.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=wrong&example=long-wrong-answer",
			shows:
				"question 4 answered wrong, a long statement for the selected answer",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=time-up",
			group: "answer",
			choice: "time-up",
			shows: "The clock runs out. The verdict marks the right answer.",
			design: "?state=timeout",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=report",
			group: "report",
			choice: "some-missed",
			shows:
				"The report shows five right answers and three misses. The flag sits halfway up the pole.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=report&earlier-answers=all-right",
			group: "report",
			choice: "nothing-missed",
			shows: "The report says “Nothing missed.” The flag sits at the top.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home&script=off",
			shows:
				"The static home, sample questions with their answers open, the report and About this page in reading order. The Sound switch and dialog Close button are hidden.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=storage",
			shows:
				"Storage setup: the area's name and icons, the lengths and the time per question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=identity",
			shows: "Identity with 20 selected and 40 and 60 disabled",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=compute&quiz-length=60",
			shows: "Compute with sixty questions selected",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=databases&quiz-length=40",
			shows: "Databases with forty questions selected",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=all&quiz-length=60",
			shows: "All areas with 60 questions selected",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=analytics",
			shows:
				"Analytics setup with lengths calculated from the full Analytics pool",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=business-applications",
			shows: "Business applications setup",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&loading=waiting",
			group: "quiz-setup",
			choice: "waiting",
			shows:
				"The loading message replaces the questions. Start is unavailable.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&loading=failed",
			group: "quiz-setup",
			choice: "failed",
			shows: "The failure notice offers Retry. Start stays unavailable.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=all&loading=waiting",
			shows: "Sequential loading progress for All areas",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&example=sentence-answers",
			shows: "A sentence choice wraps in full",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&example=type-answers",
			shows:
				"A question whose choices are types of one service, before the answer: each choice is its name alone",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=wrong&example=type-answers",
			shows:
				"The verdict of a question whose choices are types: each choice’s value with its attribute’s name, explanation and sources",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=wrong&example=evidence",
			shows: "The Amazon EFS verdict with its Cloud Soup and AWS page chips",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=right&example=paired-evidence",
			shows: "Both right answers have source links below them.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=right&example=paired-services",
			shows:
				"Two correct services with named evidence chips and a web search after the second",
		},
		{
			page: "cloudballoon/index.html",
			state:
				"?screen=question&state=picked&example=longest-two-answer-question&area=analytics",
			shows:
				"Two marked choices fill the longest question. The confirmation button is ready.",
		},
		{
			page: "cloudballoon/index.html",
			state:
				"?screen=question&state=picked&example=longest-two-answer-question&notice=progress-lost&area=analytics",
			shows:
				"The lost-answers notice beside the longest two-answer stem, with Confirm ready",
		},
		{
			page: "cloudballoon/index.html",
			state:
				"?screen=question&state=picked&example=longest-two-answer-question&notice=progress-lost&area=analytics&answers-picked=1",
			shows:
				"The lost-answers notice beside the longest two-answer stem, with “Pick 1 more to confirm”",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&example=longest-question",
			shows: "The longest single-answer stem with its choices",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&question-number=1",
			shows: "The whole aerostat at the start of the first question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&earlier-answers=all-right&question-number=8",
			shows: "The whole aerostat seven steps into an eight-question quiz",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&question-time=120&seconds-left=30",
			shows: "The question clock at thirty seconds",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=picked&example=two-sentence-answers",
			shows: "A sentence pick of two",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&example=longest-answer",
			shows: "The longest answer choice in a single-answer question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=picked&example=longest-two-answers",
			shows:
				"The longest answer choice in a two-answer question with Confirm ready",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=right&example=sources",
			shows: "Cloud Soup and AWS page chips for the sentence answer",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=cost",
			shows: "Cost with its entire 18-question pool and no length choices",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=setup&area=identity&questions-available=12",
			shows: "Setup with a 12-question review pool and no length choices",
		},
	],
	animations: [
		{
			page: "cloudballoon/index.html",
			state: "",
			group: "main-page",
			choice: "page-opens",
			plays:
				"The clouds part and the logo’s aerostat rises. The sun opens its rays.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home",
			group: "main-page",
			choice: "logo-pressed",
			press: ".masthead-large .masthead-logo",
			plays: "The logo’s aerostat dips and rises again.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home",
			group: "main-page",
			choice: "sun-pressed",
			press: ".sun",
			plays: "The sun opens its rays.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home",
			group: "main-page",
			choice: "aerostat-pressed",
			press: ".flyer .aerostat",
			plays: "The burner lights and lifts the aerostat above the score.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question",
			group: "answer",
			choice: "right",
			press:
				'.question.is-current [data-choice="bucket-event-destination-notifications"]',
			plays:
				"The aerostat climbs as the clouds sink. The sun turns behind the verdict.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question",
			group: "answer",
			choice: "wrong",
			press:
				'.question.is-current [data-choice]:not([data-choice="bucket-event-destination-notifications"])',
			plays: "A cloud crosses the sun and the verdict appears.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=right",
			group: "question",
			choice: "next-question",
			press: ".question.is-current .next",
			plays: "The next question slides in and the clock bar runs down.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=question&state=right&question-number=8",
			group: "report",
			choice: "report-opens",
			press: ".question.is-current .next",
			plays: "The aerostat flies away as the flag rises and the sun grows.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=report&earlier-answers=all-right",
			group: "report",
			choice: "nothing-missed",
			plays: "The sun’s rays turn three times and come to rest.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home&notice=progress-lost",
			group: "main-page",
			choice: "notice-appears",
			plays: "The notice slides in over the home page.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?screen=home&notice=progress-lost",
			group: "main-page",
			choice: "notice-closes",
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
