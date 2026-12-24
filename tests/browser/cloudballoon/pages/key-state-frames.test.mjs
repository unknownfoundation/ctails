import {
	journeyCaseNames,
	registerJourneys,
} from "../../shared/support/register-journeys.mjs";
import {
	registerAddressCases,
	registerInterfaceWords,
	registerKeyStates,
} from "../../shared/support/register-pages.mjs";

await registerKeyStates("cloudballoon");
await registerInterfaceWords("cloudballoon");
await registerAddressCases("cloudballoon", journeyCaseNames("cloudballoon"));
await registerJourneys("cloudballoon", "page-facts");
