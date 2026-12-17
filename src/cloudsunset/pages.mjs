export default {
	pages: {
		"cloudsunset/index.html": {
			name: "The list",
			is: "The register lists AWS retirements, renames and version deadlines in five groups. At every width the reading order is Next to go, the date dial, the period tiles and their key, then search; only the slider moves, to stand before the date’s plate at 64rem and wider and after it on a phone.",
			hash: "an entry by its id: its row opens (and the year of what is gone it stands in), scrolled to",
			params: {
				at: "a day of the line's window, as YYYY-MM (read as the month's first day) or YYYY-MM-DD: the page as of that day, the list settled on it",
				dialog: "about: the dialog About this page, open",
				peck: "no value: the heron plays one peck as soon as it is in view, and rests",
				q: "filters entry names, including both names of a rename. Years containing a match open, the status reports the result, and the search comes into view.",
				sound: "off: the bar's sound switch off",
				walk: "a month, as YYYY-MM: after the entrance the day moves to the month's first day, the sun travelling there",
			},
		},
	},
	states: [
		{
			page: "cloudsunset/index.html",
			state: "",
			shows:
				"The register on its opening day with even gaps between the period tiles and between entries in each list.",
			plays:
				"the sun sinks from high above the cloud to its place behind it, the masthead's sun with it, and the counts rise into place; each group's drawing plays its state once it comes into view; the heron pecks once ten seconds after the page opens and rests",
		},
		{
			page: "cloudsunset/index.html",
			state: "?sound=off",
			shows: "the list with the bar's sound switch off",
		},
		{
			page: "cloudsunset/index.html",
			state: "?at=2027-03",
			dateDial: "Ended view",
			shows:
				"The tiles and Next to go reflect the selected day. Ended shows entries under Ended by.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?at=2025-06",
			dateDial: "Past version-deadline view",
			shows:
				"All version deadlines are ahead of the selected day. End date set includes entries that are still ahead then.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?at=2027-05",
			dateDial: "Dimmed first period",
			shows:
				"The first passed period’s tile retains its month range. The expired entries appear under Ended by.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?q=glacier",
			shows:
				'the search with "glacier" typed, its two entries and the count, the search in view',
		},
		{
			page: "cloudsunset/index.html",
			state: "?q=zzzz",
			shows: 'the search with "zzzz" typed: no entry matches, the empty shelf',
		},
		{
			page: "cloudsunset/index.html",
			state: "?dialog=about",
			shows:
				"the “About this page” dialog over the dimmed page, with focus on its title. The About button in the foot also opens it.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#infrastructure-composer",
			shows:
				"the entry AWS Infrastructure Composer open on its card, scrolled to",
		},
		{
			page: "cloudsunset/index.html",
			state: "#snowball-edge",
			shows:
				"The AWS Snowball Edge card with the register’s longest note and even gaps between its links: the AWS page, the migration guide and further reading.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#pinpoint",
			shows: "Amazon Pinpoint open in the register’s Ended section",
		},
		{
			page: "cloudsunset/index.html",
			state: "#managed-blockchain",
			shows:
				"Amazon Managed Blockchain open on its card, with a long replacement note to check wrapping",
		},
		{
			page: "cloudsunset/index.html",
			state: "#amazon-chime",
			shows:
				"the Amazon Chime retirement open on its end-of-support note for the service and Business Calling",
		},
		{
			page: "cloudsunset/index.html",
			state: "#qldb",
			shows:
				"The Amazon QLDB retirement open, with the name, end date and replacement for checking entry head spacing.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#fsx-file-gateway",
			shows:
				"the Amazon FSx File Gateway card under No new customers, in the group with no start day announced. It links to the AWS page and, as further reading, to the register’s longest announcement address.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#lambda-nodejs22-x",
			shows:
				"the version Lambda runtime nodejs22.x open on its card, among the versions still ahead: a support page it stands on and a separate support policy or schedule, each named for what it is.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#data-pipeline",
			shows:
				"the card of an entry that stands on an announcement, under No new customers. The AWS announcement link names the source, and the day a person read it stands under it.",
		},
		{
			page: "cloudsunset/index.html",
			state: "#aws-cli-v1",
			shows:
				"the version AWS CLI v1 open on its card, among the versions still ahead, scrolled to: its days, its note and the announcement it stands on",
		},
		{
			page: "cloudsunset/index.html",
			state: "#sdk-java-v1",
			shows:
				"the version AWS SDK for Java 1.x open on its card, in the versions that ended in its year, on the night's tone, scrolled to",
		},
		{
			page: "cloudsunset/index.html",
			state: "#chatbot-rename",
			shows:
				"the rename of AWS Chatbot open on its card, under Renamed, scrolled to: its old name, the day, the name it has now, and its card",
		},
		{
			page: "cloudsunset/index.html",
			state: "#quicksight-rename",
			shows: "The Amazon QuickSight rename with the AWS source",
		},
		{
			page: "cloudsunset/index.html",
			state: "#sagemaker-ai-rename",
			shows:
				"the Amazon SageMaker rename. This address opens the sagemaker-rename row and scrolls to it",
		},
		{
			page: "cloudsunset/index.html",
			state: "?walk=2027-06",
			shows:
				"after the entrance, Ended by holds the seven entries that end between the register’s check day and the selected month",
			plays:
				"the sun moves to the first day of the selected month after the entrance.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?peck",
			shows: "the list at the day the register was checked, as with no address",
			plays:
				"the heron plays one peck (two d-4) as soon as it is in view, and rests",
		},
	],
};
