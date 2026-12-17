import { comparePresses } from "../../browser/shared/presses/run.mjs";

process.exitCode = await comparePresses(process.argv.slice(2));
