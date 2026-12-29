export default {
	pages: {
		"cloudsoup/storage/index.html": {
			name: "The area of Storage",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/storage/amazon-s3/index.html": {
			name: "The card of Amazon S3",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/storage/amazon-ebs/index.html": {
			name: "The card of Amazon EBS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/storage/amazon-efs/index.html": {
			name: "The card of Amazon EFS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/storage/amazon-file-cache/index.html": {
			name: "The card of Amazon File Cache",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/storage/amazon-fsx/index.html": {
			name: "The card of Amazon FSx",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/storage/aws-storage-gateway/index.html": {
			name: "The card of AWS Storage Gateway",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/storage/aws-backup/index.html": {
			name: "The card of AWS Backup",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/storage/aws-elastic-disaster-recovery/index.html": {
			name: "The card of AWS Elastic Disaster Recovery",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/storage/index.html",
			state: "",
			choice: "overview",
			shows: "The Storage overview groups services by what they store.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?sound=off",
			shows: "the overview with the bar's sound switch off",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?q=s3",
			choice: "matches",
			shows: "The results for “s3” show a count and matching cards by area.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?q=elastic%20disaster%20recovery",
			shows:
				"The service name finds the AWS Elastic Disaster Recovery card under Storage",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?q=qldb",
			choice: "retired-service",
			shows:
				"The QLDB result shows the retired service and its migration links.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?q=zzzz",
			choice: "nothing-found",
			shows:
				"The search for “zzzz” leaves an empty list with the no-matches message.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?q=s3&load=loading",
			choice: "loading-search",
			shows:
				"The loading message stays below the search field while the index is on its way.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?q=s3&load=failed",
			choice: "failed-search",
			shows: "A notice says the search could not load and offers Retry.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?search=open",
			choice: "empty-search",
			device: "mobile",
			shows: "The empty search field has focus above the list.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?dialog=about",
			choice: "about",
			shows: "The About this page sheet sits over the dimmed overview.",
		},
		{
			page: "cloudsoup/storage/amazon-s3/index.html",
			state: "",
			design: "cloudsoup/storage/index.html#amazon-s3",
			choice: "full-card",
			shows:
				"The Amazon S3 card shows comparisons, settings, facts and sources.",
		},
		{
			page: "cloudsoup/storage/amazon-s3/index.html",
			state: "#amazon-s3--storage-classes",
			shows: "the S3 storage-class table under Choosing",
		},
		{
			page: "cloudsoup/storage/amazon-s3/index.html",
			state: "#amazon-s3--parts",
			design: "cloudsoup/storage/index.html#amazon-s3--parts",
			shows:
				"the Parts panel of Amazon S3 shows components and settings, including Object Ownership and its default",
		},
		{
			page: "cloudsoup/storage/amazon-ebs/index.html",
			state: "",
			design: "cloudsoup/storage/index.html#amazon-ebs",
			shows:
				"the card of Amazon EBS: a name that unfolds from its letters, the largest figures of a table",
		},
		{
			page: "cloudsoup/storage/amazon-efs/index.html",
			state: "",
			design: "cloudsoup/storage/index.html#amazon-efs",
			shows: "the card of Amazon EFS: a row",
		},
		{
			page: "cloudsoup/storage/amazon-efs/index.html",
			state: "#amazon-efs--throughput-modes",
			design: "cloudsoup/storage/index.html#amazon-efs--throughput-modes",
			shows:
				"the Throughput modes table and its plain-text default, Elastic; on a phone each row lists its column labels above or beside their values",
		},
		{
			page: "cloudsoup/storage/amazon-file-cache/index.html",
			state: "",
			design: "cloudsoup/storage/index.html#amazon-file-cache",
			shows: "the card of Amazon File Cache",
		},
		{
			page: "cloudsoup/storage/amazon-fsx/index.html",
			state: "",
			design: "cloudsoup/storage/index.html#amazon-fsx",
			shows:
				"the card of Amazon FSx: many statements, the longest name of a set of kinds, the longest comparison cell and figure",
		},
		{
			page: "cloudsoup/storage/aws-storage-gateway/index.html",
			state: "",
			design: "cloudsoup/storage/index.html#aws-storage-gateway",
			shows:
				"the card of AWS Storage Gateway: rows whose targets are services of another area (AWS Direct Connect, Amazon VPC)",
		},
		{
			page: "cloudsoup/storage/aws-backup/index.html",
			state: "",
			design: "cloudsoup/storage/index.html#aws-backup",
			shows:
				"the card of AWS Backup: a capability in no group beside named groups (Other settings), its detailed rules in full",
		},
		{
			page: "cloudsoup/storage/aws-backup/index.html",
			state: "#aws-backup--how-it-works",
			design: "cloudsoup/storage/index.html#aws-backup--how-it-works",
			shows: "the card of AWS Backup at How it works: all five rows visible",
		},
		{
			page: "cloudsoup/storage/aws-elastic-disaster-recovery/index.html",
			state: "",
			design: "cloudsoup/storage/index.html#aws-elastic-disaster-recovery",
			choice: "brief-card",
			shows:
				"The AWS Elastic Disaster Recovery card shows its definition and sources.",
		},
	],
};
