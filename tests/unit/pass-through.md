# Pass-Through Modules

These modules re-export bindings from the shared build modules. Their consumers run through the product build.

| Forwarding Module | Consumer |
|---|---|
| `src/apps/cloudballoon/build/problems.mjs` | `src/apps/cloudballoon/build.mjs` |
| `src/apps/cloudforest/build/html.mjs` | `src/apps/cloudforest/components/table/seat/seat.mjs` |
| `src/apps/cloudforest/build/problems.mjs` | `src/apps/cloudforest/build.mjs` |
| `src/apps/cloudsoup/build/problems.mjs` | `src/apps/cloudsoup/build.mjs` |
| `src/apps/cloudsunset/build/escape.mjs` | `src/apps/cloudsunset/components/entry-row/entry-row.mjs` |
| `src/apps/cloudsunset/build/problems.mjs` | `src/apps/cloudsunset/build.mjs` |
| `src/apps/system/build/problems.mjs` | `src/apps/system/build.mjs` |
