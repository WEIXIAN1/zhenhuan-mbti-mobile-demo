import { readFile } from 'node:fs/promises';

const schema = JSON.parse(await readFile(new URL('../content.schema.json', import.meta.url), 'utf8'));

export function validateSchema(data, rule = schema, path = 'content') {
  if (rule.$ref) {
    const ref = rule.$ref.replace(/^#\//, '').split('/').reduce((node, key) => node[key], schema);
    return validateSchema(data, ref, path);
  }
  const fail = (message) => { throw new Error('[schema] ' + path + ': ' + message); };
  const type = Array.isArray(data) ? 'array' : data === null ? 'null' : Number.isInteger(data) ? 'integer' : typeof data;
  if (rule.type && type !== rule.type) fail('expected ' + rule.type + ', received ' + type);
  if ('const' in rule && data !== rule.const) fail('expected value ' + rule.const);
  if (rule.enum && !rule.enum.includes(data)) fail('value outside allowed set');
  if (type === 'string') {
    if (rule.minLength !== undefined && data.length < rule.minLength) fail('string too short');
    if (rule.pattern && !new RegExp(rule.pattern).test(data)) fail('invalid string format');
  }
  if (type === 'integer') {
    if (rule.minimum !== undefined && data < rule.minimum) fail('below minimum');
    if (rule.maximum !== undefined && data > rule.maximum) fail('above maximum');
  }
  if (type === 'array') {
    if (rule.minItems !== undefined && data.length < rule.minItems) fail('array too short');
    if (rule.maxItems !== undefined && data.length > rule.maxItems) fail('array too long');
    if (rule.items) data.forEach((item, i) => validateSchema(item, rule.items, path + '[' + i + ']'));
  }
  if (type === 'object') {
    for (const key of rule.required || []) if (!(key in data)) fail('missing field ' + key);
    for (const [key, value] of Object.entries(data)) {
      const property = rule.properties?.[key];
      if (property) validateSchema(value, property, path + '.' + key);
      else if (rule.additionalProperties === false) fail('unexpected field ' + key);
    }
  }
}
