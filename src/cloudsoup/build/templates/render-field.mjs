import { formatHtmlText } from "../../../shared/markup/escape.mjs";

/** @param {{ref: unknown, text: unknown}} text */
export const renderField = (
	text,
	{ tag = "span", attrs: attributes = "" } = {},
) =>
	`<${tag} data-field="${formatHtmlText(text.ref)}"${attributes}>${formatHtmlText(text.text)}</${tag}>`;
