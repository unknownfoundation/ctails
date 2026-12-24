// A repeated claim's first field in the card owns its public address.
import { PRODUCT } from "../../../consts/product.mjs";
import { buildDomId } from "../../../../shared/addresses/addresses.mjs";

export const buildCardFieldRenderer = (renderField) => {
	const claimReferencePattern = new RegExp(
		String.raw`^${PRODUCT}/areas/[^"]+?\.json#services\[id=([^\]]+)\]\.statements\[id=([^\]]+)\]\.claim$`,
	);
	const claimed = new Set();
	return (field, options = {}) => {
		const match = claimReferencePattern.exec(field.ref);
		if (!match) return renderField(field, options);
		const [, service, statement] = match;
		const id = buildDomId(`${service}/${statement}`);
		if (claimed.has(id)) return renderField(field, options);
		claimed.add(id);
		return renderField(field, {
			...options,
			attrs: ` id="${id}"${options.attrs ?? ""}`,
		});
	};
};
