export default {
	pages: {
		"cloudsoup/migration/index.html": {
			name: "The area of Migration",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/migration/aws-database-migration-service/index.html": {
			name: "The card of AWS DMS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/migration/aws-data-transfer-terminal/index.html": {
			name: "The card of AWS Data Transfer Terminal",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/migration/aws-datasync/index.html": {
			name: "The card of AWS DataSync",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/migration/aws-transfer-family/index.html": {
			name: "The card of AWS Transfer Family",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/migration/amazon-elastic-vmware-service/index.html": {
			name: "The card of Amazon EVS",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/migration/aws-transform-mgn/index.html": {
			name: "The card of AWS Transform MGN",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/migration/aws-transform/index.html": {
			name: "The card of AWS Transform",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/migration/aws-schema-conversion-tool/index.html": {
			name: "The card of AWS SCT",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/migration/index.html",
			state: "",
			shows: "The Migration overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/migration/aws-database-migration-service/index.html",
			state: "",
			shows:
				"the AWS DMS card, with DMS expanded as Database Migration Service, and the longest kind ID",
		},
		{
			page: "cloudsoup/migration/aws-data-transfer-terminal/index.html",
			state: "",
			shows: "the card of AWS Data Transfer Terminal",
		},
		{
			page: "cloudsoup/migration/aws-datasync/index.html",
			state: "",
			shows: "the card of AWS DataSync",
		},
		{
			page: "cloudsoup/migration/aws-transfer-family/index.html",
			state: "",
			shows: "the card of AWS Transfer Family",
		},
		{
			page: "cloudsoup/migration/amazon-elastic-vmware-service/index.html",
			state: "",
			shows: "the card of Amazon EVS",
		},
		{
			page: "cloudsoup/migration/aws-transform-mgn/index.html",
			state: "",
			shows: "The card of AWS Transform MGN with a pricing row in AWS sources",
		},
		{
			page: "cloudsoup/migration/aws-transform-mgn/index.html",
			state: "#aws-transform-mgn--cost",
			shows:
				"The Cost button's destination, the numbered pricing row for AWS Transform MGN",
		},
		{
			page: "cloudsoup/migration/aws-transform/index.html",
			state: "",
			shows: "the card of AWS Transform",
		},
		{
			page: "cloudsoup/migration/aws-schema-conversion-tool/index.html",
			state: "",
			shows: "the AWS SCT card, with SCT expanded as Schema Conversion Tool",
		},
	],
};
