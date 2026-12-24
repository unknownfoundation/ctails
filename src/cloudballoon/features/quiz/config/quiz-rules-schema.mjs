// Quiz rule keys appear in the page's rules record.
export default {
	properties: {
		length: { unit: "Count" },
		climb: { unit: "Count" },
		time: { unit: "Seconds" },
		signals: {
			prefixItems: [
				{
					properties: { at: { unit: "Seconds" }, figure: { unit: "Seconds" } },
				},
				{
					properties: { at: { unit: "Seconds" }, figure: { unit: "Seconds" } },
				},
				{
					properties: { at: { unit: "Seconds" }, figure: { unit: "Minutes" } },
				},
			],
		},
	},
};
