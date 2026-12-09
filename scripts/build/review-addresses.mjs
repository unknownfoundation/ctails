// Test builds opt in explicitly so preview URLs cannot activate fixtures in a published build.
export const REVIEW_MODE_VARIABLE = 'SITE_REVIEW_ADDRESSES';
export const REVIEW_MODE_ENABLED = '1';
export const REVIEW_CASES_FILE = 'review-cases.html';
export const REVIEW_ADDRESSES = reviewAddressesEnabled(process.env);

function reviewAddressesEnabled(environment) {
  return environment[REVIEW_MODE_VARIABLE] === REVIEW_MODE_ENABLED;
}

export function reviewBuildEnvironment(environment, { reviewAddresses }) {
  const { [REVIEW_MODE_VARIABLE]: _, ...env } = environment;
  if (reviewAddresses) env[REVIEW_MODE_VARIABLE] = REVIEW_MODE_ENABLED;
  return env;
}

export function reviewQuerySource(environment) {
  return `new URLSearchParams(${reviewAddressesEnabled(environment) ? 'location.search' : ''})`;
}
