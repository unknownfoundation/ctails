import {
	journeyCaseNames,
	registerJourneys,
} from "../../shared/support/register-journeys.mjs";
import {
	registerAddressCases,
	registerInterfaceWords,
	registerKeyStates,
} from "../../shared/support/register-pages.mjs";

await registerKeyStates("cloudsoup");
await registerInterfaceWords("cloudsoup");
await registerAddressCases("cloudsoup", journeyCaseNames("cloudsoup"));
await registerJourneys("cloudsoup", "page-facts");
