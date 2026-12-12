// Folder boundaries use the existing command-line callers and the product homes.
const scriptEdges = {
  "build": [
    "build",
    "check",
    "lib",
    "repository"
  ],
  "changes": [
    "changes",
    "build",
    "test"
  ],
  "check": [
    "check",
    "build",
    "lib",
    "repository",
    "test"
  ],
  "generate": [
    "generate",
    "build",
    "check",
    "repository",
    "test"
  ],
  "inventory": [
    "inventory",
    "check",
    "lib",
    "repository"
  ],
  "lib": [
    "lib",
    "check",
    "repository"
  ],
  "look": [
    "look",
    "repository",
    "test"
  ],
  "release": [
    "release",
    "build"
  ],
  "repository": [
    "repository",
    "build"
  ],
  "test": [
    "test",
    "build",
    "check",
    "lib",
    "repository"
  ]
};
const products = ["cloudballoon","cloudforest","cloudsoup","cloudsunset"];
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Runtime imports must not make initialization depend on which module loads first.',
      from: {},
      to: { circular: true },
    },
    ...Object.entries(scriptEdges).map(([folder, dependencies]) => ({
      name: 'script-' + folder + '-dependencies',
      severity: 'error',
      comment: 'Keep the existing command-line responsibility; review a new folder dependency before adding it.',
      from: { path: '^scripts/' + folder + '/' },
      to: { path: '^scripts/(?!(?:' + dependencies.join('|') + ')/)' },
    })),
    ...products.map(product => ({
      name: product + '-owns-its-source',
      severity: 'error',
      comment: 'A product uses its own source and the family, not another product.',
      from: { path: '^src/' + product + '/' },
      to: { path: '^src/(?:' + products.filter(other => other !== product).join('|') + ')/' },
    })),
    {
      name: 'family-does-not-use-products', severity: 'error',
      comment: 'Family resources remain usable by every product.',
      from: { path: '^src/shared/' },
      to: { path: '^src/(?:' + products.join('|') + ')/' },
    },
    {
      name: 'site-does-not-use-tests', severity: 'error',
      comment: 'The delivered site does not depend on its proof code.',
      from: { path: '^src/' }, to: { path: '^tests/' },
    },
    {
      name: 'site-uses-build-support', severity: 'error',
      comment: 'Site rendering uses build readers and shared calculations, not command-specific tools.',
      from: { path: '^src/' }, to: { path: '^scripts/(?!(?:build|lib|repository)/)' },
    },
    {
      name: 'view-does-not-use-manager', severity: 'error',
      comment: 'A view draws what its manager gives it; the manager decides.',
      from: { path: '^src/[^/]+/views/' }, to: { path: '^src/[^/]+/managers/' },
    },
    {
      name: 'adapter-does-not-use-manager-or-view', severity: 'error',
      comment: 'An adapter connects the engine to the browser for managers; it neither decides nor draws.',
      from: { path: '^src/[^/]+/adapters/' }, to: { path: '^src/[^/]+/(?:managers|views)/' },
    },
    {
      name: 'engine-uses-engine-only', severity: 'error',
      comment: 'Engine rules are pure: no manager, view or adapter reaches into them.',
      from: { path: '^src/[^/]+/engine/' }, to: { path: '^src/[^/]+/(?:managers|views|adapters)/' },
    },
  ],
  options: {
    includeOnly: { path: '^(scripts|tests|src)/.*[.]m?js$' },
    exclude: { path: '(^|/)(?:node_modules|data|dist|docs|[.]tmp|coverage|[.]cache|[.]claude|[.]codex|[.]agents|[.]gemini|__pycache__)/|^src/cloudballoon/adapters/core[.]js$' },
    baseline: { staleEntriesSeverity: 'error' },
    skipAnalysisNotInRules: true,
  },
};
