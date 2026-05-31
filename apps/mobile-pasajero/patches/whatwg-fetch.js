// Patch de whatwg-fetch para React Native
// Provee DOMException antes de que el módulo lo necesite
var g = typeof globalThis !== 'undefined' ? globalThis : global;

if (!g.DOMException) {
  g.DOMException = function DOMException(message, name) {
    this.message = message || '';
    this.name    = name    || 'DOMException';
    var err      = Error(message);
    this.stack   = err.stack;
  };
  g.DOMException.prototype = Object.create(Error.prototype);
  g.DOMException.prototype.constructor = g.DOMException;
}

module.exports = require('whatwg-fetch/dist/fetch.umd.js');
