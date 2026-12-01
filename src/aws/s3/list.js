import { ListObjectsV2Command } from '@aws-sdk/client-s3';

const query = async ( { client, bucket, nativeArgs, recursive, paginationToken, items = [], prefixes = [] } ) => {
  const response = await client.send( new ListObjectsV2Command( {
    ...nativeArgs,
    Bucket: bucket,
    ...( paginationToken && { ContinuationToken: paginationToken } )
  } ) );

  // The SDK omits "Contents" and "CommonPrefixes" when a page has none of them
  const result = {
    items: items.concat( response.Contents ?? [] ),
    prefixes: prefixes.concat( response.CommonPrefixes ?? [] ),
    paginationToken: response.NextContinuationToken
  };

  if ( recursive && result.paginationToken ) {
    return query( { client, bucket, nativeArgs, recursive, ...result } );
  }

  return {
    items: result.items,
    prefixes: result.prefixes,
    ...( result.paginationToken && { nextToken: result.paginationToken } )
  };
};

export const list = async ( client, bucket, nativeArgs, { recursive = false, paginationToken } = {} ) =>
  query( { client, bucket, nativeArgs, recursive, paginationToken } );
