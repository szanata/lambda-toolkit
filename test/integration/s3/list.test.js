import { describe, it, before, after } from 'node:test';
import { strictEqual, deepStrictEqual, ok } from 'node:assert';
import { bucket, s3, createKeyspace, putObject, cleanup } from './setup.js';

const key = createKeyspace( 'list' );

// S3 lists keys in UTF-8 binary order
const files = [
  'a.txt',
  'b.txt',
  'folder-1/c.txt',
  'folder-1/d.txt',
  'folder-2/e.txt',
  'folder-2/nested/f.txt',
  'folder-3/g.txt'
];
const keys = files.map( file => key( file ) );

describe( 'S3 list', () => {
  before( () => Promise.all( keys.map( k => putObject( k, 'content' ) ) ) );

  after( () => cleanup( key.prefix ) );

  it( 'Should return the objects under a prefix, with their metadata', async () => {
    const result = await s3.list( { Bucket: bucket, Prefix: `${key.prefix}/` } );

    deepStrictEqual( result.items.map( item => item.Key ), keys );
    deepStrictEqual( result.prefixes, [] );
    strictEqual( result.nextToken, undefined );
    strictEqual( result.items[0].Size, 7 );
    ok( result.items[0].ETag );
    ok( result.items[0].LastModified instanceof Date );
  } );

  it( 'Should return a single page and a token to resume from it', async () => {
    const nativeArgs = { Bucket: bucket, Prefix: `${key.prefix}/`, MaxKeys: 3 };

    const first = await s3.list( nativeArgs );
    const second = await s3.list( nativeArgs, { paginationToken: first.nextToken } );
    const third = await s3.list( nativeArgs, { paginationToken: second.nextToken } );

    deepStrictEqual( first.items.map( item => item.Key ), keys.slice( 0, 3 ) );
    strictEqual( typeof first.nextToken, 'string' );
    deepStrictEqual( second.items.map( item => item.Key ), keys.slice( 3, 6 ) );
    strictEqual( typeof second.nextToken, 'string' );
    deepStrictEqual( third.items.map( item => item.Key ), keys.slice( 6 ) );
    strictEqual( third.nextToken, undefined );
  } );

  it( 'Should return the objects of every page when recursive', async () => {
    const result = await s3.list( { Bucket: bucket, Prefix: `${key.prefix}/`, MaxKeys: 2 }, { recursive: true } );

    deepStrictEqual( result.items.map( item => item.Key ), keys );
    strictEqual( result.nextToken, undefined );
  } );

  it( 'Should return the common prefixes and the direct objects when listing with a delimiter', async () => {
    const result = await s3.list( { Bucket: bucket, Prefix: `${key.prefix}/`, Delimiter: '/' } );

    deepStrictEqual( result.items.map( item => item.Key ), [ key( 'a.txt' ), key( 'b.txt' ) ] );
    deepStrictEqual( result.prefixes, [ { Prefix: key( 'folder-1/' ) }, { Prefix: key( 'folder-2/' ) }, { Prefix: key( 'folder-3/' ) } ] );
  } );

  it( 'Should return the common prefixes of every page when recursive', async () => {
    const result = await s3.list( { Bucket: bucket, Prefix: `${key.prefix}/`, Delimiter: '/', MaxKeys: 2 }, { recursive: true } );

    deepStrictEqual( result.items.map( item => item.Key ), [ key( 'a.txt' ), key( 'b.txt' ) ] );
    deepStrictEqual( result.prefixes, [ { Prefix: key( 'folder-1/' ) }, { Prefix: key( 'folder-2/' ) }, { Prefix: key( 'folder-3/' ) } ] );
    strictEqual( result.nextToken, undefined );
  } );

  it( 'Should return empty results when no key matches the prefix', async () => {
    const result = await s3.list( { Bucket: bucket, Prefix: key( 'missing/' ) }, { recursive: true } );

    deepStrictEqual( result, { items: [], prefixes: [] } );
  } );
} );
