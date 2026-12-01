---
"lambda-toolkit": minor
---

Added `aws.s3.list` to list the objects of a bucket, with pagination.

- Added `aws.s3.list( bucket, nativeArgs, options )`, which accepts any `ListObjectsV2Command` argument as `nativeArgs` and returns `{ items, prefixes, nextToken }`.
- Added support for the `recursive` option to retrieve every page in a single call, and for the `paginationToken` option to resume from the `nextToken` of the previous page.
- Added the `S3ListResult` type.
