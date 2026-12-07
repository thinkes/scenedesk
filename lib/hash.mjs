// Hashing: the content hashes behind cache keys, plan hashes and content-addressed assets.
import { createHash } from 'node:crypto';

/**
 * Hex SHA-256 of some bytes. A string is hashed as its UTF-8 bytes.
 * @param {Buffer | string} data
 * @returns {string}
 */
export function sha256(data) {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * JSON with one spelling for equal data: object keys sorted (by UTF-16 code unit, as RFC 8785 does), no
 * whitespace, and every string and key normalised to NFC. Otherwise it follows JSON.stringify: undefined
 * members are dropped, undefined array items become null, and toJSON() is honoured. Hash its output to key
 * caches and plans.
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalJson(value) {
  const text = serialise(value);
  if (text === undefined) throw new TypeError('canonicalJson: the value has no JSON form');
  return text;
}

// Returns undefined for what JSON drops (undefined, functions, symbols). A bigint throws, as in JSON.stringify.
function serialise(value) {
  if (typeof value === 'string') return JSON.stringify(value.normalize('NFC'));
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (typeof value.toJSON === 'function') return serialise(value.toJSON());
  if (Array.isArray(value)) return `[${value.map((item) => serialise(item) ?? 'null').join(',')}]`;

  // Sort the keys ourselves: a JS object lists integer-like keys first, in numeric order, whatever we insert.
  const entries = Object.keys(value).map((key) => [key.normalize('NFC'), value[key]]);
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const members = [];
  entries.forEach(([key, member], i) => {
    if (i > 0 && entries[i - 1][0] === key) {
      throw new TypeError(`canonicalJson: keys collide after normalisation: ${JSON.stringify(key)}`);
    }
    const text = serialise(member);
    if (text !== undefined) members.push(`${JSON.stringify(key)}:${text}`);
  });
  return `{${members.join(',')}}`;
}
