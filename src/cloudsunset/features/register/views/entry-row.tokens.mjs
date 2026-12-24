export default {
	items: [
		{
			selector: ":root",
			tokens: [
				{
					$comment:
						"Desktop rows reserve space for the longest date and countdown.",
				},
				{
					name: "--when-width",
					$value: "calc(var(--space-8) * 3.5)",
				},
				{
					name: "--row-line-height",
					$value: "calc(var(--line-height-wrap) * 2em + var(--space-3) * 2)",
					$description: "every row two lines tall, so the list reads even",
				},
				{
					name: "--out-mark",
					$value: "var(--space-4)",
				},
				{
					name: "--out-drop",
					$value: "-0.125em",
					$description:
						"the leaving mark on the text's baseline, as the system's",
				},
				{
					name: "--date-width",
					$value: "10.5ch",
					$description:
						"The column fits the longest short-month date without shifting its neighbours.",
				},
			],
		},
	],
};
