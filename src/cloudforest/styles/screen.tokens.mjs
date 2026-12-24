export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$conditions: "src/shared/tokens/conditions.tokens.mjs",
					$group: "preference",
				},
				{ $conditions: "src/cloudforest/config/conditions.mjs" },
			],
		},
	],
};
