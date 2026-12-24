// Packed quiz parts carry deferred resources that markup alone cannot show.
import { REPOSITORY_LAYOUT } from "../config/repository-layout.mjs";
import { MAX_PART_BYTES, PART_DELIVERY } from "../config/part-delivery.mjs";

export const PAGE_RESOURCES = Object.freeze({
	partDelivery: PART_DELIVERY,
	landingPage: REPOSITORY_LAYOUT.landingPage,
	maxPartBytes: MAX_PART_BYTES,
	packedQuizProduct: "cloudballoon",
});
