// Open the cloudforest home and record its axe findings.
import { test } from "@playwright/test";
import { checkHome } from "../shared/smoke/home.mjs";

test("cloudforest home opens and can be scanned with axe", ({
	page,
}, testInfo) => checkHome("cloudforest", page, testInfo));
