import { snakelize, camelize } from '../object/index.js';

const charset = 'utf-8';

const transformFns = {
  camelcase: camelize,
  snakecase: snakelize
};

export class ApiResponse {
  #defaultHeaders = null;
  #headers = null;
  #statusCode = null;
  #transformFn = false;
  #isBase64Encoded = false;
  #body = '';

  constructor( { headers = {}, transform } = {} ) {
    this.#transformFn = transformFns[transform] ?? ( v => v );
    this.#defaultHeaders = Object.assign( {
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    }, headers );
  }

  setContent( statusCode, body, headers = {}, isBase64Encoded = false ) {
    this.#statusCode = statusCode;
    this.#isBase64Encoded = isBase64Encoded;
    this.#headers = { ...this.#defaultHeaders };
    if ( body?.length === 0 || [ null, undefined ].includes( body ) ) {
      this.#body = '';
    } else if ( typeof body === 'object' ) {
      this.#body = JSON.stringify( this.#transformFn( body ) );
      this.#headers['Content-Type'] = `application/json; charset=${charset}`;
    } else {
      this.#body = String( body );
      this.#headers['Content-Type'] = `text/plain; charset=${charset}`;
    }
    this.#headers['Content-Length'] = this.#body.length;
    Object.assign( this.#headers, headers ?? {} );
    return this;
  }

  toJSON() {
    return {
      isBase64Encoded: this.#isBase64Encoded,
      statusCode: this.#statusCode,
      body: this.#body,
      headers: this.#headers
    };
  }
};
