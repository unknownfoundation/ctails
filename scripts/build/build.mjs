// Builds one site whole: its pages (src/<site>/build.mjs), its one stylesheet (css.mjs), its one script (js.mjs), then
// every file its pages load into its dist/ (dist.mjs). Stops at the first step that fails.
//
//   node scripts/build/build.mjs <site>
import "./node-version.mjs";
import { ALL_PRODUCTS, ROOT } from "./places.mjs";
import { rebuildProduct } from "./site.mjs";

const [site, ...extra] = process.argv.slice(2);
if (!ALL_PRODUCTS.includes(site) || extra.length) {
	console.error(
		"usage: node scripts/build/build.mjs <" + ALL_PRODUCTS.join("|") + ">",
	);
	process.exit(2);
}
try {
	rebuildProduct(ROOT, site);
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
