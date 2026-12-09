// Choose sample records only after their source paths have been indexed.
import { PRODUCTS, PARTS, MOTIONS, SAMPLES } from './content.mjs';
import { warn } from './problems.mjs';

const findProduct = (id) => PRODUCTS.find((p) => p.id === id) || (warn('no product ' + id), PRODUCTS[0]);
const findMotion = (id) => MOTIONS.find((m) => m.id === id) || (warn('no motion ' + id), MOTIONS[0]);
const findSampleService = (id) => SAMPLES.services[id] || (warn('no sample service ' + id), Object.values(SAMPLES.services)[0]);
const findSampleEntry = (id) => SAMPLES.entries[id] || (warn('no sample entry ' + id), Object.values(SAMPLES.entries)[0]);
// the products that have a part (a row of the table of who has what), in the bar's order
function listProductsWithPart(part) {
  const row = PARTS.find((r) => r.id === part);
  if (!row) { warn('no part ' + part); return []; }
  return PRODUCTS.filter((p) => row.has[p.id] !== false);
}

export { findProduct, findMotion, findSampleService, findSampleEntry, listProductsWithPart };
