import { measureButtonPaddingAndDeal } from "../../browser/shared/look/button-padding-and-forest.mjs";

if (import.meta.main) {
	await measureButtonPaddingAndDeal(process.argv.slice(2)).catch((error) => {
		console.error(error.message);
		process.exitCode = 2;
	});
}
