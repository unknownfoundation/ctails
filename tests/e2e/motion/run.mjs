import { compareMotion } from "../../browser/shared/motion/run.mjs";

process.exitCode = await compareMotion(process.argv.slice(2));
