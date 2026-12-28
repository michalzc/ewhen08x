import assert from 'node:assert/strict';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Replaces Nix comments with spaces while preserving string contents and line structure.
export function stripNixComments(source) {
  let result = '';
  let i = 0;
  let quote = null;
  while (i < source.length) {
    const ch = source[i];
    if (quote === '"') {
      if (ch === '\\' && i + 1 < source.length) {
        result += source.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (ch === '"') quote = null;
      result += ch;
      i++;
      continue;
    }
    if (quote === "''") {
      if (ch === "'" && source[i + 1] === "'") {
        const next = source[i + 2];
        if (next === "'" || next === '$') {
          result += source.slice(i, i + 3);
          i += 3;
          continue;
        }
        quote = null;
        result += "''";
        i += 2;
        continue;
      }
      result += ch;
      i++;
      continue;
    }
    if (ch === '"') {
      quote = '"';
      result += ch;
      i++;
      continue;
    }
    if (ch === "'" && source[i + 1] === "'") {
      quote = "''";
      result += "''";
      i += 2;
      continue;
    }
    if (ch === '#') {
      while (i < source.length && source[i] !== '\n') {
        result += ' ';
        i++;
      }
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      result += '  ';
      i += 2;
      while (i < source.length) {
        if (source[i] === '*' && source[i + 1] === '/') {
          result += '  ';
          i += 2;
          break;
        }
        result += source[i] === '\n' ? '\n' : ' ';
        i++;
      }
      continue;
    }
    result += ch;
    i++;
  }
  return result;
}

function readNixExpression(source, start) {
  let i = start;
  let depth = 0;
  let quote = null;
  while (i < source.length) {
    const ch = source[i];
    if (quote === '"') {
      if (ch === '\\' && i + 1 < source.length) {
        i += 2;
        continue;
      }
      if (ch === '"') quote = null;
      i++;
      continue;
    }
    if (quote === "''") {
      if (ch === "'" && source[i + 1] === "'") {
        const next = source[i + 2];
        if (next === "'" || next === '$') {
          i += 3;
          continue;
        }
        quote = null;
        i += 2;
        continue;
      }
      i++;
      continue;
    }
    if (ch === '"') {
      quote = '"';
      i++;
      continue;
    }
    if (ch === "'" && source[i + 1] === "'") {
      quote = "''";
      i += 2;
      continue;
    }
    if (ch === '[' || ch === '{' || ch === '(') {
      depth++;
      i++;
      continue;
    }
    if (ch === ']' || ch === '}' || ch === ')') {
      depth--;
      i++;
      continue;
    }
    if (ch === ';' && depth === 0) return source.slice(start, i).trim();
    i++;
  }
  throw new Error('unterminated Nix assignment');
}

export function nixAssignments(source, name) {
  const code = stripNixComments(source);
  const pattern = new RegExp(`(?<![\\w'.-])${escapeRegExp(name)}\\s*=(?!=)`, 'g');
  const values = [];
  for (const match of code.matchAll(pattern)) {
    values.push(readNixExpression(code, match.index + match[0].length));
  }
  return values;
}

export function nixBindings(source) {
  const code = stripNixComments(source);
  const pattern = /(?<![\w'.-])([A-Za-z_][\w'-]*)\s*=(?!=)/g;
  const bindings = [];
  for (const match of code.matchAll(pattern)) {
    bindings.push({
      name: match[1],
      value: readNixExpression(code, match.index + match[0].length),
    });
  }
  return bindings;
}

export function nixAssignment(source, name) {
  const values = nixAssignments(source, name);
  assert.ok(values.length > 0, `source assigns ${name}`);
  return values[0];
}

export function nixString(source, name) {
  const value = nixAssignment(source, name);
  const match = value.match(/^"([^"]*)"$/);
  assert.ok(match, `source assigns a string to ${name}`);
  return match[1];
}

export function nixListItems(listExpression) {
  const trimmed = listExpression.trim();
  assert.ok(
    trimmed.startsWith('[') && trimmed.endsWith(']'),
    'Nix expression is a list',
  );
  const inner = trimmed.slice(1, -1);
  const items = [];
  let start = -1;
  let depth = 0;
  let quote = null;
  let i = 0;
  while (i < inner.length) {
    const ch = inner[i];
    if (quote === '"') {
      if (ch === '\\' && i + 1 < inner.length) {
        i += 2;
        continue;
      }
      if (ch === '"') quote = null;
      i++;
      continue;
    }
    if (quote === "''") {
      if (ch === "'" && inner[i + 1] === "'") {
        const next = inner[i + 2];
        if (next === "'" || next === '$') {
          i += 3;
          continue;
        }
        quote = null;
        i += 2;
        continue;
      }
      i++;
      continue;
    }
    if (ch === '"') {
      quote = '"';
      if (start === -1) start = i;
      i++;
      continue;
    }
    if (ch === "'" && inner[i + 1] === "'") {
      quote = "''";
      if (start === -1) start = i;
      i += 2;
      continue;
    }
    if (ch === '[' || ch === '{' || ch === '(') {
      if (start === -1) start = i;
      depth++;
      i++;
      continue;
    }
    if (ch === ']' || ch === '}' || ch === ')') {
      depth--;
      i++;
      continue;
    }
    if (/\s/.test(ch) && depth === 0) {
      if (start !== -1) {
        items.push(inner.slice(start, i));
        start = -1;
      }
      i++;
      continue;
    }
    if (start === -1) start = i;
    i++;
  }
  if (start !== -1) items.push(inner.slice(start));
  return items;
}

export function nixStringList(source, name) {
  const value = nixAssignment(source, name);
  assert.match(value, /^\[[\s\S]*\]$/, `source assigns a list to ${name}`);
  return nixListItems(value).map(item => {
    const match = item.match(/^"([^"]*)"$/);
    assert.ok(match, `source assigns a list of strings to ${name}`);
    return match[1];
  });
}
