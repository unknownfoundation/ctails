export const row = {
	name: "Button",
	group: "Buttons and questions",
	files: ["controls/button.css"],
	states: [
		{
			name: "Focus",
			markup: '<button class="action-button specimen-focus">Example</button>',
		},
	],
};

export const styles = {
	"controls/button.css": ".action-button { min-block-size: var(--target); }",
};

export const buildProduct = (product, target, missing = []) => ({
	product,
	css: styles["controls/button.css"],
	tokens: new Map([["--target", target]]),
	missing,
	siteStyles: [],
	rows: [row],
});

export const products = [
	buildProduct("cloudsoup", "44px"),
	buildProduct("cloudballoon", "48px"),
	buildProduct("cloudforest", "44px", ["controls/button.css"]),
];
