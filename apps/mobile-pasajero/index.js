'use strict';

// Polyfill síncrono — debe ejecutarse antes de cualquier módulo
// whatwg-fetch (incluido en react-native) necesita DOMException en el global
var g = typeof globalThis !== 'undefined' ? globalThis
      : typeof global    !== 'undefined' ? global
      : typeof window    !== 'undefined' ? window : this;

if (!g.DOMException) {
  g.DOMException = function DOMException(message, name) {
    this.message = message || '';
    this.name    = name    || 'DOMException';
    var err = Error(message);
    this.stack = err.stack;
  };
  g.DOMException.prototype = Object.create(Error.prototype);
  g.DOMException.prototype.constructor = g.DOMException;
}

require('expo-router/entry');
