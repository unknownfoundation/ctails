// The checked build's private inventory is for local tooling, not the published site.
import { unlinkSync } from "node:fs";
import { join } from "node:path";
import { BUILD_INVENTORY_FILE } from "./build-inventory.mjs";

unlinkSync(join("dist", BUILD_INVENTORY_FILE));
