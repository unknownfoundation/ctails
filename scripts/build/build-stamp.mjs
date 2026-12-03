// Only the product build entry points import the publish inputs. Renderers also serve unstamped specimens.
export const buildStamp = {
  buildDate: process.env.SITE_BUILD_DATE,
  buildCommit: process.env.SITE_BUILD_COMMIT,
};
