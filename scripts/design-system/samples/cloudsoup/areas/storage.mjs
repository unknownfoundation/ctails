export default {
	bowlNames: ["S3"],
	form: "full",
	groups: [
		{
			id: "object",
			name: {
				ref: "cloudsoup/areas/storage.json#groups[id=object].name",
				text: "Object",
			},
			statement: {
				ref: "cloudsoup/areas/storage.json#groups[id=object].statement",
				text: "Objects and archives kept in AWS storage and fetched by identifier.",
			},
			table: {
				columns: [
					{
						attribute: "storage-role",
						heading: {
							ref: "cloudsoup/areas/storage.json#groups[id=file-system].comparison.columns[0].heading",
							text: "Storage role",
						},
						kind: "choice",
						unit: null,
						unitLabel: null,
					},
				],
				rows: [
					{
						cells: [
							{
								flag: null,
								folded: false,
								maximum: null,
								minimum: null,
								quote: {
									additionalQuotes: [],
									columnHeader: null,
									href: "https://docs.aws.amazon.com/efs/latest/ug/how-it-works-implementation.html#how-it-works-implementation",
									id: "quote-storage-role",
									ref: "cloudsoup/areas/storage.json#services[id=amazon-efs].quotes[id=quote-storage-role].text",
									rowHeader: null,
									text: "In Amazon EFS, a file system is the primary resource.",
								},
								text: {
									ref: "cloudsoup/areas/storage.json#groups[id=file-system].comparison.rows[subject=amazon-efs].cells[0].text",
									text: "File system",
								},
							},
						],
						name: {
							ref: "cloudsoup/areas/storage.json#services[id=amazon-s3].name",
							text: "Amazon Simple Storage Service",
						},
						type: "amazon-s3",
					},
				],
			},
		},
		{
			id: "data-protection",
			name: {
				ref: "cloudsoup/areas/storage.json#groups[id=data-protection].name",
				text: "Data protection",
			},
			statement: {
				ref: "cloudsoup/areas/storage.json#groups[id=data-protection].statement",
				text: "Backups and replicas that can bring data or servers back after a loss.",
			},
			table: null,
		},
	],
	id: "storage",
	lead: {
		ref: "cloudsoup/index.json#areas[id=storage].lead",
		text: "Fetch an object by name or attach block storage as a disk. A file system gives servers a shared folder, and Amazon File Cache gives them file access to data stored elsewhere. Hybrid storage links your own site to AWS storage, while data protection keeps backups or copies of servers ready for recovery.",
	},
	name: {
		ref: "cloudsoup/areas/storage.json#name",
		text: "Storage",
	},
	terms: [],
};
