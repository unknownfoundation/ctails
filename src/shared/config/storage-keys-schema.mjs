// Each versioned storage representation names the export that owns its format.
export default {
	properties: {
		keys: {
			items: {
				properties: {
					key: { pattern: "^(?!.*\\.v[0-9]+(?:\\.|$)).+$" },
					format: {
						type: ["object", "null"],
						properties: {
							file: { type: "string" },
							export: { type: "string" },
						},
						required: ["file", "export"],
						additionalProperties: false,
					},
				},
			},
		},
	},
};
