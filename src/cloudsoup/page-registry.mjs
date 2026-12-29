export default {
	parameterRegistry: "parameters.mjs",
	areaRegistries: [
		"build/registries/compute-registry.mjs",
		"build/registries/containers-registry.mjs",
		"build/registries/storage-registry.mjs",
		"build/registries/databases-registry.mjs",
		"build/registries/networking-registry.mjs",
		"build/registries/identity-registry.mjs",
		"build/registries/security-registry.mjs",
		"build/registries/analytics-registry.mjs",
		"build/registries/application-integration-registry.mjs",
		"build/registries/machine-learning-registry.mjs",
		"build/registries/generative-ai-registry.mjs",
		"build/registries/developer-tools-registry.mjs",
		"build/registries/management-registry.mjs",
		"build/registries/migration-registry.mjs",
		"build/registries/cost-registry.mjs",
		"build/registries/business-applications-registry.mjs",
	],
	pages: {
		"cloudsoup/index.html": {
			name: "The site's address",
			is: "The overview of the area config/site.mjs names, the same overview as that area's own page, built at the site's address.",
			hash: "a group of the overview (ov-<group>)",
		},
	},
	states: [
		{
			page: "cloudsoup/storage/amazon-s3/index.html",
			state: "#amazon-s3--choosing",
			shows: "Choosing with the S3 type comparisons",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "#ov-file-system",
			shows: "The File system tile on the Storage overview",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "#ov-block",
			shows: "The Block tile on the Storage overview",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "?dialog=areas",
			group: "main-page",
			choice: "areas-menu",
			device: "mobile",
			shows: "The areas cover the overview on a phone. Storage is selected.",
		},
		{
			page: "cloudsoup/storage/amazon-efs/index.html",
			state: "#amazon-efs--file-system-comparison",
			shows:
				"The File system comparison in Choosing with plain-text row descriptions and values",
		},
		{
			page: "cloudsoup/index.html",
			state: "",
			shows:
				"the overview of Storage at the site's address, its masthead large",
			design: "cloudsoup/storage/index.html",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "#ov-object",
			shows: "The Object group on the Storage overview",
		},
	],
	animations: [
		{
			page: "cloudsoup/storage/index.html",
			state: "",
			group: "main-page",
			choice: "page-opens",
			plays:
				"The blue and yellow plates line up with the masthead and area tiles.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "",
			group: "main-page",
			choice: "logo-pressed",
			press: ".masthead-large .masthead-logo",
			plays: "Service initials rise out of the bowl and sink back in.",
		},
		{
			page: "cloudsoup/storage/amazon-s3/index.html",
			state: "",
			group: "cards",
			choice: "card-opens",
			plays: "The bowl’s colours line up as the service name appears.",
		},
		{
			page: "cloudsoup/storage/index.html",
			state: "#ov-object",
			group: "main-page",
			choice: "group-in-view",
			plays:
				"The Object tile lifts and settles when its group is already in view.",
		},
	],
};
