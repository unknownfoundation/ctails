// Each permitted source JSON path names its outside reader.
export const SOURCE_JSON_READERS = Object.freeze({
	"src/cloudforest/config/rules/collect.schema.json":
		"src/cloudforest/build/content/rules.mjs reads the collocated JSON Schema for the rule",
	"src/cloudforest/config/rules/flash.schema.json":
		"src/cloudforest/build/content/rules.mjs reads the collocated JSON Schema for the rule",
	"src/cloudforest/config/rules/ladder.schema.json":
		"src/cloudforest/build/content/rules.mjs reads the collocated JSON Schema for the rule",
	"src/cloudforest/config/rules/last-card.schema.json":
		"src/cloudforest/build/content/rules.mjs reads the collocated JSON Schema for the rule",
	"src/cloudforest/config/screen-classes.schema.json":
		"src/cloudforest/build/content/page-settings.mjs reads the JSON Schema for the settings",
	"src/cloudforest/config/table-layout/table.schema.json":
		"src/cloudforest/build/content/read-table-layout-settings.mjs reads the JSON Schema for the table",
	"src/cloudforest/config/table-layout/game.schema.json":
		"src/cloudforest/build/content/read-table-layout-settings.mjs reads the JSON Schema for each game",
});
