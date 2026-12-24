export default {
	pages: {
		"cloudsoup/management/index.html": {
			name: "The area of Management",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/management/amazon-cloudwatch/index.html": {
			name: "The card of CloudWatch",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/amazon-managed-grafana/index.html": {
			name: "The card of Amazon Managed Grafana",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/amazon-managed-service-for-prometheus/index.html": {
			name: "The card of Amazon Managed Service for Prometheus",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/aws-cloudtrail/index.html": {
			name: "The card of CloudTrail",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/aws-config/index.html": {
			name: "The card of AWS Config",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/aws-appconfig/index.html": {
			name: "The card of AWS AppConfig",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/aws-health/index.html": {
			name: "The card of AWS Health",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/aws-license-manager/index.html": {
			name: "The card of AWS License Manager",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/aws-systems-manager/index.html": {
			name: "The card of Systems Manager",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/service-quotas/index.html": {
			name: "The card of Service Quotas",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/aws-control-tower/index.html": {
			name: "The card of AWS Control Tower",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/aws-organizations/index.html": {
			name: "The card of AWS Organizations",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/aws-service-catalog/index.html": {
			name: "The card of Service Catalog",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/aws-compute-optimizer/index.html": {
			name: "The card of Compute Optimizer",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/aws-resilience-hub/index.html": {
			name: "The card of AWS Resilience Hub",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/aws-trusted-advisor/index.html": {
			name: "The card of Trusted Advisor",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/management/amazon-codeguru/index.html": {
			name: "The card of Amazon CodeGuru Profiler",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/amazon-data-lifecycle-manager/index.html": {
			name: "The card of Amazon Data Lifecycle Manager",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/management/aws-well-architected-tool/index.html": {
			name: "The card of AWS Well-Architected Tool",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/management/index.html",
			state: "",
			shows: "The Management overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/management/amazon-cloudwatch/index.html",
			state: "",
			shows: "the card of CloudWatch",
		},
		{
			page: "cloudsoup/management/amazon-managed-grafana/index.html",
			state: "",
			shows: "the card of Amazon Managed Grafana",
		},
		{
			page: "cloudsoup/management/amazon-managed-service-for-prometheus/index.html",
			state: "",
			shows: "the card of Amazon Managed Service for Prometheus",
		},
		{
			page: "cloudsoup/management/aws-cloudtrail/index.html",
			state: "",
			shows: "the card of CloudTrail",
		},
		{
			page: "cloudsoup/management/aws-config/index.html",
			state: "",
			shows: "the card of AWS Config: the longest name of a kind",
		},
		{
			page: "cloudsoup/management/aws-appconfig/index.html",
			state: "",
			shows: "the card of AWS AppConfig",
		},
		{
			page: "cloudsoup/management/aws-health/index.html",
			state: "",
			shows: "the card of AWS Health",
		},
		{
			page: "cloudsoup/management/aws-license-manager/index.html",
			state: "",
			shows: "the card of AWS License Manager",
		},
		{
			page: "cloudsoup/management/aws-systems-manager/index.html",
			state: "",
			shows: "the card of Systems Manager",
		},
		{
			page: "cloudsoup/management/service-quotas/index.html",
			state: "",
			shows: "the card of Service Quotas",
		},
		{
			page: "cloudsoup/management/aws-control-tower/index.html",
			state: "",
			shows: "the card of AWS Control Tower",
		},
		{
			page: "cloudsoup/management/aws-organizations/index.html",
			state: "",
			shows: "the card of AWS Organizations",
		},
		{
			page: "cloudsoup/management/aws-service-catalog/index.html",
			state: "",
			shows: "the card of Service Catalog",
		},
		{
			page: "cloudsoup/management/aws-compute-optimizer/index.html",
			state: "",
			shows: "the card of Compute Optimizer: a long picture description",
		},
		{
			page: "cloudsoup/management/aws-resilience-hub/index.html",
			state: "",
			shows: "the card of AWS Resilience Hub",
		},
		{
			page: "cloudsoup/management/aws-trusted-advisor/index.html",
			state: "",
			shows: "the card of Trusted Advisor",
		},
		{
			page: "cloudsoup/management/amazon-codeguru/index.html",
			state: "",
			shows: "The card of Amazon CodeGuru Profiler",
		},
		{
			page: "cloudsoup/management/amazon-data-lifecycle-manager/index.html",
			state: "",
			shows: "The card of Amazon Data Lifecycle Manager",
		},
		{
			page: "cloudsoup/management/aws-well-architected-tool/index.html",
			state: "",
			shows: "The card of AWS Well-Architected Tool",
		},
	],
};
