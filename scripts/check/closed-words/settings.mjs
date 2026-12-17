// This policy is supplied at the command boundary.
import { CATEGORY_WORDS } from "../../../src/cloudsunset/consts/register-vocabulary.mjs";

const RETIREMENT_STATUS_WORDS = Object.freeze({
	announced: "status.announced",
	"closed-to-new": "status.noNewCustomers",
	ended: "status.ended",
	ending: "status.retiring",
});

export default Object.freeze({
	"cloudsoup/areas#services[].retirements[].status": RETIREMENT_STATUS_WORDS,
	"cloudsoup/index#bundled_assets[].licence": {
		"aws-icon-terms": "credits.architectureIcons",
		"cc-by-4.0": "credits.attributionLicence",
		"cc-by-sa-4.0": "credits.ownLicence",
		mit: "credits.mitLicence",
		"ofl-1.1": "credits.facesLicence",
	},
	"cloudforest/rules#games[].game": {
		"last-card": "game.last-card",
		ladder: "game.ladder",
		collect: "game.collect",
		"flash-cards": "game.flash",
	},
	"cloudsunset/register#renames[].category": CATEGORY_WORDS,
	"cloudsunset/register#retirements[].category": CATEGORY_WORDS,
	"cloudsunset/register#retirements[].status": RETIREMENT_STATUS_WORDS,
	"cloudsunset/register#retirements[].scope": {
		feature: "scope.feature",
		region: "scope.region",
		service: "scope.service",
		version: "scope.version",
	},
});
