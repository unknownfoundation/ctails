// The format number identifies a published storage representation.
export default {
	properties: {
		keys: {
			items: {
				properties: {
					format: { enum: [1, 7, 18] },
				},
			},
		},
	},
};
