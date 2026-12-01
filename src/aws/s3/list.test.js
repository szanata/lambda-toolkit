import { describe, it, mock, afterEach } from 'node:test';
import { strictEqual, deepStrictEqual } from 'node:assert';

import { randomBytes } from 'node:crypto';

const commandInstance = {};
const constructorMock = mock.fn( () => commandInstance );

mock.module( '@aws-sdk/client-s3', {
  namedExports: {
    ListObjectsV2Command: new Proxy( class ListObjectsV2Command {}, {
      construct( _, args ) {
        return constructorMock( ...args );
      }
    } )
  }
} );

const { list } = await import( './list.js' );

const client = {
  send: mock.fn()
};

const bucket = 'foo-bucket';

const makeObjects = count => Array( count ).fill().map( () => ( { Key: `foo/${randomBytes( 4 ).toString( 'hex' )}.json`, Size: 10 } ) );
const makeCommonPrefixes = count => Array( count ).fill().map( () => ( { Prefix: `${randomBytes( 4 ).toString( 'hex' )}/` } ) );

describe( 'S3 List Spec', () => {
  afterEach( () => {
    mock.restoreAll();
    client.send.mock.resetCalls();
    constructorMock.mock.resetCalls();
  } );

  describe( 'Recursive', () => {
    it( 'Should recursively list the bucket until it cannot paginate anymore', async () => {
      const pages = [ makeObjects( 5 ), makeObjects( 5 ), makeObjects( 3 ) ];
      const nativeArgs = { Prefix: 'foo/' };

      // calls 1 to 3
      client.send.mock.mockImplementationOnce( async _ => ( { Contents: pages[0], NextContinuationToken: 'token-2' } ), 0 );
      client.send.mock.mockImplementationOnce( async _ => ( { Contents: pages[1], NextContinuationToken: 'token-3' } ), 1 );
      client.send.mock.mockImplementationOnce( async _ => ( { Contents: pages[2] } ), 2 );

      const result = await list( client, bucket, nativeArgs, { recursive: true } );

      deepStrictEqual( result, { items: pages.flat(), prefixes: [] } );
      strictEqual( client.send.mock.calls.length, 3 );
      deepStrictEqual( client.send.mock.calls[0].arguments[0], commandInstance );
      deepStrictEqual( client.send.mock.calls[1].arguments[0], commandInstance );
      deepStrictEqual( client.send.mock.calls[2].arguments[0], commandInstance );
      strictEqual( constructorMock.mock.calls.length, 3 );
      deepStrictEqual( constructorMock.mock.calls[0].arguments[0], { ...nativeArgs, Bucket: bucket } );
      deepStrictEqual( constructorMock.mock.calls[1].arguments[0], { ...nativeArgs, Bucket: bucket, ContinuationToken: 'token-2' } );
      deepStrictEqual( constructorMock.mock.calls[2].arguments[0], { ...nativeArgs, Bucket: bucket, ContinuationToken: 'token-3' } );
    } );

    it( 'Should recursively collect the common prefixes when listing with a "Delimiter"', async () => {
      const pages = [ makeCommonPrefixes( 5 ), makeCommonPrefixes( 3 ) ];
      const objects = makeObjects( 2 );
      const nativeArgs = { Delimiter: '/' };

      // calls 1 and 2
      client.send.mock.mockImplementationOnce( async _ => ( { CommonPrefixes: pages[0], NextContinuationToken: 'token-2' } ), 0 );
      client.send.mock.mockImplementationOnce( async _ => ( { CommonPrefixes: pages[1], Contents: objects } ), 1 );

      const result = await list( client, bucket, nativeArgs, { recursive: true } );

      deepStrictEqual( result, { items: objects, prefixes: pages.flat() } );
      strictEqual( client.send.mock.calls.length, 2 );
      strictEqual( constructorMock.mock.calls.length, 2 );
      deepStrictEqual( constructorMock.mock.calls[0].arguments[0], { ...nativeArgs, Bucket: bucket } );
      deepStrictEqual( constructorMock.mock.calls[1].arguments[0], { ...nativeArgs, Bucket: bucket, ContinuationToken: 'token-2' } );
    } );

    it( 'Should send the "MaxKeys" in native args on every page request', async () => {
      const pages = [ makeObjects( 2 ), makeObjects( 2 ), makeObjects( 1 ) ];
      const nativeArgs = { MaxKeys: 2 };

      // calls 1 to 3
      client.send.mock.mockImplementationOnce( async _ => ( { Contents: pages[0], NextContinuationToken: 'token-2' } ), 0 );
      client.send.mock.mockImplementationOnce( async _ => ( { Contents: pages[1], NextContinuationToken: 'token-3' } ), 1 );
      client.send.mock.mockImplementationOnce( async _ => ( { Contents: pages[2] } ), 2 );

      const result = await list( client, bucket, nativeArgs, { recursive: true } );

      deepStrictEqual( result, { items: pages.flat(), prefixes: [] } );
      deepStrictEqual( constructorMock.mock.calls.map( call => call.arguments[0].MaxKeys ), [ 2, 2, 2 ] );
    } );

    it( 'Should start from the "paginationToken" option and then follow the token of each page', async () => {
      const pages = [ makeObjects( 5 ), makeObjects( 3 ) ];

      // calls 1 and 2
      client.send.mock.mockImplementationOnce( async _ => ( { Contents: pages[0], NextContinuationToken: 'token-3' } ), 0 );
      client.send.mock.mockImplementationOnce( async _ => ( { Contents: pages[1] } ), 1 );

      const result = await list( client, bucket, {}, { recursive: true, paginationToken: 'token-2' } );

      deepStrictEqual( result, { items: pages.flat(), prefixes: [] } );
      deepStrictEqual( constructorMock.mock.calls[0].arguments[0], { Bucket: bucket, ContinuationToken: 'token-2' } );
      deepStrictEqual( constructorMock.mock.calls[1].arguments[0], { Bucket: bucket, ContinuationToken: 'token-3' } );
    } );
  } );

  describe( 'Default', () => {
    it( 'Should return a page of results and a token to the next results', async () => {
      const objects = makeObjects( 10 );

      client.send.mock.mockImplementationOnce( async () => ( { Contents: objects, NextContinuationToken: 'token-2' } ), 0 );

      const result = await list( client, bucket );

      deepStrictEqual( result, { items: objects, prefixes: [], nextToken: 'token-2' } );
      strictEqual( client.send.mock.calls.length, 1 );
      deepStrictEqual( client.send.mock.calls[0].arguments[0], commandInstance );
      deepStrictEqual( constructorMock.mock.calls[0].arguments[0], { Bucket: bucket } );
    } );

    it( 'Should return a page of results using the "paginationToken" option', async () => {
      const objects = makeObjects( 10 );
      const nativeArgs = { Prefix: 'foo/' };

      client.send.mock.mockImplementationOnce( async _ => ( { Contents: objects, NextContinuationToken: 'token-3' } ), 0 );

      const result = await list( client, bucket, nativeArgs, { paginationToken: 'token-2' } );

      deepStrictEqual( result, { items: objects, prefixes: [], nextToken: 'token-3' } );
      strictEqual( client.send.mock.calls.length, 1 );
      deepStrictEqual( constructorMock.mock.calls[0].arguments[0], { ...nativeArgs, Bucket: bucket, ContinuationToken: 'token-2' } );
    } );

    it( 'Should not return a token on the last page', async () => {
      const objects = makeObjects( 4 );

      client.send.mock.mockImplementationOnce( async _ => ( { Contents: objects } ), 0 );

      const result = await list( client, bucket );

      deepStrictEqual( result, { items: objects, prefixes: [] } );
    } );

    it( 'Should return empty results when nothing matches', async () => {
      client.send.mock.mockImplementationOnce( async _ => ( { KeyCount: 0 } ), 0 );

      const result = await list( client, bucket, { Prefix: 'missing/' } );

      deepStrictEqual( result, { items: [], prefixes: [] } );
    } );

    it( 'Should not allow native args to overwrite the bucket', async () => {
      client.send.mock.mockImplementationOnce( async _ => ( {} ), 0 );

      await list( client, bucket, { Bucket: 'other-bucket' } );

      deepStrictEqual( constructorMock.mock.calls[0].arguments[0], { Bucket: bucket } );
    } );
  } );
} );
