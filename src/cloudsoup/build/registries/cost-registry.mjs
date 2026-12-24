export default {
	pages: {
		"cloudsoup/cost/index.html": {
			name: "The area of Cost",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/cost/aws-billing-and-cost-management/index.html": {
			name: "The card of AWS Billing and Cost Management",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/cost/savings-plans/index.html": {
			name: "The card of Savings Plans",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/cost/aws-pricing-calculator/index.html": {
			name: "The card of AWS Pricing Calculator",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/cost/index.html",
			state: "",
			shows: "The Cost overview groups its services by purpose.",
		},
		{
			page: "cloudsoup/cost/aws-billing-and-cost-management/index.html",
			state: "",
			shows:
				"the card of AWS Billing and Cost Management: several capability groups",
		},
		{
			page: "cloudsoup/cost/savings-plans/index.html",
			state: "",
			shows: "the card of Savings Plans",
		},
		{
			page: "cloudsoup/cost/aws-pricing-calculator/index.html",
			state: "",
			shows: "the card of AWS Pricing Calculator",
		},
	],
};
