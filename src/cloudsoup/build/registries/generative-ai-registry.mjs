export default {
	pages: {
		"cloudsoup/generative-ai/index.html": {
			name: "The area of Generative AI",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/generative-ai/amazon-bedrock-agentcore/index.html": {
			name: "The card of Amazon Bedrock AgentCore",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/generative-ai/amazon-nova/index.html": {
			name: "The card of Amazon Nova",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/generative-ai/amazon-bedrock/index.html": {
			name: "The card of Amazon Bedrock",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
	},
	states: [
		{
			page: "cloudsoup/generative-ai/index.html",
			state: "",
			shows: "The Generative AI overview groups its services by purpose.",
		},
		{
			page: "cloudsoup/generative-ai/amazon-bedrock-agentcore/index.html",
			state: "",
			shows:
				"the card of Amazon Bedrock AgentCore: several groups of components",
		},
		{
			page: "cloudsoup/generative-ai/amazon-nova/index.html",
			state: "",
			shows: "the card of Amazon Nova",
		},
		{
			page: "cloudsoup/generative-ai/amazon-nova/index.html",
			state: "#amazon-nova--numbers",
			shows:
				"the default and available output sizes for Nova Multimodal Embeddings in Facts",
		},
		{
			page: "cloudsoup/generative-ai/amazon-bedrock/index.html",
			state: "",
			shows: "the card of Amazon Bedrock",
		},
	],
};
