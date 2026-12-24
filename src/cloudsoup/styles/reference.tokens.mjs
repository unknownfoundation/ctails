export default {
	$description: "Reference card, cycle and panel token roles.",
	items: [
		{
			selector: ".soup-svc",
			tokens: [
				{ name: "--item-row-gap", $value: "var(--gap-item-item)" },
				{ name: "--item-column-gap", $value: "var(--s-6)" },
				{ name: "--card-heading-gap", $value: "var(--gap-line-line)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="1"]',
			tokens: [
				{ name: "--cyc", $value: "var(--yellow)" },
				{ name: "--cycle-light", $value: "var(--yellow-screen)" },
				{ name: "--cycle-text", $value: "var(--ink)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="2"]',
			tokens: [
				{ name: "--cyc", $value: "var(--green)" },
				{ name: "--cycle-light", $value: "var(--green-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="3"]',
			tokens: [
				{ name: "--cyc", $value: "var(--plate-blue)" },
				{ name: "--cycle-light", $value: "var(--blue-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="4"]',
			tokens: [
				{ name: "--cyc", $value: "var(--vermilion)" },
				{ name: "--cycle-light", $value: "var(--vermilion-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="rules"]',
			tokens: [
				{ name: "--sec-plate", $value: "var(--green)" },
				{ name: "--sec-light", $value: "var(--green-screen)" },
				{ name: "--sec-words", $value: "var(--paper)" },
				{ name: "--sec-glyph", $value: "var(--green)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="parts"]',
			tokens: [
				{ name: "--sec-plate", $value: "var(--plate-blue)" },
				{ name: "--sec-light", $value: "var(--blue-screen)" },
				{ name: "--sec-words", $value: "var(--paper)" },
				{ name: "--sec-glyph", $value: "var(--plate-blue)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="choose"]',
			tokens: [
				{ name: "--sec-plate", $value: "var(--vermilion)" },
				{ name: "--sec-light", $value: "var(--vermilion-screen)" },
				{ name: "--sec-words", $value: "var(--paper)" },
				{ name: "--sec-glyph", $value: "var(--vermilion)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="cost"]',
			tokens: [
				{ name: "--sec-plate", $value: "var(--yellow)" },
				{ name: "--sec-light", $value: "var(--yellow-screen)" },
				{ name: "--sec-words", $value: "var(--ink)" },
				{ name: "--sec-glyph", $value: "var(--yellow)" },
			],
		},
	],
};
