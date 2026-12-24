export default {
	pages: {
		"cloudsoup/developer-tools/index.html": {
			name: "The area of Developer tools",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/developer-tools/aws-cdk/index.html": {
			name: "The card of AWS Cloud Development Kit (AWS CDK)",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/developer-tools/aws-cloudformation/index.html": {
			name: "The card of AWS CloudFormation",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/developer-tools/aws-serverless-application-model/index.html": {
			name: "The card of AWS Serverless Application Model",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/developer-tools/aws-codebuild/index.html": {
			name: "The card of AWS CodeBuild",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/developer-tools/aws-codedeploy/index.html": {
			name: "The card of AWS CodeDeploy",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/developer-tools/aws-codepipeline/index.html": {
			name: "The card of AWS CodePipeline",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/developer-tools/aws-x-ray/index.html": {
			name: "The card of AWS X-Ray",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/developer-tools/aws-codeartifact/index.html": {
			name: "The card of AWS CodeArtifact",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/developer-tools/aws-codecommit/index.html": {
			name: "The card of AWS CodeCommit",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/developer-tools/index.html",
			state: "",
			shows: "The Developer tools overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/developer-tools/aws-cdk/index.html",
			state: "",
			shows:
				"the card of AWS Cloud Development Kit (AWS CDK): the longest capability default",
		},
		{
			page: "cloudsoup/developer-tools/aws-cloudformation/index.html",
			state: "",
			shows: "The card of AWS CloudFormation",
		},
		{
			page: "cloudsoup/developer-tools/aws-serverless-application-model/index.html",
			state: "",
			shows:
				"the card of AWS Serverless Application Model: the longest capability ID",
		},
		{
			page: "cloudsoup/developer-tools/aws-codebuild/index.html",
			state: "",
			shows: "The card of AWS CodeBuild",
		},
		{
			page: "cloudsoup/developer-tools/aws-codedeploy/index.html",
			state: "",
			shows: "The card of AWS CodeDeploy",
		},
		{
			page: "cloudsoup/developer-tools/aws-codepipeline/index.html",
			state: "",
			shows: "The card of AWS CodePipeline",
		},
		{
			page: "cloudsoup/developer-tools/aws-x-ray/index.html",
			state: "",
			shows: "The card of AWS X-Ray",
		},
		{
			page: "cloudsoup/developer-tools/aws-codeartifact/index.html",
			state: "",
			shows: "The card of AWS CodeArtifact",
		},
		{
			page: "cloudsoup/developer-tools/aws-codecommit/index.html",
			state: "",
			shows: "The card of AWS CodeCommit",
		},
	],
};
