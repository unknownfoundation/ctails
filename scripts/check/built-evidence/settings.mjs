// Built checks recover evidence according to the shape each product produces.
import { AWS_CREDIT_RECORDS } from "../product-records/credit-records.mjs";
import { SOURCE_LINK_EVIDENCE } from "../source-links/source-link-evidence.mjs";
import { PART_DELIVERY } from "../../shared/config/part-delivery.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { RECORD_SCHEMA_SUFFIX } from "../../../src/shared/build/source-files.mjs";
import { PRODUCT_RECORDS } from "../product-records/settings.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";

export const BUILT_EVIDENCE = Object.freeze({
	referenceProduct: PRODUCT_RECORDS.roles.reference,
	recordKinds: PRODUCT_RECORDS.products,
	layout: REPOSITORY_LAYOUT,
	creditRecords: AWS_CREDIT_RECORDS,
	partDelivery: PART_DELIVERY,
	laws: Object.freeze({
		deferredScriptConsumers: Object.freeze({
			cloudsoup: Object.freeze({ markerId: "drop" }),
			cloudballoon: Object.freeze({ onDocument: true }),
			cloudforest: Object.freeze({
				markerId: "table",
				onDocument: true,
				boardViews: true,
			}),
		}),
		targets: Object.freeze({
			minimumPixels: 44,
			rootFontPixels: 16,
		}),
	}),
	sourceLinks: SOURCE_LINK_EVIDENCE,
	forestRules: Object.freeze({
		rulesFolder: "src/cloudforest/config/rules",
		siteConfig: "src/cloudforest/config/site.mjs",
	}),
	schemaFolder: "schemas",
	schemaSuffix: RECORD_SCHEMA_SUFFIX,
	products: Object.freeze({
		cloudsoup: Object.freeze({
			searchPart: "search-index",
		}),
		cloudballoon: Object.freeze({ encodedQuestions: true }),
		cloudforest: Object.freeze({
			scopedSchema: true,
			answerIndex: "answer-index",
			reviewPrefix: "review-",
		}),
		cloudsunset: Object.freeze({ registerInitial: true }),
	}),
});

export const BUILT_CHECK_CONTEXT = Object.freeze({
	...CHECK_CONTEXT,
	evidence: BUILT_EVIDENCE,
});
