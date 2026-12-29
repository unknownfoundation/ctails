export default {
	pages: {},
	states: [
		{
			page: "cloudforest/rules-collect.html",
			state: "#services-3",
			shows: "Collect's rules with three services",
		},
		{
			page: "cloudforest/rules-collect.html",
			state: "#services-5",
			shows: "Collect's rules with five services",
		},
		{
			page: "cloudforest/rules-last-card.html",
			state: "",
			group: "rules",
			choice: "last-card",
			shows:
				"The rules for Last card explain how to play and what each card does.",
		},
		{
			page: "cloudforest/rules-ladder.html",
			state: "",
			shows: "Ladder's rules, then its cards row by row",
		},
		{
			page: "cloudforest/rules-collect.html",
			state: "",
			shows: "Collect's rules, then its cards row by row",
		},
		{
			page: "cloudforest/rules-flash.html",
			state: "",
			shows: "Flash cards' rules, then its cards row by row",
		},
	],
};
