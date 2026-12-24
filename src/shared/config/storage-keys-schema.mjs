// The format number identifies a published storage representation.
export default {
	properties: {
		keys: {
			items: {
				properties: {
					key: { pattern: "^(?!.*\\.v[0-9]+(?:\\.|$)).+$" },
					format: { enum: [1, 7, 18] },
				},
			},
		},
	},
};
