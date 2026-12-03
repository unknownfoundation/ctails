// Test builds opt in explicitly so preview URLs cannot activate fixtures in a published build.
const REVIEW_MODE = 'SITE_REVIEW_ADDRESSES';
const ENABLED = '1';
export const REVIEW_CASES_FILE = 'review-cases.html';
export const REVIEW_ADDRESSES = reviewAddressesEnabled(process.env);

export function reviewAddressesEnabled(environment) {
  return environment[REVIEW_MODE] === ENABLED;
}

export function reviewBuildEnvironment(environment, { reviewAddresses }) {
  const { [REVIEW_MODE]: _, ...env } = environment;
  if (reviewAddresses) env[REVIEW_MODE] = ENABLED;
  return env;
}

export function reviewQuerySource(environment) {
  return `new URLSearchParams(${reviewAddressesEnabled(environment) ? 'location.search' : ''})`;
}
