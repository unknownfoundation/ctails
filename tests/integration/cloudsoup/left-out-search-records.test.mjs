// Uncovered search entries preserve the parts the export supplies.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PART_DELIVERY } from "../../../scripts/shared/config/part-delivery.mjs";
import { readPart } from "../../../scripts/shared/delivery/write-parts.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";
import {
	buildLeftOutReceipt,
	editDataRecord,
} from "../../support/shared/build-left-out-receipt.mjs";
import { copyIsolatedSiteInputs } from "../../support/shared/isolated-site-build.mjs";

for (const fault of [
	{
		title: "a lawful null page role",
		name: "amazon chime",
		change: (entry) => {
			entry.page_role = null;
		},
		reportFile: null,
		error: null,
		omitted: null,
		kept: "AWS page",
	},
	{
		title: "an unknown page role",
		name: "amazon chime",
		change: (entry) => {
			entry.page_role = "future-role";
		},
		reportFile: "search/uncovered.json.page_role",
		error: "Unknown page role future-role",
		omitted: '[data-label="source.awsPage"]',
		kept: "Cloud Sunset",
	},
	{
		title: "an unknown retirement status",
		name: "amazon chime",
		change: (entry) => {
			entry.status = "future-status";
		},
		reportFile: "search/uncovered.json.status",
		error: "Unknown retirement status future-status",
		omitted: ".status-mark",
		kept: "AWS page",
	},
	{
		title: "an unknown replacement status",
		name: "amazon chime",
		change: (entry) => {
			entry.replacement_status = "future-replacement";
		},
		reportFile: "search/uncovered.json.replacement_status",
		error: "Unknown replacement status future-replacement",
		omitted: ".replacement",
		kept: "AWS page",
	},
	{
		title: "a named replacement without a destination",
		name: "amazon chime",
		change: (entry) => {
			entry.replacement_status = "named";
			entry.replacement = null;
		},
		reportFile: "search/uncovered.json.replacement",
		error: "Missing named replacement",
		omitted: ".replacement",
		kept: "AWS page",
	},
	{
		title: "a named replacement with a blank destination",
		name: "amazon chime",
		change: (entry) => {
			entry.replacement_status = "named";
			entry.replacement = "";
		},
		reportFile: "search/uncovered.json.replacement",
		error: "Missing named replacement",
		omitted: ".replacement",
		kept: "AWS page",
	},
	{
		title: "a none-named replacement with a destination",
		name: "amazon chime",
		change: (entry) => {
			entry.replacement_status = "none-named";
			entry.replacement = "Next service";
		},
		reportFile: "search/uncovered.json.replacement",
		error: "Unexpected replacement destination",
		omitted: ".replacement",
		kept: "AWS page",
	},
	{
		title: "a blank source name",
		change: (entry) => {
			entry.name = "";
		},
		reportFile: "search/uncovered.json.name",
		error: "Empty entry name; uncovered search entry left out",
		name: null,
	},
]) {
	test(
		fault.name === null
			? "leaves out an uncovered search entry with a blank name"
			: `keeps an uncovered search entry with ${fault.title}`,
		(context) => {
			const scratch = buildTestScratch("soup-uncovered-part-");
			context.after(() => rmSync(scratch, { recursive: true, force: true }));
			copyIsolatedSiteInputs(scratch, "cloudsoup");
			editDataRecord({
				scratch,
				product: "cloudsoup",
				name: "search/uncovered.json",
				edit: (entries) => {
					fault.change(entries.find(({ id }) => id === "amazon-chime"));
				},
			});
			const { files } = buildLeftOutReceipt(scratch, "cloudsoup");
			const folder = join(scratch, "dist/cloudsoup/parts");
			const names = readdirSync(folder).filter((name) =>
				name.startsWith("search-index."),
			);
			assert.equal(names.length, 1);
			const { content, problem } = readPart(
				{
					name: "search-index",
					text: readFileSync(join(folder, names[0]), "utf8"),
				},
				PART_DELIVERY,
			);
			assert.equal(problem, undefined);
			const expectedReport = fault.reportFile
				? { [fault.reportFile]: [{ id: "amazon-chime", error: fault.error }] }
				: {};
			if (fault.name === null) {
				assert.deepEqual(
					{
						files,
						blankOrOriginalEntry: content.uncovered.some(
							({ name }) => !name.trim() || name === "amazon chime",
						),
						neighbour: content.uncovered.find(
							({ name }) => name === "amazon cloud directory",
						)?.name,
					},
					{
						files: expectedReport,
						blankOrOriginalEntry: false,
						neighbour: "amazon cloud directory",
					},
				);
				return;
			}
			assert.deepEqual(files, expectedReport);
			const entry = content.uncovered.find(({ name }) => name === fault.name);
			assert.ok(entry);
			const doc = builtDocument(entry.html);
			if (fault.omitted) assert.equal(doc.querySelector(fault.omitted), null);
			else
				assert.equal(
					doc.querySelector(
						'a.source-link[href="https://docs.aws.amazon.com/chime/latest/ag/amazon-chime-transition-features.html"]',
					).textContent,
					"AWS page",
				);
			assert.ok(
				doc
					.querySelectorAll(".source-link")
					.some((node) => node.textContent === fault.kept),
			);
		},
	);
}
