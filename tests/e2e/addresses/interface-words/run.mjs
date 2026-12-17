import { runInterfaceWordCommand } from "../../../browser/shared/addresses/interface-words/run.mjs";

if (import.meta.main) {
	process.exitCode = await runInterfaceWordCommand(process.argv.slice(2));
}
