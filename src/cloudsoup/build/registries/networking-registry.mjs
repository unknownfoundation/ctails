export default {
	pages: {
		"cloudsoup/networking/index.html": {
			name: "The area of Networking",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/networking/amazon-vpc/index.html": {
			name: "The card of Amazon VPC",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/networking/aws-direct-connect/index.html": {
			name: "The card of AWS Direct Connect",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/networking/aws-interconnect/index.html": {
			name: "The card of AWS Interconnect",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/aws-privatelink/index.html": {
			name: "The card of AWS PrivateLink",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/aws-transit-gateway/index.html": {
			name: "The card of AWS Transit Gateway",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/networking/aws-virtual-private-network/index.html": {
			name: "The card of AWS Virtual Private Network",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/amazon-cloudfront/index.html": {
			name: "The card of Amazon CloudFront",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/networking/amazon-route-53/index.html": {
			name: "The card of Amazon Route 53",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/networking/aws-global-accelerator/index.html": {
			name: "The card of AWS Global Accelerator",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/amazon-api-gateway/index.html": {
			name: "The card of Amazon API Gateway",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/networking/amazon-application-recovery-controller/index.html": {
			name: "The card of ARC",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/amazon-vpc-lattice/index.html": {
			name: "The card of Amazon VPC Lattice",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/aws-appsync/index.html": {
			name: "The card of AWS AppSync",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/aws-cloud-map/index.html": {
			name: "The card of AWS Cloud Map",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/elastic-load-balancing/index.html": {
			name: "The card of Elastic Load Balancing",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/networking/aws-network-security-manager/index.html": {
			name: "The card of AWS Network Security Manager",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/aws-verified-access/index.html": {
			name: "The card of AWS Verified Access",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/networking/aws-cloud-wan/index.html": {
			name: "The card of AWS Cloud WAN",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/networking/index.html",
			state: "",
			shows: "The Networking overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/networking/amazon-vpc/index.html",
			state: "",
			shows:
				"the card of Amazon VPC: several sets of kinds, a table with empty cells",
		},
		{
			page: "cloudsoup/networking/aws-direct-connect/index.html",
			state: "",
			shows:
				"the card of AWS Direct Connect: a capability in no group beside a named group, a closing part with no replacement",
		},
		{
			page: "cloudsoup/networking/aws-interconnect/index.html",
			state: "",
			shows: "the card of AWS Interconnect",
		},
		{
			page: "cloudsoup/networking/aws-privatelink/index.html",
			state: "",
			shows: "the card of AWS PrivateLink",
		},
		{
			page: "cloudsoup/networking/aws-transit-gateway/index.html",
			state: "",
			shows: "the card of AWS Transit Gateway",
		},
		{
			page: "cloudsoup/networking/aws-virtual-private-network/index.html",
			state: "",
			shows: "the card of AWS Virtual Private Network",
		},
		{
			page: "cloudsoup/networking/amazon-cloudfront/index.html",
			state: "",
			shows: "the card of Amazon CloudFront",
		},
		{
			page: "cloudsoup/networking/amazon-route-53/index.html",
			state: "",
			shows: "the card of Amazon Route 53",
		},
		{
			page: "cloudsoup/networking/aws-global-accelerator/index.html",
			state: "",
			shows: "the card of AWS Global Accelerator",
		},
		{
			page: "cloudsoup/networking/amazon-api-gateway/index.html",
			state: "",
			shows: "the card of Amazon API Gateway: the longest name of an option",
		},
		{
			page: "cloudsoup/networking/amazon-api-gateway/index.html",
			state: "#amazon-api-gateway_2f_constraint-2",
			shows: "The line cited by the Forest answer",
		},
		{
			page: "cloudsoup/networking/amazon-application-recovery-controller/index.html",
			state: "",
			shows: "the card of ARC: the longest name of a closing part",
		},
		{
			page: "cloudsoup/networking/amazon-vpc-lattice/index.html",
			state: "",
			shows: "the card of Amazon VPC Lattice",
		},
		{
			page: "cloudsoup/networking/aws-appsync/index.html",
			state: "",
			shows: "the card of AWS AppSync",
		},
		{
			page: "cloudsoup/networking/aws-cloud-map/index.html",
			state: "",
			shows: "the card of AWS Cloud Map",
		},
		{
			page: "cloudsoup/networking/elastic-load-balancing/index.html",
			state: "",
			shows:
				"the card of Elastic Load Balancing: a row whose target is a part of another card of its area and the longest option ID",
		},
		{
			page: "cloudsoup/networking/aws-network-security-manager/index.html",
			state: "",
			shows: "the card of AWS Network Security Manager",
		},
		{
			page: "cloudsoup/networking/aws-verified-access/index.html",
			state: "",
			shows: "the card of AWS Verified Access",
		},
		{
			page: "cloudsoup/networking/aws-cloud-wan/index.html",
			state: "",
			shows: "The card of AWS Cloud WAN",
		},
	],
};
