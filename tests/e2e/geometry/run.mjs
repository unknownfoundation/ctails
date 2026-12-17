import { measureGeometry } from "../../browser/shared/geometry/run.mjs";

process.exitCode = await measureGeometry(process.argv.slice(2));
