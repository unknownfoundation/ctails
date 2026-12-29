export default [
	{
		checkedOn: {
			day: "2026-11-26",
			ref: "cloudsoup/areas/containers.json#services[id=amazon-ecs].checked_on",
		},
		definitions: [
			{
				claim: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-1].claim",
					text: "Object storage: data kept as objects in buckets and accessed through an API over the internet",
				},
				folded: false,
				heading: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-1].heading",
					text: "Definition",
				},
				id: "definition-1",
				kind: "definition",
				label: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-1].heading",
					text: "Definition",
				},
				level: 1,
				quote: {
					href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
					id: "quote-1",
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-1].text",
					text: "Amazon Simple Storage Service (Amazon S3) is an object storage service that offers",
				},
				quotes: [
					{
						href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
						id: "quote-1",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-1].text",
						text: "Amazon Simple Storage Service (Amazon S3) is an object storage service that offers",
					},
					{
						href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
						id: "quote-2",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-2].text",
						text: "Amazon S3 is an object storage service that stores data as objects, hierarchical data, or tabular data within buckets.",
					},
					{
						href: "https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-storage-service.html",
						id: "quote-3",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-3].text",
						text: "Object storage provides easy access to data through an application programming interface (API) over the internet",
					},
				],
				reason: null,
				situation: null,
				target: null,
			},
		],
		formerNames: [],
		group: "object",
		icon: null,
		id: "amazon-s3",
		name: {
			ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].name",
			text: "Amazon Simple Storage Service",
		},
		notes: [],
		numbers: [
			{
				facts: ["amazon-s3/object:maximum-multipart-upload-size"],
				folded: false,
				label: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].facts[0].label",
					text: "Maximum multipart upload size",
				},
				level: 2,
				of: [
					{
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.component_groups[id=stored-data].components[id=amazon-s3/object].name",
						text: "Object",
					},
				],
				quotes: [
					{
						href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/upload-objects.html#upload-objects",
						id: "quote-164",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-164].text",
						text: "Using the multipart upload API operation, you can upload a single large object, up to 50 TB in size.",
					},
				],
				unitLabel: null,
				value: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].facts[0].text",
					text: "up to 50 TB",
				},
			},
			{
				condition: "after a quota request for one account in one Region",
				facts: [
					"aws-step-functions/standard-workflow:minimum-execution-history-retention-by-request",
				],
				folded: false,
				label: {
					ref: "cloudsoup/areas/application-integration.json#services[id=aws-step-functions].facts[3].label",
					text: "Requested history retention",
				},
				level: 2,
				of: [
					{
						ref: "cloudsoup/areas/application-integration.json#services[id=aws-step-functions].parts.type_groups[id=workflow-types].types[id=aws-step-functions/standard-workflow].name",
						text: "Standard Workflows",
					},
				],
				quotes: [
					{
						href: "https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html#express-at-least-once-execution",
						id: "quote-76",
						ref: "cloudsoup/areas/application-integration.json#services[id=aws-step-functions].quotes[id=quote-76].text",
						text: "you can reduce the execution history retention period to 30 days by sending a quota request.",
					},
					{
						href: "https://docs.aws.amazon.com/step-functions/latest/dg/service-quotas.html#service-limits-state-machine-executions",
						id: "history-retention-account-region",
						ref: "cloudsoup/areas/application-integration.json#services[id=aws-step-functions].quotes[id=history-retention-account-region].text",
						text: "The change to reduce the retention period to 30 days applies per account per Region.",
					},
				],
				unitLabel: null,
				value: {
					ref: "cloudsoup/areas/application-integration.json#services[id=aws-step-functions].facts[3].text",
					text: "30 days",
				},
			},
		],
		pageCount: {
			count: 28,
			ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].page_count",
		},
		panels: {
			choose: [
				{
					form: "use",
					id: "use",
					lines: [
						{
							claim: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=use-1].claim",
								text: "A bucket name and key identify an object",
							},
							folded: false,
							heading: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=use-1].heading",
								text: "When to use",
							},
							id: "use-1",
							kind: "use",
							label: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=use-1].heading",
								text: "When to use",
							},
							level: 1,
							quote: {
								href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
								id: "quote-4",
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-4].text",
								text: "Every object in Amazon S3 can be uniquely addressed through the combination of the web service endpoint, bucket name, key",
							},
							quotes: [
								{
									href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
									id: "quote-4",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-4].text",
									text: "Every object in Amazon S3 can be uniquely addressed through the combination of the web service endpoint, bucket name, key",
								},
								{
									href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
									id: "quote-36",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-36].text",
									text: "An object key (or key name) is the unique identifier for an object within a bucket.",
								},
							],
							reason: null,
							situation: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=use-1].situation",
								text: "Users upload photos to fetch later by name",
							},
							target: null,
						},
						{
							claim: {
								ref: "cloudsoup/areas/databases.json#services[id=amazon-aurora].statements[id=practice-1].claim",
								text: "Spread the primary and the readers over several Availability Zones",
							},
							folded: false,
							heading: {
								ref: "cloudsoup/areas/databases.json#services[id=amazon-aurora].statements[id=practice-1].heading",
								text: "Best practices",
							},
							id: "practice-1",
							kind: "practice",
							label: {
								ref: "cloudsoup/areas/databases.json#services[id=amazon-aurora].statements[id=practice-1].heading",
								text: "Best practices",
							},
							level: 2,
							quote: {
								href: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Concepts.AuroraHighAvailability.html#Concepts.AuroraHighAvailability.Instances",
								id: "quote-24",
								ref: "cloudsoup/areas/databases.json#services[id=amazon-aurora].quotes[id=quote-24].text",
								text: "distribute the primary instance and reader instances in your DB cluster over multiple AZs",
							},
							quotes: [
								{
									href: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Concepts.AuroraHighAvailability.html#Concepts.AuroraHighAvailability.Instances",
									id: "quote-24",
									ref: "cloudsoup/areas/databases.json#services[id=amazon-aurora].quotes[id=quote-24].text",
									text: "distribute the primary instance and reader instances in your DB cluster over multiple AZs",
								},
								{
									href: "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Concepts.AuroraHighAvailability.html#Concepts.AuroraHighAvailability.Instances",
									id: "quote-25",
									ref: "cloudsoup/areas/databases.json#services[id=amazon-aurora].quotes[id=quote-25].text",
									text: "an issue that affects an entire AZ doesn't cause an outage for your cluster",
								},
							],
							reason: {
								ref: "cloudsoup/areas/databases.json#services[id=amazon-aurora].statements[id=practice-1].reason",
								text: "A problem hitting one whole zone then does not take the cluster down",
							},
							situation: null,
							target: null,
						},
					],
					name: {
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=use-1].heading",
						text: "When to use",
					},
				},
			],
			cost: [
				{
					form: "rules",
					id: "what-is-paid-for",
					lines: [
						{
							claim: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=pays-for-1].claim",
								text: "Amazon S3 charges for what you use",
							},
							folded: false,
							heading: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=pays-for-1].heading",
								text: "Cost",
							},
							id: "pays-for-1",
							kind: "pays-for",
							label: {
								word: "panel.paysFor",
							},
							level: 1,
							quote: {
								href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
								id: "quote-20",
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-20].text",
								text: "Choosing a storage class designed for your use case lets you optimize storage costs, performance, and availability for your objects.",
							},
							quotes: [
								{
									href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
									id: "quote-20",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-20].text",
									text: "Choosing a storage class designed for your use case lets you optimize storage costs, performance, and availability for your objects.",
								},
								{
									href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#PayingforStorage",
									id: "quote-9007",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-9007].text",
									text: "Amazon S3 charges you only for what you actually use, with no hidden fees and no overage charges.",
								},
							],
							reason: null,
							situation: null,
							target: null,
						},
					],
					name: {
						word: "panel.paysFor",
					},
				},
				{
					form: "rules",
					id: "what-makes-the-bill-grow",
					lines: [
						{
							claim: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=grows-when-1].claim",
								text: "Saved versions count as full objects, so overwrites grow storage",
							},
							folded: false,
							heading: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=grows-when-1].heading",
								text: "Cost",
							},
							id: "grows-when-1",
							kind: "grows-when",
							label: {
								word: "panel.growsWhen",
							},
							level: 1,
							quote: {
								href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html",
								id: "quote-23",
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-23].text",
								text: "Each version of an object is the entire object; it is not just a diff from the previous version.",
							},
							quotes: [
								{
									href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html",
									id: "quote-23",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-23].text",
									text: "Each version of an object is the entire object; it is not just a diff from the previous version.",
								},
								{
									href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html",
									id: "quote-24",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-24].text",
									text: "if you have three versions of an object stored, you are charged for three objects.",
								},
							],
							reason: null,
							situation: null,
							target: null,
						},
					],
					name: {
						word: "panel.growsWhen",
					},
				},
				{
					form: "rules",
					id: "cost-against-a-neighbour",
					lines: [
						{
							claim: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=cost-vs-1].claim",
								text: "Keeping data in one Availability Zone makes One Zone-IA cost less than Standard-IA",
							},
							folded: false,
							heading: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=cost-vs-1].heading",
								text: "Cost",
							},
							id: "cost-vs-1",
							kind: "cost-vs",
							label: {
								word: "panel.costVs",
							},
							level: 1,
							quote: {
								href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
								id: "quote-25",
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-25].text",
								text: "stores the object data in only one Availability Zone, which makes it less expensive than S3 Standard-IA",
							},
							quotes: [
								{
									href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
									id: "quote-25",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-25].text",
									text: "stores the object data in only one Availability Zone, which makes it less expensive than S3 Standard-IA",
								},
							],
							reason: null,
							situation: null,
							target: {
								area: "storage",
								name: {
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].short_name",
									text: "Amazon S3",
								},
								service: "amazon-s3",
							},
						},
					],
					name: {
						word: "panel.costVs",
					},
				},
			],
			parts: [
				{
					form: "comps",
					id: "stored-data",
					items: [
						{
							default: null,
							id: "amazon-s3/object",
							legacyId: "amazon-s3--object",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-3].claim",
										text: "A file together with the metadata that describes it",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-3].heading",
										text: "Definition",
									},
									id: "definition-3",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-3].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
										id: "quote-34",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-34].text",
										text: "An object is a file and any metadata that describes the file.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
											id: "quote-34",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-34].text",
											text: "An object is a file and any metadata that describes the file.",
										},
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
											id: "quote-35",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-35].text",
											text: "Objects are the fundamental entities stored in Amazon S3.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=purpose-2].claim",
										text: "The thing a file becomes when you upload it",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=purpose-2].heading",
										text: "Purpose",
									},
									id: "purpose-2",
									kind: "purpose",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=purpose-2].heading",
										text: "Purpose",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/upload-objects.html#upload-objects",
										id: "quote-93",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-93].text",
										text: "When you upload a file to Amazon S3, it is stored as an S3 object.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/upload-objects.html#upload-objects",
											id: "quote-93",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-93].text",
											text: "When you upload a file to Amazon S3, it is stored as an S3 object.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=constraint-3].claim",
										text: "Of two simultaneous put requests to one key, the one with the later timestamp wins",
									},
									folded: true,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=constraint-3].heading",
										text: "How it works",
									},
									id: "constraint-3",
									kind: "constraint",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=constraint-3].heading",
										text: "How it works",
									},
									level: 3,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#ConsistencyModel",
										id: "quote-106",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-106].text",
										text: "If two PUT requests are simultaneously made to the same key, the request with the latest timestamp wins.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#ConsistencyModel",
											id: "quote-106",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-106].text",
											text: "If two PUT requests are simultaneously made to the same key, the request with the latest timestamp wins.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.component_groups[id=stored-data].components[id=amazon-s3/object].name",
								text: "Object",
							},
							options: [],
						},
					],
					name: {
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.component_groups[id=stored-data].name",
						text: "Stored data",
					},
					table: null,
				},
				{
					component: null,
					defaultType: null,
					form: "types",
					id: "storage-classes",
					items: [
						{
							default: null,
							id: "amazon-s3/s3-standard",
							legacyId: "amazon-s3--s3-standard",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-11].claim",
										text: "S3 Standard is the default for multiple reads per month, with millisecond access",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-11].heading",
										text: "Definition",
									},
									id: "definition-11",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-11].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
										id: "quote-41",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-41].text",
										text: "S3 Standard (STANDARD) Frequently accessed data (more than once a month) with millisecond access",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
											id: "quote-41",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-41].text",
											text: "S3 Standard (STANDARD) Frequently accessed data (more than once a month) with millisecond access",
										},
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html#sc-freq-data-access",
											id: "quote-174",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-174].text",
											text: "S3 Standard (STANDARD) - The default storage class.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.type_groups[id=storage-classes].types[id=amazon-s3/s3-standard].name",
								text: "S3 Standard",
							},
							options: [],
						},
					],
					name: {
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.type_groups[id=storage-classes].name",
						text: "Storage classes",
					},
					table: null,
				},
				{
					component: null,
					defaultType: "amazon-efs/elastic",
					form: "types",
					id: "throughput-modes",
					items: [
						{
							default: null,
							id: "amazon-efs/elastic",
							legacyId: "amazon-efs--elastic",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].statements[id=definition-9].claim",
										text: "The default mode; it scales throughput by itself, so you provision none",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].statements[id=definition-9].heading",
										text: "Definition",
									},
									id: "definition-9",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].statements[id=definition-9].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#elastic",
										id: "quote-80",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-80].text",
										text: "For file systems that are using Elastic throughput, Amazon EFS automatically scales throughput performance up or down",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#elastic",
											id: "quote-80",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-80].text",
											text: "For file systems that are using Elastic throughput, Amazon EFS automatically scales throughput performance up or down",
										},
										{
											href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#elastic",
											id: "quote-81",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-81].text",
											text: "you don't need to specify or provision the throughput capacity to meet your application needs",
										},
										{
											href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#choosing",
											id: "quote-83",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-83].text",
											text: "Use the default Elastic throughput when you have spiky or unpredictable workloads and performance requirements that are difficult to forecast",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].types[id=amazon-efs/elastic].name",
								text: "Elastic",
							},
							options: [],
						},
						{
							default: null,
							id: "amazon-efs/provisioned",
							legacyId: "amazon-efs--provisioned",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].statements[id=definition-10].claim",
										text: "You set the throughput the file system can drive, whatever its size",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].statements[id=definition-10].heading",
										text: "Definition",
									},
									id: "definition-10",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].statements[id=definition-10].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#provisioned-throughput",
										id: "quote-85",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-85].text",
										text: "With Provisioned throughput, you specify a level of throughput that the file system can drive",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#provisioned-throughput",
											id: "quote-85",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-85].text",
											text: "With Provisioned throughput, you specify a level of throughput that the file system can drive",
										},
										{
											href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#provisioned-throughput",
											id: "quote-86",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-86].text",
											text: "independent of the file system's size or burst credit balance",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].types[id=amazon-efs/provisioned].name",
								text: "Provisioned",
							},
							options: [],
						},
					],
					name: {
						ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].name",
						text: "Throughput modes",
					},
					table: {
						columns: [
							{
								attribute: "maximum-read-throughput-regional-general-purpose",
								heading: {
									ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].comparison.columns[1].heading",
									text: "Maximum read throughput (GiBps)",
								},
								kind: "range",
								unit: "GiBps",
								unitLabel: null,
							},
							{
								attribute: "supports-archive-storage-class",
								heading: {
									ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].comparison.columns[2].heading",
									text: "EFS Archive support",
								},
								kind: "flag",
								unit: null,
								unitLabel: null,
							},
						],
						rows: [
							{
								cells: [
									{
										condition:
											"for Regional file systems in General Purpose mode",
										flag: null,
										folded: false,
										maximum: 60,
										minimum: 20,
										quote: {
											additionalQuotes: [],
											columnHeader: {
												ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-99].column_header",
												text: "Maximum throughput",
											},
											href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#performance-overview",
											id: "quote-99",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-99].text",
											rowHeader: {
												ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-99].row_header",
												text: "Regional",
											},
											text: "20-60 gibibytes per second (GiBps)",
										},
										text: {
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].comparison.rows[type=amazon-efs/elastic].cells[1].text",
											text: "20 to 60",
										},
									},
									{
										flag: true,
										folded: false,
										maximum: null,
										minimum: null,
										quote: {
											additionalQuotes: [],
											columnHeader: null,
											href: "https://docs.aws.amazon.com/efs/latest/ug/features.html#storage-classes",
											id: "quote-56",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-56].text",
											rowHeader: null,
											text: "The EFS Archive storage class is supported on EFS file systems with Elastic throughput.",
										},
										text: {
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].comparison.rows[type=amazon-efs/elastic].cells[2].text",
											text: "yes",
										},
									},
								],
								name: {
									ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].types[id=amazon-efs/elastic].name",
									text: "Elastic",
								},
								type: "amazon-efs/elastic",
							},
							{
								cells: [
									{
										condition:
											"for Regional file systems in General Purpose mode",
										flag: null,
										folded: false,
										maximum: 10,
										minimum: 3,
										quote: {
											additionalQuotes: [],
											columnHeader: {
												ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-100].column_header",
												text: "Maximum throughput",
											},
											href: "https://docs.aws.amazon.com/efs/latest/ug/performance.html#performance-overview",
											id: "quote-100",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-100].text",
											rowHeader: {
												ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-100].row_header",
												text: "Regional",
											},
											text: "3-10 GiBps",
										},
										text: {
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].comparison.rows[type=amazon-efs/provisioned].cells[1].text",
											text: "3 to 10",
										},
									},
									{
										flag: false,
										folded: false,
										maximum: null,
										minimum: null,
										quote: {
											additionalQuotes: [],
											columnHeader: null,
											href: "https://docs.aws.amazon.com/efs/latest/ug/features.html#storage-classes",
											id: "quote-57",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-57].text",
											rowHeader: null,
											text: "If your file system has a lifecycle policy that transitions data to Archive, you cannot change the throughput mode to Bursting or Provisioned.",
										},
										text: {
											ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].comparison.rows[type=amazon-efs/provisioned].cells[2].text",
											text: "no",
										},
									},
								],
								name: {
									ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].parts.type_groups[id=throughput-modes].types[id=amazon-efs/provisioned].name",
									text: "Provisioned",
								},
								type: "amazon-efs/provisioned",
							},
						],
					},
				},
				{
					component: null,
					defaultType: "aws-systems-manager/standard",
					form: "types",
					id: "parameter-tiers",
					items: [
						{
							default: null,
							id: "aws-systems-manager/standard",
							legacyId: "aws-systems-manager--standard",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].statements[id=definition-13].claim",
										text: "The Standard tier for most configuration data",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].statements[id=definition-13].heading",
										text: "Definition",
									},
									id: "definition-13",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].statements[id=definition-13].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html#parameter-store-tiers-introduction",
										id: "quote-27",
										ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].quotes[id=quote-27].text",
										text: "Use standard parameters for most configuration data.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html#parameter-store-tiers-introduction",
											id: "quote-27",
											ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].quotes[id=quote-27].text",
											text: "Use standard parameters for most configuration data.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].parts.type_groups[id=parameter-tiers].types[id=aws-systems-manager/standard].name",
								text: "Standard",
							},
							options: [],
						},
					],
					name: {
						ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].parts.type_groups[id=parameter-tiers].name",
						text: "Parameter tiers",
					},
					table: {
						columns: [
							{
								attribute: "maximum-value-size",
								heading: {
									ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].parts.type_groups[id=parameter-tiers].comparison.columns[0].heading",
									text: "Maximum parameter value size (KB)",
								},
								kind: "number",
								unit: "kilobyte",
								unitLabel: null,
							},
							{
								attribute: "maximum-parameters-per-account-per-region",
								heading: {
									ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].parts.type_groups[id=parameter-tiers].comparison.columns[1].heading",
									text: "Parameter limit (parameters)",
								},
								kind: "number",
								unit: "parameter",
								unitLabel: null,
							},
						],
						rows: [
							{
								cells: [
									{
										flag: null,
										folded: false,
										maximum: 4,
										minimum: 4,
										quote: {
											additionalQuotes: [],
											columnHeader: {
												ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].quotes[id=quote-48].column_header",
												text: "Standard",
											},
											href: "https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html#parameter-store-tiers-introduction",
											id: "quote-48",
											ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].quotes[id=quote-48].text",
											rowHeader: {
												ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].quotes[id=quote-48].row_header",
												text: "Maximum value size",
											},
											text: "4 KB",
										},
										text: {
											ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].parts.type_groups[id=parameter-tiers].comparison.rows[type=aws-systems-manager/standard].cells[0].text",
											text: "4",
										},
									},
									{
										condition: "per AWS account in each Region",
										flag: null,
										folded: false,
										maximum: 10000,
										minimum: 10000,
										quote: {
											additionalQuotes: [],
											columnHeader: {
												ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].quotes[id=quote-46].column_header",
												text: "Standard",
											},
											href: "https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html#parameter-store-tiers-introduction",
											id: "quote-46",
											ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].quotes[id=quote-46].text",
											rowHeader: {
												ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].quotes[id=quote-46].row_header",
												text: "Maximum parameters (per AWS account and AWS Region)",
											},
											text: "10,000",
										},
										text: {
											ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].parts.type_groups[id=parameter-tiers].comparison.rows[type=aws-systems-manager/standard].cells[1].text",
											text: "10000",
										},
									},
								],
								name: {
									ref: "cloudsoup/areas/management.json#services[id=aws-systems-manager].parts.type_groups[id=parameter-tiers].types[id=aws-systems-manager/standard].name",
									text: "Standard",
								},
								type: "aws-systems-manager/standard",
							},
						],
					},
				},
				{
					component: null,
					defaultType: null,
					form: "types",
					id: "file-system-types",
					items: [
						{
							default: null,
							id: "amazon-fsx/lustre",
							legacyId: "amazon-fsx--lustre",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].statements[id=lustre-definition-1].claim",
										text: "A file system that scales out across many file servers and disks",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].statements[id=lustre-definition-1].heading",
										text: "Definition",
									},
									id: "lustre-definition-1",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].statements[id=lustre-definition-1].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/fsx/latest/LustreGuide/what-is.html#what-is",
										id: "quote-3",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].quotes[id=quote-3].text",
										text: "FSx for Lustre makes it easy and cost-effective to launch and run the popular, high-performance Lustre file system",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/fsx/latest/LustreGuide/what-is.html#what-is",
											id: "quote-3",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].quotes[id=quote-3].text",
											text: "FSx for Lustre makes it easy and cost-effective to launch and run the popular, high-performance Lustre file system",
										},
										{
											href: "https://docs.aws.amazon.com/fsx/latest/LustreGuide/performance.html#performance-overview",
											id: "quote-90",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].quotes[id=quote-90].text",
											text: "Lustre file systems scale horizontally across multiple file servers and disks",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].parts.type_groups[id=file-system-types].types[id=amazon-fsx/lustre].name",
								text: "FSx for Lustre",
							},
							options: [],
						},
					],
					name: {
						ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].parts.type_groups[id=file-system-types].name",
						text: "File system types",
					},
					table: {
						columns: [
							{
								attribute: "file-access-protocol",
								heading: {
									ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].parts.type_groups[id=file-system-types].comparison.columns[0].heading",
									text: "File access protocol",
								},
								kind: "written",
								unit: null,
								unitLabel: null,
							},
							{
								attribute: "file-data-placement",
								heading: {
									ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].parts.type_groups[id=file-system-types].comparison.columns[2].heading",
									text: "File data placement",
								},
								kind: "written",
								unit: null,
								unitLabel: null,
							},
						],
						rows: [
							{
								cells: [
									null,
									{
										flag: null,
										folded: false,
										maximum: null,
										minimum: null,
										quote: {
											additionalQuotes: [
												{
													href: "https://docs.aws.amazon.com/fsx/latest/LustreGuide/using-fsx-lustre.html#persistent-file-system",
													id: "quote-lustre-persistent-ssd-hdd-placement",
													ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].quotes[id=quote-lustre-persistent-ssd-hdd-placement].text",
													text: "For SSD and HDD-based file systems, data is automatically replicated within the same Availability Zone in which the file system is located.",
												},
												{
													href: "https://docs.aws.amazon.com/fsx/latest/LustreGuide/using-fsx-lustre.html#persistent-file-system",
													id: "quote-lustre-intelligent-tiering-placement",
													ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].quotes[id=quote-lustre-intelligent-tiering-placement].text",
													text: "For Intelligent-Tiering file systems, data is replicated across multiple Availability Zones.",
												},
												{
													href: "https://docs.aws.amazon.com/fsx/latest/LustreGuide/using-fsx-lustre.html#persistent-2-lustre",
													id: "quote-lustre-persistent-2-storage",
													ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].quotes[id=quote-lustre-persistent-2-storage].text",
													text: "Persistent 2 file systems support SSD and Intelligent-Tiering storage classes.",
												},
											],
											columnHeader: null,
											href: "https://docs.aws.amazon.com/fsx/latest/LustreGuide/using-fsx-lustre.html#scratch-file-system",
											id: "quote-126",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].quotes[id=quote-126].text",
											rowHeader: null,
											text: "Data isn't replicated and doesn't persist if a file server fails",
										},
										text: {
											ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].parts.type_groups[id=file-system-types].comparison.rows[type=amazon-fsx/lustre].cells[2].text",
											text: "Scratch has no replicas. Persistent SSD and HDD keep copies within their zone. Persistent 2 with Intelligent-Tiering keeps copies across zones.",
										},
									},
								],
								name: {
									ref: "cloudsoup/areas/storage.json#services[id=amazon-fsx].parts.type_groups[id=file-system-types].types[id=amazon-fsx/lustre].name",
									text: "FSx for Lustre",
								},
								type: "amazon-fsx/lustre",
							},
						],
					},
				},
				{
					component: "amazon-s3/object",
					defaultType: null,
					form: "types",
					id: "lambda-compute-primitives",
					items: [
						{
							default: null,
							id: "amazon-s3/event-function-type",
							legacyId: "aws-lambda--event-function-type",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/compute.json#services[id=aws-lambda].statements[id=definition-15].claim",
										text: "An event-driven code handler whose invocations run independently without shared state",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/compute.json#services[id=aws-lambda].statements[id=definition-15].heading",
										text: "Definition",
									},
									id: "definition-15",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/compute.json#services[id=aws-lambda].statements[id=definition-15].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/lambda/latest/dg/welcome.html#welcome",
										id: "quote-2",
										ref: "cloudsoup/areas/compute.json#services[id=aws-lambda].quotes[id=quote-2].text",
										text: "Lambda Event Functions – Run code in response to events or API calls without managing servers.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/lambda/latest/dg/welcome.html#welcome",
											id: "quote-2",
											ref: "cloudsoup/areas/compute.json#services[id=aws-lambda].quotes[id=quote-2].text",
											text: "Lambda Event Functions – Run code in response to events or API calls without managing servers.",
										},
										{
											href: "https://docs.aws.amazon.com/lambda/latest/dg/welcome.html#welcome",
											id: "quote-44",
											ref: "cloudsoup/areas/compute.json#services[id=aws-lambda].quotes[id=quote-44].text",
											text: "Each invocation runs independently with no shared state",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/compute.json#services[id=aws-lambda].parts.type_groups[id=lambda-compute-primitives].types[id=aws-lambda/event-function-type].name",
								text: "Lambda Event Functions",
							},
							options: [],
						},
					],
					name: {
						ref: "cloudsoup/areas/compute.json#services[id=aws-lambda].parts.type_groups[id=lambda-compute-primitives].name",
						text: "Compute primitives",
					},
					table: null,
				},
				{
					component: null,
					form: "settings",
					id: "settings",
					items: [
						{
							default: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/block-public-access].default_value",
								text: "On",
							},
							id: "amazon-s3/block-public-access",
							legacyId: "amazon-s3--block-public-access",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-20].claim",
										text: "Overrides policies that grant public access to S3 resources",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-20].heading",
										text: "Definition",
									},
									id: "definition-20",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-20].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
										id: "quote-53",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-53].text",
										text: "By default, Block Public Access settings are turned on at the bucket level.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
											id: "quote-53",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-53].text",
											text: "By default, Block Public Access settings are turned on at the bucket level.",
										},
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html",
											id: "quote-54",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-54].text",
											text: "S3 Block Public Access settings override these policies and permissions so that you can limit public access to these resources.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/block-public-access].name",
								text: "Block Public Access",
							},
							options: [],
						},
						{
							default: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/default-encryption].default_value",
								text: "SSE-S3",
							},
							id: "amazon-s3/default-encryption",
							legacyId: "amazon-s3--default-encryption",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-22].claim",
										text: "By default, S3 protects new objects with keys it manages.",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-22].heading",
										text: "Definition",
									},
									id: "definition-22",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-22].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html",
										id: "quote-57",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-57].text",
										text: "new objects are automatically encrypted by using server-side encryption with Amazon S3 managed keys (SSE-S3)",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html",
											id: "quote-57",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-57].text",
											text: "new objects are automatically encrypted by using server-side encryption with Amazon S3 managed keys (SSE-S3)",
										},
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html",
											id: "quote-encryption-default",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-encryption-default].text",
											text: "Buckets and new objects are encrypted by default with SSE-S3, unless you specify another type of default encryption for your buckets.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/default-encryption].name",
								text: "Default encryption",
							},
							options: [
								{
									default: null,
									id: "amazon-s3/sse-s3",
									legacyId: "amazon-s3--sse-s3",
									lines: [
										{
											claim: {
												ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-29].claim",
												text: "Keys managed by S3 itself; the default, at no cost",
											},
											folded: true,
											heading: {
												ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-29].heading",
												text: "Definition",
											},
											id: "definition-29",
											kind: "definition",
											label: {
												ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-29].heading",
												text: "Definition",
											},
											level: 3,
											quote: {
												href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html",
												id: "quote-57",
												ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-57].text",
												text: "new objects are automatically encrypted by using server-side encryption with Amazon S3 managed keys (SSE-S3)",
											},
											quotes: [
												{
													href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html",
													id: "quote-57",
													ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-57].text",
													text: "new objects are automatically encrypted by using server-side encryption with Amazon S3 managed keys (SSE-S3)",
												},
												{
													href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html#default-bucket-encryption",
													id: "quote-142",
													ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-142].text",
													text: "This encryption applies to all new objects in your Amazon S3 buckets, and comes at no cost to you.",
												},
											],
											reason: null,
											situation: null,
											target: null,
										},
									],
									name: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/default-encryption].options[id=amazon-s3/sse-s3].name",
										text: "SSE-S3",
									},
									options: [],
								},
							],
						},
					],
					name: {
						word: "panel.settings",
					},
				},
				{
					component: "amazon-s3/object",
					form: "settings",
					id: "other-settings",
					items: [
						{
							default: null,
							id: "amazon-s3/object-lock",
							legacyId: "amazon-s3--object-lock",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-23].claim",
										text: "With Versioning on, protection from deletion or overwrite applies to the locked version.",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-23].heading",
										text: "Definition",
									},
									id: "definition-23",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-23].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html",
										id: "quote-58",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-58].text",
										text: "S3 Object Lock can help prevent Amazon S3 objects from being deleted or overwritten for a fixed or variable amount of time, or indefinitely.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html",
											id: "quote-58",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-58].text",
											text: "S3 Object Lock can help prevent Amazon S3 objects from being deleted or overwritten for a fixed or variable amount of time, or indefinitely.",
										},
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html",
											id: "quote-71",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-71].text",
											text: "Object Lock works only in buckets that have S3 Versioning enabled.",
										},
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html#object-lock",
											id: "quote-object-lock-version",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-object-lock-version].text",
											text: "Placing a retention period or a legal hold on an object protects only the version that's specified in the request.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=requires-1].claim",
										text: "Object Lock needs S3 Versioning enabled on its bucket",
									},
									folded: true,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=requires-1].heading",
										text: "Requirements",
									},
									id: "requires-1",
									kind: "requires",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=requires-1].heading",
										text: "Requirements",
									},
									level: 3,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html",
										id: "quote-71",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-71].text",
										text: "Object Lock works only in buckets that have S3 Versioning enabled.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html",
											id: "quote-71",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-71].text",
											text: "Object Lock works only in buckets that have S3 Versioning enabled.",
										},
									],
									reason: null,
									situation: null,
									target: {
										name: {
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/versioning].name",
											text: "Versioning",
										},
										part: "amazon-s3/versioning",
									},
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/object-lock].name",
								text: "Object Lock",
							},
							options: [],
						},
						{
							default: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/versioning].default_value",
								text: "Disabled",
							},
							id: "amazon-s3/versioning",
							legacyId: "amazon-s3--versioning",
							lines: [
								{
									claim: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-19].claim",
										text: "Keeps old copies for recovery; enabled once, it can be suspended but not disabled",
									},
									folded: false,
									heading: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-19].heading",
										text: "Definition",
									},
									id: "definition-19",
									kind: "definition",
									label: {
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=definition-19].heading",
										text: "Definition",
									},
									level: 2,
									quote: {
										href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html",
										id: "quote-51",
										ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-51].text",
										text: "By default, S3 Versioning is disabled on buckets, and you must explicitly enable it.",
									},
									quotes: [
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html",
											id: "quote-51",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-51].text",
											text: "By default, S3 Versioning is disabled on buckets, and you must explicitly enable it.",
										},
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html",
											id: "quote-52",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-52].text",
											text: "With versioning you can recover more easily from both unintended user actions and application failures.",
										},
										{
											href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html",
											id: "quote-70",
											ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-70].text",
											text: "After you version-enable a bucket, it can never return to an unversioned state. But you can suspend versioning on that bucket.",
										},
									],
									reason: null,
									situation: null,
									target: null,
								},
							],
							name: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].parts.capabilities[id=amazon-s3/versioning].name",
								text: "Versioning",
							},
							options: [],
						},
					],
					name: {
						word: "panel.otherSettings",
					},
				},
			],
			rules: [
				{
					form: "rules",
					id: "limits",
					lines: [
						{
							claim: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=limit-1].claim",
								text: "Bucket names and Regions cannot be changed after creation",
							},
							folded: false,
							heading: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=limit-1].heading",
								text: "Limits",
							},
							id: "limit-1",
							kind: "limit",
							label: {
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=limit-1].heading",
								text: "Limits",
							},
							level: 1,
							quote: {
								href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
								id: "quote-15",
								ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-15].text",
								text: "After you create a bucket, you cannot change the name of the bucket or its Region.",
							},
							quotes: [
								{
									href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
									id: "quote-15",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-15].text",
									text: "After you create a bucket, you cannot change the name of the bucket or its Region.",
								},
							],
							reason: null,
							situation: null,
							target: null,
						},
					],
					name: {
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=limit-1].heading",
						text: "Limits",
					},
				},
			],
		},
		partNotes: [
			{
				announced: {
					day: "2025-11-07",
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].retirements[id=s3-object-lambda].announced",
				},
				closedToNew: {
					day: "2025-11-07",
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].retirements[id=s3-object-lambda].closed_to_new",
				},
				ends: null,
				entry: "../../../cloudsunset/index.html#s3-object-lambda",
				id: "s3-object-lambda",
				name: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].retirements[id=s3-object-lambda].name",
					text: "Amazon S3 Object Lambda",
				},
				page: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/amazons3-ol-change.html",
				replacement: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].retirements[id=s3-object-lambda].replacement",
					text: "AWS Lambda behind Amazon CloudFront, Amazon API Gateway or a Lambda function URL",
				},
				status: {
					set: "cloudsoup/areas#services[].retirements[].status",
					value: "closed-to-new",
					word: "status.noNewCustomers",
				},
				summary: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].retirements[id=s3-object-lambda].summary",
					text: "Lambda functions that transform S3 objects as they are read",
				},
			},
		],
		pictures: [
			{
				claim: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=picture-1].claim",
					text: "S3 holds objects in buckets and an API retrieves them by key. Standard-IA and One Zone-IA charge for reads and have a minimum storage duration. EBS gives EC2 a disk, while EFS gives several instances a shared folder.",
				},
				folded: false,
				heading: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=picture-1].heading",
					text: "Picture",
				},
				id: "picture-1",
				kind: "picture",
				label: {
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].statements[id=picture-1].heading",
					text: "Picture",
				},
				level: 1,
				quote: {
					href: "https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-storage-service.html",
					id: "quote-3",
					ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-3].text",
					text: "Object storage provides easy access to data through an application programming interface (API) over the internet",
				},
				quotes: [
					{
						href: "https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-storage-service.html",
						id: "quote-3",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-3].text",
						text: "Object storage provides easy access to data through an application programming interface (API) over the internet",
					},
					{
						href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
						id: "quote-4",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-4].text",
						text: "Every object in Amazon S3 can be uniquely addressed through the combination of the web service endpoint, bucket name, key",
					},
					{
						href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
						id: "quote-10",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-10].text",
						text: "These storage classes require minimum storage durations and retrieval fees making them most effective for rarely accessed data.",
					},
					{
						href: "https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-storage-service.html",
						id: "quote-6",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-6].text",
						text: "Block storage offers high-performance storage that is direct-attached to a compute instance with low-latency access",
					},
					{
						href: "https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-storage-service.html",
						id: "quote-7",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-7].text",
						text: "File-based storage is natively mountable from virtually any operating system using industry-standard protocols like NFS and SMB.",
					},
					{
						href: "https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-storage-service.html",
						id: "quote-60",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-60].text",
						text: "file access to your Amazon S3 data (S3 Files)",
					},
					{
						href: "https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html#what-is-ebs",
						id: "quote-9005",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-9005].text",
						text: "high-performance block storage resources that can be used with Amazon Elastic Compute Cloud (Amazon EC2) instances",
					},
					{
						href: "https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html#whatisefs",
						id: "quote-9006",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-9006].text",
						text: "Amazon EFS provides serverless, fully elastic file storage so that you can share file data without provisioning or managing storage capacity and performance.",
					},
					{
						href: "https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html#whatisefs",
						id: "quote-9011",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-9011].text",
						text: "allow massively parallel access from compute instances to your data",
					},
					{
						href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
						id: "quote-74",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-74].text",
						text: "99.9% >= 3 30 days 128 KB Per-GB retrieval fees apply.",
					},
					{
						href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
						id: "quote-75",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-75].text",
						text: "99.5% 1 30 days 128 KB Per-GB retrieval fees apply. Not resilient to the loss of the Availability Zone.",
					},
					{
						href: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
						id: "quote-37",
						ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quotes[id=quote-37].text",
						text: "The combination of a bucket, object key, and optionally, version ID (if S3 Versioning is enabled for the bucket) uniquely identify each object.",
					},
				],
				reason: null,
				situation: null,
				target: null,
			},
		],
		pricingPage: {
			ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].pricing_page",
			text: "https://aws.amazon.com/s3/pricing/",
		},
		quoteCount: {
			count: 208,
			ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].quote_count",
		},
		shortName: {
			ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].short_name",
			text: "Amazon S3",
		},
		unfold: {
			lead: "Amazon ",
			tail: "",
			words: [
				{
					letter: "S",
					word: "Simple",
				},
				{
					letter: "S",
					word: "Storage",
				},
				{
					letter: "S",
					word: "Service",
				},
			],
		},
	},
	{
		checkedOn: {
			day: "2026-11-26",
			ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].checked_on",
		},
		definitions: [
			{
				claim: {
					ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].statements[id=definition-1].claim",
					text: "Replicates server data to a staging subnet; when needed, you can launch instances from current or previous state",
				},
				folded: false,
				heading: {
					ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].statements[id=definition-1].heading",
					text: "Definition",
				},
				id: "definition-1",
				kind: "definition",
				label: {
					ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].statements[id=definition-1].heading",
					text: "Definition",
				},
				level: 1,
				quote: {
					href: "https://docs.aws.amazon.com/drs/latest/userguide/what-is-drs.html",
					id: "quote-1",
					ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].quotes[id=quote-1].text",
					text: "Your data is replicated to a staging area subnet in your AWS account, in the AWS Region you select.",
				},
				quotes: [
					{
						href: "https://docs.aws.amazon.com/drs/latest/userguide/what-is-drs.html",
						id: "quote-1",
						ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].quotes[id=quote-1].text",
						text: "Your data is replicated to a staging area subnet in your AWS account, in the AWS Region you select.",
					},
					{
						href: "https://docs.aws.amazon.com/drs/latest/userguide/what-is-drs.html",
						id: "quote-2",
						ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].quotes[id=quote-2].text",
						text: "you can launch recovery instances on AWS within minutes, using the most up-to-date server state or a previous point in time",
					},
					{
						href: "https://docs.aws.amazon.com/decision-guides/latest/decision-guides/choosing-aws-storage-service.html",
						id: "quote-3",
						ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].quotes[id=quote-3].text",
						text: "You can also use AWS Elastic Disaster Recovery (AWS DRS) to recover applications by replicating them to AWS and launching recovery instances when needed.",
					},
				],
				reason: null,
				situation: null,
				target: null,
			},
		],
		formerNames: [],
		group: "data-protection",
		icon: "Arch_AWS-Elastic-Disaster-Recovery_64.svg",
		id: "aws-elastic-disaster-recovery",
		name: {
			ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].name",
			text: "AWS Elastic Disaster Recovery",
		},
		notes: [],
		numbers: [],
		pageCount: {
			count: 2,
			ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].page_count",
		},
		panels: {
			choose: [],
			cost: [],
			parts: [],
			rules: [],
		},
		partNotes: [],
		pictures: [],
		pricingPage: null,
		quoteCount: {
			count: 3,
			ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].quote_count",
		},
		shortName: {
			ref: "cloudsoup/areas/storage.json#services[id=aws-elastic-disaster-recovery].short_name",
			text: "AWS Elastic Disaster Recovery",
		},
		unfold: null,
	},
];
