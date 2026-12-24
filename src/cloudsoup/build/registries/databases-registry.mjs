export default {
	pages: {
		"cloudsoup/databases/index.html": {
			name: "The area of Databases",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/databases/amazon-aurora/index.html": {
			name: "The card of Amazon Aurora",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/databases/amazon-aurora-dsql/index.html": {
			name: "The card of Amazon Aurora DSQL",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/databases/amazon-rds/index.html": {
			name: "The card of Amazon RDS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/databases/oracle-database-at-aws/index.html": {
			name: "The card of Oracle Database@AWS",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/databases/amazon-documentdb/index.html": {
			name: "The card of Amazon DocumentDB",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/databases/amazon-dynamodb/index.html": {
			name: "The card of Amazon DynamoDB",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/databases/amazon-keyspaces/index.html": {
			name: "The card of Amazon Keyspaces",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/databases/amazon-neptune/index.html": {
			name: "The card of Amazon Neptune",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/databases/amazon-elasticache/index.html": {
			name: "The card of Amazon ElastiCache",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/databases/amazon-memorydb/index.html": {
			name: "The card of Amazon MemoryDB",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/databases/amazon-timestream/index.html": {
			name: "The card of Amazon Timestream",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/databases/index.html",
			state: "",
			shows: "The Databases overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/databases/amazon-aurora/index.html",
			state: "",
			shows: "the card of Amazon Aurora",
		},
		{
			page: "cloudsoup/databases/amazon-aurora/index.html",
			state: "#amazon-aurora--parts",
			shows: "The pinned kinds and the Parts heading over the database cluster",
		},
		{
			page: "cloudsoup/databases/amazon-aurora/index.html",
			state: "#amazon-aurora--cost",
			shows: "The Cost section of the Aurora card",
		},
		{
			page: "cloudsoup/databases/amazon-aurora/index.html",
			state: "#amazon-aurora--sources",
			shows:
				"The numbered evidence and pricing destinations at the foot of the card",
		},
		{
			page: "cloudsoup/databases/amazon-aurora-dsql/index.html",
			state: "",
			shows: "the card of Amazon Aurora DSQL: the longest situation of a row",
		},
		{
			page: "cloudsoup/databases/amazon-rds/index.html",
			state: "",
			shows: "the card of Amazon RDS",
		},
		{
			page: "cloudsoup/databases/oracle-database-at-aws/index.html",
			state: "",
			shows: "the card of Oracle Database@AWS",
		},
		{
			page: "cloudsoup/databases/amazon-documentdb/index.html",
			state: "",
			shows:
				"the card of Amazon DocumentDB: the longest service name and longest reason of a row",
		},
		{
			page: "cloudsoup/databases/amazon-dynamodb/index.html",
			state: "",
			shows:
				"the card of Amazon DynamoDB: capabilities in no group, under Settings",
		},
		{
			page: "cloudsoup/databases/amazon-dynamodb/index.html",
			state: "#amazon-dynamodb--settings",
			shows:
				"the card of Amazon DynamoDB at its four capabilities in no group, under Settings",
		},
		{
			page: "cloudsoup/databases/amazon-keyspaces/index.html",
			state: "",
			shows: "the card of Amazon Keyspaces",
		},
		{
			page: "cloudsoup/databases/amazon-neptune/index.html",
			state: "",
			shows: "the card of Amazon Neptune",
		},
		{
			page: "cloudsoup/databases/amazon-elasticache/index.html",
			state: "",
			shows: "the card of Amazon ElastiCache",
		},
		{
			page: "cloudsoup/databases/amazon-memorydb/index.html",
			state: "",
			shows: "the card of Amazon MemoryDB",
		},
		{
			page: "cloudsoup/databases/amazon-timestream/index.html",
			state: "",
			shows: "the card of Amazon Timestream",
		},
	],
};
