import { runButtonRegistry } from "../../browser/shared/look/button-registry.mjs";

if (import.meta.main) {
	try {
		process.exitCode = await runButtonRegistry(process.argv.slice(2));
	} catch (error) {
		console.error("button-registry: " + error.message);
		process.exitCode = 2;
	}
}
