// Usage: [<product|all>] [--port=9730] [--root=<folder>] [--shard=i/n] [--list-all|--plan]
import { runAddressCases } from "../../browser/shared/addresses/run.mjs";

process.exitCode = await runAddressCases(process.argv.slice(2));
