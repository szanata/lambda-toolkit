import { ListObjectsV2CommandInput, CommonPrefix, _Object } from '@aws-sdk/client-s3';

/**
 * List result from S3.
 */
export interface S3ListResult {
  /** Array of objects (Key, Size, LastModified, ETag, etc.) */
  items: _Object[];
  /** Array of common prefixes ("folders", each with its Prefix), only populated when `Delimiter` is used */
  prefixes: CommonPrefix[];
  /** Pagination token for the next batch (if applicable) */
  nextToken?: string;
}

/**
 * List the objects of an S3 bucket.
 *
 * Supports pagination, either recursive (fetch all results) or token-based.
 *
 * @param bucket Bucket name
 * @param nativeArgs Additional ListObjectsV2Command arguments like Prefix, Delimiter and MaxKeys (optional)
 * @param options List options
 * @param options.recursive Fetch all pages automatically (default: false)
 * @param options.paginationToken Token from the previous call to resume the listing (only used when recursive = false)
 * @returns List result with items, prefixes, and optional nextToken
 *
 * @example
 * ```ts
 * import { aws } from 'lambda-toolkit';
 * const { s3 } = aws;
 *
 * // Simple list (first page, up to 1000 keys)
 * const result = await s3.list('my-bucket', { Prefix: 'path/to/' });
 * console.log(result.items);
 *
 * // Recursive pagination (get all results)
 * const allResults = await s3.list('my-bucket', { Prefix: 'path/to/' }, { recursive: true });
 * console.log(allResults.items); // all objects
 *
 * // "Folders" directly under a prefix
 * const { prefixes } = await s3.list('my-bucket', { Prefix: 'path/to/', Delimiter: '/' }, { recursive: true });
 *
 * // Paginated with token
 * const page = await s3.list('my-bucket', { Prefix: 'path/to/' });
 * if (page.nextToken) {
 *   const nextPage = await s3.list('my-bucket', { Prefix: 'path/to/' }, { paginationToken: page.nextToken });
 * }
 * ```
 */
export function list(
  bucket: string,
  nativeArgs?: Partial<ListObjectsV2CommandInput>,
  options?: { recursive?: boolean; paginationToken?: string | null }
): Promise<S3ListResult>;
