// The table's keyboard actions extend the family's native navigation.
export default {
	keys: [
		{
			keys: ["Enter"],
			action: "nextField",
			page: "cloudforest/index.html",
			where: 'a player\'s name field in "Set the table"',
			does: "the next player's field, else the next control after the row",
		},
		{
			keys: ["Enter"],
			action: "wakePauseOwl",
			page: "cloudforest/index.html",
			where: "the paused table, outside a focused control",
			does: "wakes the owl without resuming play",
		},
	],
	browser: [],
	notes: [
		"On the table, Escape closes an open question or window first; with none open it pauses the game, and in the pause it plays on. Escape leaves the suit choice in place.",
	],
};
