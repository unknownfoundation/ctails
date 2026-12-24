import { buildSync } from "esbuild";
import { fileURLToPath } from "node:url";

export const openSourceModulePage = async ({
	page,
	source,
	markup,
	script,
}) => {
	const origin = "https://browser-fixture.invalid";
	await page.route(`${origin}/binding.mjs`, (route) =>
		route.fulfill({
			contentType: "text/javascript",
			body: buildSync({
				entryPoints: [fileURLToPath(source)],
				bundle: true,
				format: "esm",
				write: false,
			}).outputFiles[0].text,
		}),
	);
	await page.route(`${origin}/`, (route) =>
		route.fulfill({
			contentType: "text/html",
			body: `<!doctype html><meta charset="utf-8"><title>Binding fixture</title>${markup}<script type="module">${script}</script>`,
		}),
	);
	await page.goto(`${origin}/`);
};
