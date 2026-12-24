export default {
	pages: {
		"cloudsoup/containers/index.html": {
			name: "The area of Containers",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/containers/amazon-ecs/index.html": {
			name: "The card of Amazon ECS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/containers/amazon-eks/index.html": {
			name: "The card of Amazon EKS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/containers/red-hat-openshift-service-on-aws/index.html": {
			name: "The card of Red Hat OpenShift Service on AWS",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/containers/aws-fargate/index.html": {
			name: "The card of AWS Fargate",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/containers/amazon-ecr/index.html": {
			name: "The card of Amazon ECR",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
	},
	states: [
		{
			page: "cloudsoup/containers/index.html",
			state: "",
			shows: "The Containers overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/containers/amazon-ecs/index.html",
			state: "",
			shows: "the card of Amazon ECS",
		},
		{
			page: "cloudsoup/containers/amazon-eks/index.html",
			state: "",
			shows: "the card of Amazon EKS",
		},
		{
			page: "cloudsoup/containers/red-hat-openshift-service-on-aws/index.html",
			state: "",
			shows: "the card of Red Hat OpenShift Service on AWS",
		},
		{
			page: "cloudsoup/containers/aws-fargate/index.html",
			state: "",
			shows: "the card of AWS Fargate",
		},
		{
			page: "cloudsoup/containers/amazon-ecr/index.html",
			state: "",
			shows: "the card of Amazon ECR",
		},
	],
};
