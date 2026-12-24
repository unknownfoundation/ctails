// Builds one product through pages, styles, browser scripts and delivery, stopping at the first failed stage.
// Usage: <site>
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { formatLeftOutBlock } from "../../../src/shared/build/select-held-records.mjs";
import "../../shared/node/require-node-version.mjs";
import { DELIVERY } from "../site/settings.mjs";
import { BUILD_STAGES } from "../site/list-build-stages.mjs";
import { listProductsByName } from "../../../src/shared/build/places.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { buildProductWithOwnership } from "../site/build-assembled-site.mjs";

export const runProductCommand = (
	[product, ...extra],
	{ products, publish },
) => {
	if (!products.includes(product) || extra.length)
		return {
			code: 2,
			problem:
				"usage: node scripts/build/product/product.mjs <" +
				products.join("|") +
				">",
		};
	try {
		publish(product);
		return { code: 0 };
	} catch (error) {
		return { code: 1, problem: error.message };
	}
};

if (import.meta.main) {
	const { code, problem } = runProductCommand(process.argv.slice(2), {
		products: listProductsByName(),
		publish: (product) => {
			buildProductWithOwnership(ROOT, product, {
				stages: BUILD_STAGES,
				delivery: DELIVERY,
			});
			for (const line of formatLeftOutBlock([product])) writeOutputLine(line);
		},
	});
	if (code !== 0) writeProblemLine(problem);
	process.exitCode = code;
}
