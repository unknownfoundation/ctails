# Browser Data

The family loads parts on request, offers session sizes from a pool and constructs page addresses. Find the local records in the data guides for [Cloud Soup](../cloudsoup/data.md), [Cloud Balloon](../cloudballoon/data.md), [Cloud Forest](../cloudforest/data.md), [Cloud Sunset](../cloudsunset/data.md) and [System](../system/data.md).

## Parts

A part is a named piece of product data the page requests when it needs it. The browser uses a script file to load each part from disk or over HTTP. Its content is JSON.

| Declaration | Meaning |
|---|---|
| `parts.out` | Output folder for the parts and indexes. |
| `parts.files` | Part names and their source paths from the repository root. Names use kebab case. |
| `parts.areaRecords` | Area record declaration used by Cloud Balloon and Cloud Forest to supply parts. |

The build rejects duplicate names, a source listed under two names and missing sources. It writes a JSON list and a script copy of the list. Both carry the name, filename, byte count and checksum. A part must register its declared name exactly once. The output folder contains the indexes as a JSON file and a browser script. The checksum is SHA-256 in lowercase hexadecimal, over the JSON serialization of the registered content.

The per-part budget holds each lazy-loaded file by itself. The first-load budget covers the resources needed when the page opens. [Weight Budgets](../repository/testing.md#weight-budgets)

### Loading and Retry

A page uses the current folder or a folder path ending in a slash as the base. The first request sets the base for the page and loads its index. Requests reuse that loader. Starting a loader with a different base on the same page throws an error. Requests for the same part share the work. A successful part stays in memory after validation.

| State | What It Means |
|---|---|
| `idle` | The part has no request yet. |
| `loading` | The browser is fetching the index or part. |
| `ready` | The part registers and its checksum matches. |
| `failed` | The index or script fails to load, the part fails to register, the name is absent or the checksum differs. |

Retry requests the failed item again. If the index failed, the next retry requests the index too. The page can display the failure reason and a retry control. [Loader Tests](../repository/testing.md#loader-tests)

## Offered Sizes

The pool is the full set of eligible records. Answer histories affect draw order and remaining counts. They leave the size choices based on the full pool.

For example, a first size of `25` with a step of `20` from a lower bound of `20` gives `25, 40, 60, 80, 100` when the pool and upper bound reach `100`. The first size override changes the first choice. The remaining choices follow the size interval.

| Pool Size | What the Page Offers |
|---|---|
| Below the first size | The whole pool, with the size control absent. |
| From the first size to below the next step | The first size as a line of text. |
| From the next step | The first size and each available step up to the pool and the upper bound. |

The shared sizing rule accepts a nonnegative whole pool size, a positive lower bound and step, and an upper bound at least as large as the lower bound.

## Addresses and Fragments

A page address uses its path under the built root. Query parameters appear in the supplied order, then the fragment. A supplied base anchors the path. From a page without that base, the link is relative to the page that contains it.

A record ID in kebab case can be a fragment as it stands. ASCII letters, digits and single hyphens stay as they are. Each other character becomes its hexadecimal code between underscores. This gives each record a distinct element ID. A double hyphen joins a record ID to one of its parts, as in `<id>--name`.
