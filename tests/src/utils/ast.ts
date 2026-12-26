import assert from "node:assert";
import { getStaticJSONValue, isExpression } from "../../../src/utils/ast.ts";
import { parseForESLint } from "../../../src/parser/parser.ts";
import * as espree from "espree";
import type {
  JSONProgram,
  JSONObjectExpression,
} from "../../../src/parser/ast.ts";
import { traverseNodes } from "../../../src/parser/traverse.ts";

function parse(code: string) {
  const result = parseForESLint(code, {});
  traverseNodes(result.ast, {
    enterNode(node, parent) {
      (node as any).parent = parent;
    },
    leaveNode() {
      /* nop */
    },
  });
  return result;
}

/**
 * safe replacer
 */
function stringify(value: any): string {
  return JSON.stringify(
    value,
    (_k: string, val: any) => {
      if (typeof val === "number") {
        if (isNaN(val)) {
          return "__NaN__";
        }
        if (val === Infinity) {
          return "__Infinity__";
        }
        if (val === -Infinity) {
          return "__-Infinity__";
        }
      }
      if (typeof val === "bigint") {
        return `${val}n`;
      }
      if (typeof val === "undefined") {
        return "__undefined__";
      }

      return val;
    },
    2,
  );
}

describe("isExpression", () => {
  for (const code of [
    '{"foo": "bar"}',
    "[]",
    "123",
    "-42",
    "null",
    "false",
    '"str"',
    "`template`",
  ]) {
    it(code, () => {
      const ast: JSONProgram = parse(code).ast;
      assert.ok(isExpression(ast.body[0].expression));
    });
  }
  it("property is not expression", () => {
    const ast: JSONProgram = parse("{a: 1}").ast;
    assert.ok(
      !isExpression(
        (ast.body[0].expression as JSONObjectExpression).properties[0],
      ),
    );
  });
  it("property literal key is not expression", () => {
    const ast: JSONProgram = parse('{"a": 1}').ast;
    assert.ok(
      !isExpression(
        (ast.body[0].expression as JSONObjectExpression).properties[0].key,
      ),
    );
  });
  it("property key is not expression", () => {
    const ast: JSONProgram = parse("{a: 1}").ast;
    assert.ok(
      !isExpression(
        (ast.body[0].expression as JSONObjectExpression).properties[0].key,
      ),
    );
  });
});

describe("getStaticJSONValue", () => {
  for (const code of ['{"foo": "bar"}', "[123, -42]", "[null, true, false]"]) {
    it(code, () => {
      const ast = parse(code).ast;
      assert.deepStrictEqual(getStaticJSONValue(ast as any), JSON.parse(code));
    });
  }
  for (const code of [
    "{foo: `bar`}",
    "[Infinity, NaN, undefined]",
    "[`abc`, + 42]",
    "[1,,,,,5]",
    ...(typeof BigInt === "undefined" ? [] : ["[42n, /reg/]"]),
  ]) {
    it(code, () => {
      const ast = parse(code).ast;
      assert.strictEqual(
        stringify(getStaticJSONValue(ast as any)),
        // eslint-disable-next-line no-eval -- for test
        stringify(eval(`(${code})`)),
      );
    });
  }

  describe("`__proto__` key", () => {
    it('{"__proto__": 1} keeps the key as an own property', () => {
      const code = '{"__proto__": 1, "a": 2}';
      const value: any = getStaticJSONValue(parse(code).ast as any);
      assert.deepStrictEqual(Object.keys(value), ["__proto__", "a"]);
      assert.strictEqual(stringify(value), stringify(JSON.parse(code)));
    });
    it('{"__proto__": {...}} does not change the prototype', () => {
      const code = '{"__proto__": {"polluted": true}}';
      const value: any = getStaticJSONValue(parse(code).ast as any);
      assert.strictEqual(Object.getPrototypeOf(value), Object.prototype);
      assert.strictEqual(value.polluted, undefined);
      assert.deepStrictEqual(
        Object.getOwnPropertyDescriptor(value, "__proto__")?.value,
        { polluted: true },
      );
    });
    it("{__proto__: 1} (identifier key)", () => {
      const value: any = getStaticJSONValue(parse("{__proto__: 1}").ast as any);
      assert.deepStrictEqual(Object.keys(value), ["__proto__"]);
    });
  });

  it("Error on unknown Program", () => {
    const ast = espree.parse("a + b;", {
      comment: true,
      ecmaVersion: 2015,
      eslintScopeManager: true,
      eslintVisitorKeys: true,
      filePath: "test.json",
      loc: true,
      range: true,
      raw: true,
      tokens: true,
    });
    try {
      getStaticJSONValue(ast as any);
      assert.fail("Expected error");
    } catch {
      // ignore
    }
  });

  it("Error on unknown node", () => {
    const ast = espree.parse("a + b;", {
      comment: true,
      ecmaVersion: 2015,
      eslintScopeManager: true,
      eslintVisitorKeys: true,
      filePath: "test.json",
      loc: true,
      range: true,
      raw: true,
      tokens: true,
    });
    try {
      getStaticJSONValue(ast.body[0] as any);
      assert.fail("Expected error");
    } catch {
      // ignore
    }
  });
  it("Error on property key", () => {
    const ast: JSONProgram = parse("{a: 1}").ast;
    try {
      getStaticJSONValue(
        (ast.body[0].expression as JSONObjectExpression).properties[0]
          .key as any,
      );
      assert.fail("Expected error");
    } catch {
      // ignore
    }
  });
});
