// Outputs and resource settings for the site build.
export const PAGE_CONFIG = Object.freeze({
	styles: Object.freeze({
		out: "cloudforest/cloudforest.css",
		layer: "cloud",
	}),
	parts: Object.freeze({
		out: "cloudforest/parts",
		areaRecords: Object.freeze({
			file: "cloudforest/deck/areas.json",
			populated: "cards",
			prefix: "deck-",
		}),
		files: Object.freeze([
			Object.freeze({
				name: "table",
			}),
			Object.freeze({
				name: "review-last-card",
			}),
			Object.freeze({
				name: "review-collect",
			}),
			Object.freeze({
				name: "review-ladder",
			}),
			Object.freeze({
				name: "review-flash",
			}),
			Object.freeze({
				name: "end",
			}),
			Object.freeze({
				name: "answer-index",
			}),
			Object.freeze({
				name: "game-last-card",
			}),
		]),
	}),
	scripts: Object.freeze({
		out: "cloudforest/board.js",
		deferred: Object.freeze({
			out: "cloudforest/board-views.js",
		}),
	}),
	dist: Object.freeze({
		deferredFiles: "deferred-files.json",
		files: Object.freeze([
			"shared/icons/aws/Arch_Amazon-CloudFront_64.svg",
			"shared/icons/aws/Arch_Amazon-Route-53_64.svg",
			"shared/icons/aws/Arch_AWS-Backup_64.svg",
			"shared/icons/aws/Arch_AWS-Interconnect_64.svg",
			"shared/icons/aws/Arch_AWS-Storage-Gateway_64.svg",
			"shared/icons/aws/Arch_AWS-Transit-Gateway_64.svg",
			"shared/animals/owl.svg",
			"shared/animals/fox.svg",
			"shared/animals/hedgehog.svg",
			"shared/animals/bear.svg",
			"shared/animals/raccoon.svg",
			"shared/animals/hare.svg",
			"shared/animals/frog.svg",
			"shared/animals/snail.svg",
			"shared/animals/badger.svg",
			"shared/animals/heron.svg",
		]),
	}),
});
