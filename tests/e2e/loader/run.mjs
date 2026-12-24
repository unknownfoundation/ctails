import { runLoader } from "../../browser/shared/loader/run.mjs";

export { tamperedPart } from "../../browser/shared/loader/run.mjs";

if (import.meta.main) {
	process.exitCode = await runLoader(process.argv.slice(2));
}
