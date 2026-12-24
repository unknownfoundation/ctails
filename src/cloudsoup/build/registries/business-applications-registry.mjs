export default {
	pages: {
		"cloudsoup/business-applications/index.html": {
			name: "The area of Business applications",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/business-applications/amazon-connect-customer/index.html": {
			name: "The card of Amazon Connect Customer",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/business-applications/aws-end-user-messaging-sms/index.html": {
			name: "The card of AWS End User Messaging SMS",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/business-applications/amazon-simple-email-service/index.html": {
			name: "The card of Amazon Simple Email Service",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/business-applications/amazon-workspaces/index.html": {
			name: "The card of Amazon WorkSpaces",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/business-applications/amazon-workspaces-applications/index.html":
			{
				name: "The card of Amazon WorkSpaces Applications",
				is: "The card, on a page of its own.",
				hash: "a heading within the card",
			},
	},
	states: [
		{
			page: "cloudsoup/business-applications/index.html",
			state: "",
			shows:
				"The Business applications overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/business-applications/amazon-connect-customer/index.html",
			state: "",
			shows: "the card of Amazon Connect Customer",
		},
		{
			page: "cloudsoup/business-applications/aws-end-user-messaging-sms/index.html",
			state: "",
			shows: "the card of AWS End User Messaging SMS",
		},
		{
			page: "cloudsoup/business-applications/amazon-simple-email-service/index.html",
			state: "",
			shows: "the card of Amazon Simple Email Service",
		},
		{
			page: "cloudsoup/business-applications/amazon-workspaces/index.html",
			state: "",
			shows: "The card of Amazon WorkSpaces",
		},
		{
			page: "cloudsoup/business-applications/amazon-workspaces-applications/index.html",
			state: "",
			shows: "The card of Amazon WorkSpaces Applications",
		},
	],
};
