export default {
	pages: {
		"cloudsoup/application-integration/index.html": {
			name: "The area of Application integration",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/application-integration/amazon-sqs/index.html": {
			name: "The card of Amazon SQS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/application-integration/amazon-sns/index.html": {
			name: "The card of Amazon SNS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/application-integration/amazon-eventbridge/index.html": {
			name: "The card of EventBridge",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/application-integration/amazon-swf/index.html": {
			name: "The card of Amazon SWF",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/application-integration/aws-step-functions/index.html": {
			name: "The card of Step Functions",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/application-integration/amazon-mwaa/index.html": {
			name: "The card of Amazon MWAA",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/application-integration/amazon-mq/index.html": {
			name: "The card of Amazon MQ",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
	},
	states: [
		{
			page: "cloudsoup/application-integration/index.html",
			state: "",
			shows:
				"The Application integration overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/application-integration/amazon-sqs/index.html",
			state: "",
			shows: "the card of Amazon SQS",
		},
		{
			page: "cloudsoup/application-integration/amazon-sns/index.html",
			state: "",
			shows: "the card of Amazon SNS",
		},
		{
			page: "cloudsoup/application-integration/amazon-eventbridge/index.html",
			state: "",
			shows: "the card of EventBridge",
		},
		{
			page: "cloudsoup/application-integration/amazon-swf/index.html",
			state: "",
			shows: "the card of Amazon SWF",
		},
		{
			page: "cloudsoup/application-integration/aws-step-functions/index.html",
			state: "",
			shows: "the card of Step Functions",
		},
		{
			page: "cloudsoup/application-integration/aws-step-functions/index.html",
			state: "#aws-step-functions--numbers",
			shows:
				"Facts shows the Standard Workflows execution history retention figure.",
		},
		{
			page: "cloudsoup/application-integration/amazon-mwaa/index.html",
			state: "",
			shows: "the card of Amazon MWAA: the longest file name of an AWS icon",
		},
		{
			page: "cloudsoup/application-integration/amazon-mq/index.html",
			state: "",
			shows: "the card of Amazon MQ",
		},
	],
};
