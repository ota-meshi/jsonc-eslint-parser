import assert from "node:assert";
import { satisfies } from "verkit";

import { parseForESLint } from "../../../../src/parser/parser.ts";
import type { ParseError } from "../../../../src/parser/errors.ts";
import espreePkg from "espree/package.json" with { type: "json" };

function getParseError(code: string): ParseError {
  try {
    parseForESLint(code, {
      jsonSyntax: "json",
    });
  } catch (e: any) {
    return e;
  }
  return assert.fail("Expected parsing error, but nor error");
}

describe("Check that parsing error is correct for JSON.", () => {
  for (const { code, message, lineNumber, column, index, char } of [
    {
      code: "/**/1",
      message: "Unexpected comment.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: "/",
    },
    {
      code: "[1,]",
      message: "Unexpected token ','.",
      lineNumber: 1,
      column: 3,
      index: 2,
      char: ",",
    },
    {
      code: '{"foo": "bar",}',
      message: "Unexpected token ','.",
      lineNumber: 1,
      column: 14,
      index: 13,
      char: ",",
    },
    {
      code: '{"foo": "bar"/**/}',
      message: "Unexpected comment.",
      lineNumber: 1,
      column: 14,
      index: 13,
      char: "/",
    },
    ...(satisfies(espreePkg.version, ">=7.2.0")
      ? [
          {
            code: '{"foo": 1_2_3}',
            message: "Unexpected token '_'.",
            lineNumber: 1,
            column: 10,
            index: 9,
            char: "_",
          },
        ]
      : []),
    {
      code: '{"\\u{31}":"foo"}',
      message: "Unexpected unicode codepoint escape.",
      lineNumber: 1,
      column: 2,
      index: 1,
      char: '"',
    },
    {
      code: '{"foo": "\\u{31}"}',
      message: "Unexpected unicode codepoint escape.",
      lineNumber: 1,
      column: 9,
      index: 8,
      char: '"',
    },
    {
      code: '{"foo": "\\u{1}"}',
      message: "Unexpected unicode codepoint escape.",
      lineNumber: 1,
      column: 9,
      index: 8,
      char: '"',
    },
    {
      code: '{"foo": "___\\u{1}"}',
      message: "Unexpected unicode codepoint escape.",
      lineNumber: 1,
      column: 9,
      index: 8,
      char: '"',
    },
    {
      code: '{a\\u{31}:"foo"}',
      message: "Unexpected escape sequence.",
      lineNumber: 1,
      column: 2,
      index: 1,
      char: "a",
    },
    {
      code: "0b1",
      message: "Unexpected binary numeric literal.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: "0",
    },
    {
      code: "0o1",
      message: "Unexpected octal numeric literal.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: "0",
    },
    {
      code: "(42)",
      message: "Unexpected token '('.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: "(",
    },
    {
      code: "[('a')]",
      message: "Unexpected token '('.",
      lineNumber: 1,
      column: 2,
      index: 1,
      char: "(",
    },
    {
      code: "42+1",
      message: "Unexpected binary expression.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: "4",
    },
    {
      code: '"a\\\u2028b"',
      message: "Unexpected multiline string.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: '"',
    },
    {
      code: '"\\x61"',
      message: "Unexpected escape sequence.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: '"',
    },
    {
      code: '{"\\x61":1}',
      message: "Unexpected escape sequence.",
      lineNumber: 1,
      column: 2,
      index: 1,
      char: '"',
    },
    {
      code: '["\\v"]',
      message: "Unexpected escape sequence.",
      lineNumber: 1,
      column: 2,
      index: 1,
      char: '"',
    },
    {
      code: '{"foo": "\\q"}',
      message: "Unexpected escape sequence.",
      lineNumber: 1,
      column: 9,
      index: 8,
      char: '"',
    },
    {
      code: '"\\\'"',
      message: "Unexpected escape sequence.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: '"',
    },
    {
      code: '"\\0"',
      message: "Unexpected escape sequence.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: '"',
    },
    {
      code: '"\\\\\\x61"',
      message: "Unexpected escape sequence.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: '"',
    },
    {
      code: '"\u0001"',
      message: "Unexpected control character.",
      lineNumber: 1,
      column: 1,
      index: 0,
      char: '"',
    },
    {
      code: '["\u001f"]',
      message: "Unexpected control character.",
      lineNumber: 1,
      column: 2,
      index: 1,
      char: '"',
    },
    {
      code: '{"a\tb": 1}',
      message: "Unexpected control character.",
      lineNumber: 1,
      column: 2,
      index: 1,
      char: '"',
    },
  ]) {
    it(`JSON parseForESLint error on ${JSON.stringify(code)}`, () => {
      const e = getParseError(code);
      assert.deepStrictEqual(
        {
          message: e.message,
          lineNumber: e.lineNumber,
          column: e.column,
          index: e.index,
          char: code[e.index],
        },
        { message, lineNumber, column, index, char },
      );
    });
  }
});

describe("Check that parsing is correct for JSON.", () => {
  for (const code of [
    '"\u2028"',
    '"a\u2029b"',
    '"a\\\\\u2028b"',
    "null\u00a0",
    "null\ufeff",
    '"\\" \\\\ \\/ \\b \\f \\n \\r \\t \\u0061"',
    '{"\\\\x61": "\\\\q"}',
    '"\u007f"',
  ]) {
    it(`JSON parseForESLint on ${JSON.stringify(code)}`, () => {
      parseForESLint(code, {
        jsonSyntax: "json",
      });
    });
  }
});
