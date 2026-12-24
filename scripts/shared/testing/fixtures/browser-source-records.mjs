// Only the shipped question, deck and word values used by the source painters.
// biome-ignore-start lint/style/useNamingConvention: Product records use the shipped schema's field names.
export default {
	balloon: {
		storage: {
			questions: [
				{
					id: "amazon-s3-access-point-policy",
					family: "access",
					choice_kind: "sentence",
					difficulty: "explain",
					band: "court",
					situation: "Several research teams use the same S3 dataset.",
					ask: "What does an S3 access point give those teams?",
					rests_on: [
						"amazon-s3/purpose-4",
						"amazon-s3/definition-5",
						"amazon-s3/definition-6",
						"amazon-s3/access-5",
						"amazon-s3/reach-4",
					],
					services: ["amazon-s3"],
					choices: [
						{
							id: "access-point-policy-access-point",
							subject: "amazon-s3/access-point",
							is_right: true,
							text: "It gives applications access to shared data under its own policy.",
							statement: {
								pointer: "amazon-s3/definition-5",
								text: "An access point has its own access policy",
							},
							difference: null,
							facts: [],
						},
						{
							id: "access-point-policy-bucket-policy",
							subject: "amazon-s3/bucket-policy",
							is_right: false,
							text: "It gives the bucket a resource policy attached directly to it.",
							statement: {
								pointer: "amazon-s3/definition-6",
								text: "A resource-based policy attached to a bucket by its owner",
							},
							difference: {
								pointer: "amazon-s3/purpose-5",
								text: "Granting or denying access to the bucket and its objects, across accounts too",
							},
							facts: [],
						},
						{
							id: "access-point-policy-presigned-url",
							subject: "amazon-s3",
							is_right: false,
							text: "It gives a reader temporary access to one object.",
							statement: {
								pointer: "amazon-s3/access-5",
								text: "A presigned URL gives time-limited access to an object with no policy change",
							},
							difference: {
								pointer: "amazon-s3/access-1",
								text: "Private until you grant access with bucket policies, access control lists or access points",
							},
							facts: [],
						},
					],
					thread: [
						{
							pointer: "amazon-s3/access-1",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#features-access-management",
							],
							checked_on: null,
						},
						{
							pointer: "amazon-s3/access-5",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html#using-presigned-url",
							],
							checked_on: null,
						},
						{
							pointer: "amazon-s3/definition-5",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
							],
							checked_on: null,
						},
						{
							pointer: "amazon-s3/definition-6",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
							],
							checked_on: null,
						},
						{
							pointer: "amazon-s3/purpose-4",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#BasicsAccessPoints",
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
							],
							checked_on: null,
						},
						{
							pointer: "amazon-s3/purpose-5",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#BucketPolicies",
							],
							checked_on: null,
						},
						{
							pointer: "amazon-s3/reach-4",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#BasicsAccessPoints",
							],
							checked_on: null,
						},
					],
					field: "cloudballoon/groups/object.json#questions[0]",
					area: "storage",
					group: "object",
					groupPosition: 1,
					kind: "how",
				},
				{
					id: "amazon-s3-general-purpose-bucket-names",
					family: "pick-type",
					choice_kind: "name",
					difficulty: "recognise",
					band: "middle",
					situation:
						"Platform engineers need bucket names that stay unique across accounts and Regions in their partition.",
					ask: "Which bucket type has that naming scope?",
					rests_on: ["amazon-s3/definition-7", "amazon-s3/definition-8"],
					services: ["amazon-s3"],
					choices: [
						{
							id: "general-purpose-bucket-names-directory",
							subject: "amazon-s3/directory-buckets",
							is_right: false,
							text: "Directory buckets",
							statement: {
								pointer: "amazon-s3/definition-8",
								text: "Directory buckets organize objects hierarchically; in Availability Zones, they support S3 Express One Zone",
							},
							difference: {
								pointer: "amazon-s3/definition-7",
								text: "The original bucket type; names are unique across accounts and Regions in a partition",
							},
							facts: [],
						},
						{
							id: "general-purpose-bucket-names-general-purpose",
							subject: "amazon-s3/general-purpose-buckets",
							is_right: true,
							text: "General purpose buckets",
							statement: {
								pointer: "amazon-s3/definition-7",
								text: "The original bucket type; names are unique across accounts and Regions in a partition",
							},
							difference: null,
							facts: [],
						},
						{
							id: "general-purpose-bucket-names-table",
							subject: "amazon-s3/table-buckets",
							is_right: false,
							text: "Table buckets",
							statement: {
								pointer: "amazon-s3/definition-9",
								text: "Stores Apache Iceberg data for analytics and machine learning",
							},
							difference: {
								pointer: "amazon-s3/definition-7",
								text: "The original bucket type; names are unique across accounts and Regions in a partition",
							},
							facts: [],
						},
					],
					thread: [
						{
							pointer: "amazon-s3/definition-7",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
							],
							checked_on: null,
						},
						{
							pointer: "amazon-s3/definition-8",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
							],
							checked_on: null,
						},
						{
							pointer: "amazon-s3/definition-9",
							card: {
								area: "storage",
								service: "amazon-s3",
							},
							pages: [
								"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
							],
							checked_on: null,
						},
					],
					field: "cloudballoon/groups/object.json#questions[5]",
					area: "storage",
					group: "object",
					groupPosition: 1,
					kind: "which",
				},
			],
			services: {
				"storage/amazon-s3": {
					name: "Amazon S3",
					field:
						"cloudsoup/areas/storage.json#services[id=amazon-s3].short_name",
					icon: "Arch_Amazon-Simple-Storage-Service_64.svg",
					href: "../cloudsoup/storage/amazon-s3/index.html",
					reportName: "Amazon Simple Storage Service",
					reportField: "cloudballoon/groups/object.json#services[2].name",
				},
			},
		},
		analytics: {
			questions: [
				{
					id: "amazon-opensearch-service/use-2#compose",
					family: "job-to-name",
					choice_kind: "name",
					difficulty: "recognise",
					band: "ace",
					situation:
						"One workload needs a relational warehouse for batch reports. Another needs to retrieve entries with similar meanings from their embeddings.",
					ask: "Which pair covers the warehouse and the similarity lookup?",
					rests_on: [
						"amazon-opensearch-service/use-2",
						"amazon-redshift/use-1",
						"amazon-redshift/definition-1",
						"amazon-athena/use-1",
						"aws-quick/definition-1",
						"aws-quick/instead-1",
						"amazon-athena/definition-1",
					],
					services: ["amazon-opensearch-service", "amazon-redshift"],
					choices: [
						{
							id: "amazon-opensearch-service-use-2-compose-amazon-athena",
							subject: "amazon-athena",
							is_right: false,
							text: "Amazon Athena",
							statement: {
								pointer: "amazon-athena/use-1",
								text: "Athena queries it there directly, so the data need not move first",
							},
							difference: {
								pointer: "amazon-athena/definition-1",
								text: "An interactive query service for analyzing data in Amazon S3 with standard SQL",
							},
							facts: [],
						},
						{
							id: "amazon-opensearch-service-use-2-compose-amazon-opensearch-service",
							subject: "amazon-opensearch-service",
							is_right: true,
							text: "Amazon OpenSearch Service",
							statement: {
								pointer: "amazon-opensearch-service/use-2",
								text: "Vector search compares embeddings to find semantically similar items",
							},
							difference: null,
							facts: [],
						},
						{
							id: "amazon-opensearch-service-use-2-compose-amazon-redshift",
							subject: "amazon-redshift",
							is_right: true,
							text: "Amazon Redshift",
							statement: {
								pointer: "amazon-redshift/use-1",
								text: "Redshift is built for fast batch analysis and reporting",
							},
							difference: null,
							facts: [],
						},
						{
							id: "amazon-opensearch-service-use-2-compose-aws-quick",
							subject: "aws-quick",
							is_right: false,
							text: "AWS Quick",
							statement: {
								pointer: "aws-quick/definition-1",
								text: "An AI-powered service for analysis and automation through natural-language chat",
							},
							difference: {
								pointer: "aws-quick/instead-1",
								text: "Amazon OpenSearch Service replaces failed cluster nodes. Quick automates tasks through chat.",
							},
							facts: [],
						},
					],
					thread: [
						{
							pointer: "amazon-athena/definition-1",
							card: {
								area: "analytics",
								service: "amazon-athena",
							},
							pages: [
								"https://docs.aws.amazon.com/athena/latest/ug/what-is.html#what-is",
							],
							checked_on: "2026-11-26",
						},
						{
							pointer: "amazon-athena/use-1",
							card: {
								area: "analytics",
								service: "amazon-athena",
							},
							pages: [
								"https://docs.aws.amazon.com/athena/latest/ug/what-is.html#what-is",
							],
							checked_on: "2026-11-26",
						},
						{
							pointer: "amazon-opensearch-service/use-2",
							card: {
								area: "analytics",
								service: "amazon-opensearch-service",
							},
							pages: [
								"https://docs.aws.amazon.com/opensearch-service/latest/developerguide/vector-search.html#vector-search",
							],
							checked_on: "2026-11-26",
						},
						{
							pointer: "amazon-redshift/definition-1",
							card: {
								area: "analytics",
								service: "amazon-redshift",
							},
							pages: [
								"https://docs.aws.amazon.com/redshift/latest/gsg/getting-started.html#getting-started",
							],
							checked_on: "2026-11-26",
						},
						{
							pointer: "amazon-redshift/use-1",
							card: {
								area: "analytics",
								service: "amazon-redshift",
							},
							pages: [
								"https://docs.aws.amazon.com/redshift/latest/gsg/getting-started.html#getting-started",
							],
							checked_on: "2026-11-26",
						},
						{
							pointer: "aws-quick/definition-1",
							card: {
								area: "analytics",
								service: "aws-quick",
							},
							pages: [
								"https://docs.aws.amazon.com/quick/latest/userguide/what-is.html#what-is",
							],
							checked_on: "2026-11-26",
						},
						{
							pointer: "aws-quick/instead-1",
							card: {
								area: "analytics",
								service: "aws-quick",
							},
							pages: [
								"https://docs.aws.amazon.com/quick/latest/userguide/what-is.html#what-is",
								"https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html#what-is",
							],
							checked_on: "2026-11-26",
						},
					],
					field: "cloudballoon/groups/query-and-search.json#questions[11]",
					area: "analytics",
					group: "query-and-search",
					groupPosition: 1,
					kind: "when",
				},
			],
			services: {
				"analytics/amazon-athena": {
					name: "Athena",
					field:
						"cloudsoup/areas/analytics.json#services[id=amazon-athena].short_name",
					icon: "Arch_Amazon-Athena_64.svg",
					href: "../cloudsoup/analytics/amazon-athena/index.html",
					reportName: "Amazon Athena",
					reportField:
						"cloudballoon/groups/query-and-search.json#services[0].name",
				},
				"analytics/amazon-opensearch-service": {
					name: "OpenSearch Service",
					field:
						"cloudsoup/areas/analytics.json#services[id=amazon-opensearch-service].short_name",
					icon: "Arch_Amazon-OpenSearch-Service_64.svg",
					href: "../cloudsoup/analytics/amazon-opensearch-service/index.html",
					reportName: "Amazon OpenSearch Service",
					reportField:
						"cloudballoon/groups/query-and-search.json#services[1].name",
				},
				"analytics/amazon-redshift": {
					name: "Amazon Redshift",
					field:
						"cloudsoup/areas/analytics.json#services[id=amazon-redshift].short_name",
					icon: "Arch_Amazon-Redshift_64.svg",
					href: "../cloudsoup/analytics/amazon-redshift/index.html",
					reportName: "Amazon Redshift",
					reportField:
						"cloudballoon/groups/query-and-search.json#services[2].name",
				},
				"analytics/aws-quick": {
					name: "AWS Quick",
					field:
						"cloudsoup/areas/analytics.json#services[id=aws-quick].short_name",
					icon: "Arch_Amazon-Quick_64.svg",
					href: "../cloudsoup/analytics/aws-quick/index.html",
					reportName: "AWS Quick",
					reportField:
						"cloudballoon/groups/query-and-search.json#services[3].name",
				},
			},
		},
		words: {
			"source.cloudSoup": "{cloud} {soup}",
			"masthead.cloud": "Cloud",
			"bar.products.cloudsoup": "Soup",
			"common.newTab": "(opens a new tab)",
			"source.awsPage": "{provider} page",
			"source.aws": "AWS",
			"search.webSearch.answer._rules.pick.single.right": "confirmed",
			"search.webSearch.answer.template":
				"{context} {ask} Answer: {answer}.{picked} {phrase}",
			"search.webSearch.answer.phrases.confirmed":
				"Which clue confirms this answer?",
			"search.webSearch.questionName":
				"Search the web about the question: {ask}",
			"search.webSearch.label": "Search the web",
			"search.webSearch.answer._rules.pick.single.wrong": "missedPick",
			"search.webSearch.answer.picked": " I picked {pick}.",
			"search.webSearch.answer.phrases.missedPick":
				"Why does the correct answer fit where my pick falls short?",
			"search.webSearch.answer._rules.pick.single.late": "late",
			"search.webSearch.answer.phrases.late":
				"How can I work from the clues to each part of the revealed answer?",
			"pick.sentenceWithStatement": "{choice} {statement}",
			"pick.withStatement": "{choice}: {statement}",
		},
	},
	forest: {
		deck: [
			{
				id: "amazon-ebs/definition-8#job-to-name",
				area: "storage",
				service: "amazon-ebs",
				topic: "amazon-ebs/how-it-works",
				family: "job-to-name",
				kind: "when",
				suit: "how",
				rank: "A",
				band: "ace",
				creature: "tree",
				height: "ace",
				hasClue: true,
				stripHidden: false,
				hasServiceIcon: true,
				rests_on: ["amazon-ebs/definition-8"],
				right: ["answer"],
				wrong: ["wrong:0", "wrong:1"],
				choiceVersion: 1,
				choiceLabels: {
					answer: "io2 Block Express",
					"wrong:0": "io1",
					"wrong:1": "gp3",
				},
				face: '<span class="card" data-suit="how" data-kind="when" data-band="solid" data-creature="tree" data-id="amazon-ebs/definition-8#job-to-name"><span class="corner"><b class="rank" data-field="cloudforest/rules.json#rank_bands[band=ace].ranks[0]">A</b><svg class="sign" aria-hidden="true"><use href="#suit-how"/></svg></span><span class="visually-hidden"><span data-label="suit.how">Leaf</span></span><span class="field"><svg class="art" aria-hidden="true"><use href="#game-icon-willow-tree"/></svg></span><span class="caption" data-caption="area" data-field="cloudsoup/index.json#areas[id=storage].name"><span class="caption-text">Storage</span></span></span>',
				print: "solid",
				page: {
					prompt: {
						ask: "Name the volume type.",
						clue: "A volume type on Amazon EBS has 99.999 percent durability and targets an average latency under 500 microseconds for 16 KiB reads and writes.",
					},
					explanation:
						"99.999% durable. Targets average latency under 500 microseconds for 16 KiB I/O.",
					service: "Amazon Elastic Block Store",
					tile: '<span class="icon-backing"><img src="../shared/icons/aws/Arch_Amazon-Elastic-Block-Store_64.svg" alt="" width="24" height="24"></span>',
					soup: [
						"../cloudsoup/storage/amazon-ebs/index.html#amazon-ebs_2f_definition-8",
					],
					soupNames: ["Amazon Elastic Block Store"],
					sources: [
						"https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html",
					],
				},
			},
		],
		pageWords: {
			"source.pages.ebsUserguideEbsVolumeTypes": { one: "EBS volume types" },
		},
		tableWords: {
			"common.awsPage": {
				one: "AWS page",
			},
			"source.cloudSoup": {
				one: "{cloud} {soup}",
			},
			"masthead.cloud": {
				one: "Cloud",
			},
			"bar.products.cloudsoup": {
				one: "Soup",
			},
			"common.newTab": {
				one: "(opens a new tab)",
			},
			"source.awsPage": {
				one: "{provider} page",
			},
			"source.aws": {
				one: "AWS",
			},
			"hint.aloud": {
				one: "Say your answer aloud.",
			},
			"setup.aloud": {
				one: "Say",
			},
			"search.webSearch.answer._rules.aloud.single.unmarked": {
				one: "omitLink",
			},
			"verdict.answer": {
				one: "Correct answer:",
			},
			"question.mark": {
				one: " · ",
			},
			"verdict.said": {
				one: "Your answer:",
			},
			"search.webSearch.answer._rules.pick.single.right": {
				one: "confirmed",
			},
			"search.webSearch.answer.template": {
				one: "{context} {ask} Answer: {answer}.{picked} {phrase}",
			},
			"search.webSearch.answer.phrases.confirmed": {
				one: "Which clue confirms this answer?",
			},
			"search.webSearch.questionName": {
				one: "Search the web about the question: {ask}",
			},
			"search.webSearch.label": {
				one: "Search the web",
			},
			"verdict.right": {
				one: "Right",
			},
			"act.next": {
				one: "Next turn",
			},
			"search.webSearch.answer._rules.pick.single.wrong": {
				one: "missedPick",
			},
			"search.webSearch.answer.picked": {
				one: " I picked {pick}.",
			},
			"search.webSearch.answer.phrases.missedPick": {
				one: "Why does the correct answer fit where my pick falls short?",
			},
			"verdict.wrong": {
				one: "Wrong",
			},
		},
	},
};
// biome-ignore-end lint/style/useNamingConvention: End of the shipped record values.
