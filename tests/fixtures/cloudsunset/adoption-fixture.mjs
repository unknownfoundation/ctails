// The built register and its entry lookup.
import { parseHtml } from "../../../src/shared/build/html.mjs";
import { elementDescendants as elements } from "../../support/cloudsunset/element-descendants.mjs";
import { readSunsetFile as read } from "../../support/cloudsunset/read-sunset-file.mjs";

const html = read("../../dist/cloudsunset/index.html");

export const page = parseHtml(html);

export const all = elements(page);

export const byId = (id) => all.find((node) => node.attributes.id === id);
