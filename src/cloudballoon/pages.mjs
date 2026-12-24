export default {
	pages: {
		"cloudballoon/index.html": {
			name: "The quiz",
			is: "Choose an area, play a quiz and read its report. Review addresses open individual examples directly.",
			params: {
				area: "The id of an area on the home page, or all for a mixed quiz. Most reviews default to Storage. A review tied to a particular question opens the area that holds it.",
				clean:
					"In a question review, every earlier answer is right. Without this parameter the second question is a miss if it precedes the one shown.",
				dialog:
					"away opens “Paused” after a hidden tab, leave opens “Leave the quiz?” over a question, and about opens “About this page”.",
				length:
					"The preferred length in Set the quiz. A retired length uses the closest configured choice, within the selected pool’s capacity.",
				load: "loading or failed, the waiting and retry forms of Set the quiz",
				notice:
					"1 shows the lost-answers notice. unavailable shows the storage notice. Both leave the quiz available.",
				picked:
					"1 leaves one choice selected in a two-answer question review. Otherwise both picks are selected.",
				q: "Position in the review quiz, limited to its length. The usual position is question 3. The long-statement review uses question 4, and the two-pick review uses question 6.",
				signal:
					"60, 30 or 10 seconds left on the question clock. Choose a longer time than the threshold to see its signal and announcement.",
				sound: "off: the bar's sound switch off",
				state:
					"The screen or example to open, as listed below. The plain address opens the home with its entrance.",
				time: "60, 120 or 180 seconds per question. The default is 120.",
				steps:
					"Review length from 2 to 30, limited to the available questions. In an area’s setup, a value below the first offered size previews a smaller pool.",
			},
		},
	},
	states: [
		{
			page: "cloudballoon/index.html",
			state: "",
			shows:
				"the home as a plain visit opens it: the large masthead and the list of quizzes",
			plays:
				"two clouds part (on a desktop the pair beside the panel) as the aerostat rises with them, then the sun opens its rays once; the masthead's aerostat rises once",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=home",
			shows: "the home: the large masthead and the list of quizzes",
			plays:
				"the masthead's aerostat rises on entrance and on a press. Pressing the sun opens its rays. Pressing the score aerostat lights its burner and lifts it above its score.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=home&dialog=about",
			shows: "the dialog About this page over the dimmed home",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=home&notice=1",
			shows:
				"The information notice on the home after an unreadable saved answer history. “Got it” dismisses it.",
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
			shows:
				"“Set the quiz” over the home with the Storage name and icons, all three question-count choices and 2 min per question selected under “Time to answer”",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question",
			shows:
				"question 3 of 8, the second missed before it: the small masthead, where the quiz stands, the fresh question clock, the stem and its choices",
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
			shows:
				"a question at ten seconds left, the bar and the figure in their late colour, and the ten-second announcement",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&time=120",
			shows: "Time set to two minutes per question",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&dialog=away",
			shows: "the paused question waiting for Resume quiz",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=question&dialog=leave",
			shows: "the dialog Leave the quiz? over a question",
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
			shows:
				"Question 3 with “Not this one”, the judged choices with their explanations and sources",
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
			design: "?state=timeout",
			shows:
				"Question 3 with “Time is up.” and the right answer marked. “Next question” opens question 4.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=end",
			shows:
				"the report: five right, three missed and “Missed answers”. The flag’s cloud stands halfway up the sky and the sun grows.",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=summit",
			shows:
				"the summit's yellow report: every answer right and “Nothing missed.”",
			plays:
				"the rays turn three times by a twelfth and rest within five seconds. Pressing the resting sun repeats the motion",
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
			shows: "“Loading the questions…” with Start disabled",
		},
		{
			page: "cloudballoon/index.html",
			state: "?state=setup&load=failed",
			shows:
				"The error notice offers Retry while Start stays visible and disabled",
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
			shows: "Two correct answers with their own Cloud Soup and AWS page chips",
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
			shows:
				"A long question about transforming and delivering events and accessing topics, with its service choices",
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
};
