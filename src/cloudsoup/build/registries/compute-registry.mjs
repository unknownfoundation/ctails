export default {
	pages: {
		"cloudsoup/compute/index.html": {
			name: "The area of Compute",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/compute/aws-amplify/index.html": {
			name: "The card of AWS Amplify",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/compute/aws-elastic-beanstalk/index.html": {
			name: "The card of AWS Elastic Beanstalk",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/compute/aws-lambda/index.html": {
			name: "The card of AWS Lambda",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/compute/aws-batch/index.html": {
			name: "The card of AWS Batch",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/compute/aws-local-zones/index.html": {
			name: "The card of AWS Local Zones",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/compute/aws-outposts/index.html": {
			name: "The card of AWS Outposts",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/compute/aws-wavelength/index.html": {
			name: "The card of AWS Wavelength",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/compute/ec2-image-builder/index.html": {
			name: "The card of EC2 Image Builder",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/compute/amazon-ec2-auto-scaling/index.html": {
			name: "The card of Amazon EC2 Auto Scaling",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/compute/amazon-ec2/index.html": {
			name: "The card of Amazon EC2",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/compute/aws-iot-core/index.html": {
			name: "The card of AWS IoT Core",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/compute/aws-iot-greengrass/index.html": {
			name: "The card of AWS IoT Greengrass",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/compute/index.html",
			state: "",
			shows: "The Compute overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/compute/aws-amplify/index.html",
			state: "",
			shows: "the card of AWS Amplify",
		},
		{
			page: "cloudsoup/compute/aws-elastic-beanstalk/index.html",
			state: "",
			shows: "the card of AWS Elastic Beanstalk",
		},
		{
			page: "cloudsoup/compute/aws-lambda/index.html",
			state: "",
			shows: "the card of AWS Lambda",
		},
		{
			page: "cloudsoup/compute/aws-batch/index.html",
			state: "",
			shows: "the card of AWS Batch",
		},
		{
			page: "cloudsoup/compute/aws-local-zones/index.html",
			state: "",
			shows: "the card of AWS Local Zones",
		},
		{
			page: "cloudsoup/compute/aws-outposts/index.html",
			state: "",
			shows: "the card of AWS Outposts",
		},
		{
			page: "cloudsoup/compute/aws-wavelength/index.html",
			state: "",
			shows: "the card of AWS Wavelength",
		},
		{
			page: "cloudsoup/compute/ec2-image-builder/index.html",
			state: "",
			shows: "the card of EC2 Image Builder",
		},
		{
			page: "cloudsoup/compute/amazon-ec2-auto-scaling/index.html",
			state: "",
			shows:
				"the card of Amazon EC2 Auto Scaling: a capability with several options",
		},
		{
			page: "cloudsoup/compute/amazon-ec2/index.html",
			state: "",
			shows:
				"the card of Amazon EC2: a row whose target is a part of a card of another area (Amazon EBS's volume)",
		},
		{
			page: "cloudsoup/compute/aws-iot-core/index.html",
			state: "",
			shows: "the card of AWS IoT Core",
		},
		{
			page: "cloudsoup/compute/aws-iot-greengrass/index.html",
			state: "",
			shows: "the card of AWS IoT Greengrass",
		},
	],
};
