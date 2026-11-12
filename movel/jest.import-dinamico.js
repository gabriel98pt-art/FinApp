// Plugin do Babel só para os testes: troca `import(x)` por `Promise.resolve().then(() => require(x))`.
// O jest corre em CommonJS e o Node recusa um `import()` nativo ali dentro («A dynamic import
// callback was invoked without --experimental-vm-modules»). Com o `require`, o `jest.mock` apanha o
// módulo, que é o que `apagarConta` (src/services/authService.ts, que carrega o Realtime Database
// só quando precisa) pede. O Metro e o Vite continuam a fazer o `import()` a sério.
module.exports = function importDinamicoParaRequire({ types: t }) {
  return {
    name: "import-dinamico-para-require",
    visitor: {
      CallExpression(path) {
        if (path.node.callee.type !== "Import") return;
        const promessa = t.callExpression(
          t.memberExpression(t.identifier("Promise"), t.identifier("resolve")),
          [],
        );
        const carregar = t.arrowFunctionExpression(
          [],
          t.callExpression(t.identifier("require"), path.node.arguments),
        );
        path.replaceWith(
          t.callExpression(t.memberExpression(promessa, t.identifier("then")), [carregar]),
        );
      },
    },
  };
};
