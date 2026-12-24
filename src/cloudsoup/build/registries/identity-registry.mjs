export default {
	pages: {
		"cloudsoup/identity/index.html": {
			name: "The area of Identity",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/identity/aws-iam/index.html": {
			name: "The card of IAM",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/identity/aws-directory-service/index.html": {
			name: "The card of AWS Directory Service",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/identity/aws-iam-identity-center/index.html": {
			name: "The card of IAM Identity Center",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/identity/amazon-cognito/index.html": {
			name: "The card of Amazon Cognito",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/identity/amazon-verified-permissions/index.html": {
			name: "The card of Amazon Verified Permissions",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/identity/aws-resource-access-manager/index.html": {
			name: "The card of AWS Resource Access Manager",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/identity/index.html",
			state: "",
			shows: "The Identity overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/identity/aws-iam/index.html",
			state: "",
			shows: "the card of IAM",
		},
		{
			page: "cloudsoup/identity/aws-directory-service/index.html",
			state: "",
			shows: "the card of AWS Directory Service",
		},
		{
			page: "cloudsoup/identity/aws-iam-identity-center/index.html",
			state: "",
			shows: "the card of IAM Identity Center",
		},
		{
			page: "cloudsoup/identity/amazon-cognito/index.html",
			state: "",
			shows: "the card of Amazon Cognito",
		},
		{
			page: "cloudsoup/identity/amazon-verified-permissions/index.html",
			state: "",
			shows: "the card of Amazon Verified Permissions",
		},
		{
			page: "cloudsoup/identity/aws-resource-access-manager/index.html",
			state: "",
			shows: "the card of AWS Resource Access Manager",
		},
	],
};
