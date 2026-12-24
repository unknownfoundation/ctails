export default {
	pages: {
		"cloudsoup/analytics/index.html": {
			name: "The area of Analytics",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/analytics/amazon-athena/index.html": {
			name: "The card of Athena",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-opensearch-service/index.html": {
			name: "The card of OpenSearch Service",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-redshift/index.html": {
			name: "The card of Amazon Redshift",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-appflow/index.html": {
			name: "The card of Amazon AppFlow",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/analytics/aws-data-exchange/index.html": {
			name: "The card of AWS Data Exchange",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/analytics/aws-glue/index.html": {
			name: "The card of AWS Glue",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-emr/index.html": {
			name: "The card of Amazon EMR",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-managed-service-for-apache-flink/index.html": {
			name: "The card of Amazon Managed Service for Apache Flink",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/analytics/amazon-data-firehose/index.html": {
			name: "The card of Amazon Data Firehose",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-kinesis-data-streams/index.html": {
			name: "The card of Kinesis Data Streams",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-msk/index.html": {
			name: "The card of Amazon MSK",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-datazone/index.html": {
			name: "The card of Amazon DataZone",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/analytics/aws-clean-rooms/index.html": {
			name: "The card of AWS Clean Rooms",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/analytics/aws-lake-formation/index.html": {
			name: "The card of AWS Lake Formation",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/analytics/amazon-sagemaker/index.html": {
			name: "The card of Amazon SageMaker",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/analytics/aws-quick/index.html": {
			name: "The card of AWS Quick",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/analytics/amazon-kinesis-video-streams/index.html": {
			name: "The card of Amazon Kinesis Video Streams",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/analytics/index.html",
			state: "",
			shows: "The Analytics overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/analytics/amazon-athena/index.html",
			state: "",
			shows:
				"the card of Athena: a full card whose parts are capabilities in no group (Settings)",
		},
		{
			page: "cloudsoup/analytics/amazon-opensearch-service/index.html",
			state: "",
			shows: "the card of OpenSearch Service",
		},
		{
			page: "cloudsoup/analytics/amazon-redshift/index.html",
			state: "",
			shows: "the card of Amazon Redshift",
		},
		{
			page: "cloudsoup/analytics/amazon-appflow/index.html",
			state: "",
			shows: "the card of Amazon AppFlow",
		},
		{
			page: "cloudsoup/analytics/aws-data-exchange/index.html",
			state: "",
			shows: "the card of AWS Data Exchange",
		},
		{
			page: "cloudsoup/analytics/aws-glue/index.html",
			state: "",
			shows: "the card of AWS Glue",
		},
		{
			page: "cloudsoup/analytics/amazon-emr/index.html",
			state: "",
			shows: "the card of Amazon EMR",
		},
		{
			page: "cloudsoup/analytics/amazon-managed-service-for-apache-flink/index.html",
			state: "",
			shows:
				"the card of Amazon Managed Service for Apache Flink: the longest id and short name of a service",
		},
		{
			page: "cloudsoup/analytics/amazon-data-firehose/index.html",
			state: "",
			shows: "the card of Amazon Data Firehose",
		},
		{
			page: "cloudsoup/analytics/amazon-kinesis-data-streams/index.html",
			state: "",
			shows: "the card of Kinesis Data Streams",
		},
		{
			page: "cloudsoup/analytics/amazon-msk/index.html",
			state: "",
			shows: "the card of Amazon MSK: the longest name of a component",
		},
		{
			page: "cloudsoup/analytics/amazon-datazone/index.html",
			state: "",
			shows: "the card of Amazon DataZone",
		},
		{
			page: "cloudsoup/analytics/aws-clean-rooms/index.html",
			state: "",
			shows: "the card of AWS Clean Rooms",
		},
		{
			page: "cloudsoup/analytics/aws-lake-formation/index.html",
			state: "",
			shows: "the card of AWS Lake Formation",
		},
		{
			page: "cloudsoup/analytics/amazon-sagemaker/index.html",
			state: "",
			shows: "the card of Amazon SageMaker",
		},
		{
			page: "cloudsoup/analytics/aws-quick/index.html",
			state: "",
			shows: "the card of AWS Quick",
		},
		{
			page: "cloudsoup/analytics/amazon-kinesis-video-streams/index.html",
			state: "",
			shows: "The card of Amazon Kinesis Video Streams",
		},
	],
};
