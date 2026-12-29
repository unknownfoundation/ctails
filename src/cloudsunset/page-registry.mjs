export default {
	parameterRegistry: "parameters.mjs",
	pages: {
		"cloudsunset/index.html": {
			name: "The list",
			is: "The register lists AWS retirements, renames and version deadlines in five groups. At every width the reading order is Next to go, the date dial, the period tiles and their key, then search; only the slider moves, to stand before the date’s plate at 64rem and wider and after it on a phone.",
			hash: "an entry by its id: its row opens (and the year of what is gone it stands in), scrolled to",
		},
	},
	states: [
		{
			page: "cloudsunset/index.html",
			state: "",
			choice: "overview",
			shows:
				"The register shows the next service to close, the date dial and the counts by period.",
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
				"The dial points to March 2027. Entries that have passed move to Ended by.",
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
			choice: "matches",
			shows: "Two entries match “glacier”. The count sits beside the search.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?q=zzzz",
			choice: "nothing-found",
			shows: "The empty shelf takes the place of the entries.",
		},
		{
			page: "cloudsunset/index.html",
			state: "?dialog=about",
			choice: "about",
			shows: "The About this page sheet sits over the dimmed register.",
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
			choice: "closing-service",
			shows:
				"The Snowball Edge entry shows a long note, a migration guide and further reading.",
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
			choice: "version",
			shows: "The runtime lists its support page and schedule separately.",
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
			choice: "new-name",
			shows:
				"The Chatbot entry shows the former name, the new name and the date of the change.",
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
		},
		{
			page: "cloudsunset/index.html",
			state: "?peck",
			shows: "the list at the day the register was checked, as with no address",
		},
	],
	animations: [
		{
			choice: "page-opens",
			page: "cloudsunset/index.html",
			state: "",
			plays: "Both suns sink as the counts rise into place.",
		},
		{
			choice: "sun-pressed",
			page: "cloudsunset/index.html",
			state: "",
			press: ".sun-disc",
			plays: "The sun sinks again.",
		},
		{
			choice: "logo-pressed",
			page: "cloudsunset/index.html",
			state: "",
			press: ".masthead-logo",
			plays: "The sun in the logo sinks again.",
		},
		{
			choice: "month-changes",
			page: "cloudsunset/index.html",
			state: "?walk=2027-06",
			plays:
				"The sun moves to June 2027. The counts change as services reach their closing dates.",
		},
		{
			choice: "heron-pecks",
			page: "cloudsunset/index.html",
			state: "?peck",
			plays: "The heron dips its beak and lifts its head.",
		},
		{
			choice: "heron-pressed",
			page: "cloudsunset/index.html",
			state: "",
			press: ".close-heron",
			plays: "The heron at the foot of the page flies off and returns.",
		},
		{
			choice: "entry-opens",
			page: "cloudsunset/index.html",
			state: "",
			press: ".row-knob",
			plays: "The first entry opens below its heading.",
		},
		{
			choice: "matches-appear",
			page: "cloudsunset/index.html",
			state: "?q=glacier",
			plays: "Matching rows slide into the search results.",
		},
		{
			choice: "ending",
			page: "cloudsunset/index.html",
			state: "",
			press: '[data-play="ends"]',
			plays: "The sun sinks and the horizon lights up.",
		},
		{
			choice: "no-new-customers",
			page: "cloudsunset/index.html",
			state: "",
			press: '[data-play="no-new-customers"]',
			plays: "The drawing slides across the horizon.",
		},
		{
			choice: "ended",
			page: "cloudsunset/index.html",
			state: "",
			press: '[data-play="gone"]',
			plays: "The sky darkens as the sun slips below the horizon.",
		},
		{
			choice: "renamed",
			page: "cloudsunset/index.html",
			state: "",
			press: '[data-play="renamed"]',
			plays: "The drawing turns over.",
		},
		{
			choice: "versions",
			page: "cloudsunset/index.html",
			state: "",
			press: '[data-play="versions"]',
			plays: "The three squares drop one after another.",
		},
	],
};
