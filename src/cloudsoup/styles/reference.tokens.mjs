export default {
	$description: "Reference card, cycle and panel token roles.",
	items: [
		{
			selector: ".soup-service",
			tokens: [
				{ name: "--item-row-gap", $value: "var(--gap-item-item)" },
				{ name: "--item-column-gap", $value: "var(--space-6)" },
				{ name: "--card-heading-gap", $value: "var(--gap-line-line)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="1"]',
			tokens: [
				{ name: "--cycle", $value: "var(--yellow)" },
				{ name: "--cycle-light", $value: "var(--yellow-screen)" },
				{ name: "--cycle-text", $value: "var(--ink)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="2"]',
			tokens: [
				{ name: "--cycle", $value: "var(--green)" },
				{ name: "--cycle-light", $value: "var(--green-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="3"]',
			tokens: [
				{ name: "--cycle", $value: "var(--plate-blue)" },
				{ name: "--cycle-light", $value: "var(--blue-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: '[data-product="cloudsoup"] [data-cycle="4"]',
			tokens: [
				{ name: "--cycle", $value: "var(--vermilion)" },
				{ name: "--cycle-light", $value: "var(--vermilion-screen)" },
				{ name: "--cycle-text", $value: "var(--paper)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="rules"]',
			tokens: [
				{ name: "--section-plate", $value: "var(--green)" },
				{ name: "--section-light", $value: "var(--green-screen)" },
				{ name: "--section-words", $value: "var(--paper)" },
				{ name: "--section-glyph", $value: "var(--green)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="parts"]',
			tokens: [
				{ name: "--section-plate", $value: "var(--plate-blue)" },
				{ name: "--section-light", $value: "var(--blue-screen)" },
				{ name: "--section-words", $value: "var(--paper)" },
				{ name: "--section-glyph", $value: "var(--plate-blue)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="choose"]',
			tokens: [
				{ name: "--section-plate", $value: "var(--vermilion)" },
				{ name: "--section-light", $value: "var(--vermilion-screen)" },
				{ name: "--section-words", $value: "var(--paper)" },
				{ name: "--section-glyph", $value: "var(--vermilion)" },
			],
		},
		{
			selector: ':is(.panel, .marks a)[data-kind="cost"]',
			tokens: [
				{ name: "--section-plate", $value: "var(--yellow)" },
				{ name: "--section-light", $value: "var(--yellow-screen)" },
				{ name: "--section-words", $value: "var(--ink)" },
				{ name: "--section-glyph", $value: "var(--yellow)" },
			],
		},
	],
};
