import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

test("native containers do not render literal text outside text components", () => {
  const errors: string[] = [];
  for (const dir of ["app", "src"])
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
      const path = dir + "/" + file;
      const source = ts.createSourceFile(
        path,
        fs.readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      function visit(node: ts.Node) {
        if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
          const name = ts.isJsxElement(node)
            ? node.openingElement.tagName.getText()
            : "fragment";
          if (!["Text", "Animated.Text", "T", "B"].includes(name))
            for (const child of node.children) {
              const literal = ts.isJsxText(child)
                ? child.text.trim() || !child.text.includes("\n")
                : ts.isJsxExpression(child) &&
                  child.expression &&
                  ts.isStringLiteral(child.expression) &&
                  child.expression.text.length;
              if (literal)
                errors.push(
                  path +
                    ":" +
                    (source.getLineAndCharacterOfPosition(child.pos).line + 1) +
                    " in " +
                    name,
                );
            }
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
  assert.deepEqual(errors, []);
});
