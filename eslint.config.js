/**
 * Flat config — o formato exigido do ESLint 9 em diante (aqui rodamos o 10).
 *
 * Substitui o `.eslintrc.cjs`, que o ESLint 10 nem lê: sem este arquivo o
 * `npm run lint` morria com "couldn't find an eslint.config.(js|mjs|cjs)".
 * As dependências de flat config já estavam todas no package.json — só o
 * arquivo não tinha sido migrado.
 *
 * Atenção: no eslint-plugin-react-hooks v7 os presets flat ficam sob `configs.flat`.
 * Os da raiz (`configs.recommended`, `configs["recommended-latest"]`) ainda são
 * do formato antigo — declaram `plugins` como array de strings, e o ESLint 10
 * rejeita com "plugins key defined as an array of strings".
 */

import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "**/*.tsbuildinfo", "vite.config.js", "vite.config.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat["recommended-latest"],
  reactRefresh.configs.vite,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  // Fuso (2026-12-22). O backend manda instantes em UTC sem o "Z", e
  // `new Date("2026-12-22T01:34:00")` lê isso como hora LOCAL: a tela mostra
  // 3h a mais. Aconteceu em tela nova após tela nova, porque dependia de cada
  // um lembrar de `paraDataUtc`. Agora o lint barra `new Date(x)` com uma
  // variável ou um campo: o caminho é sempre `lib/fuso.ts`. Continuam livres
  // `new Date()`, `new Date(ano, mes, dia)` e `new Date(`${dia}T12:00:00`)`
  // (o meio-dia local dos calendários, que é deliberado).
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/fuso.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "NewExpression[callee.name='Date'][arguments.length=1][arguments.0.type=/^(Identifier|MemberExpression)$/]",
          message:
            "Não use new Date(valor): data do backend é UTC sem \"Z\" e sai 3h errada. Para mostrar, formatarData / formatarDataHora (@/lib/projetos). Para calcular, paraDataUtc(iso) (@/lib/fuso). Se for número, deMilissegundos(ms); se for Date, new Date(d.getTime()).",
        },
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='parse']",
          message: "Não use Date.parse: use paraDataUtc(iso).getTime() (@/lib/fuso), que lê o UTC do backend certo.",
        },
      ],
    },
  },
  // O service worker roda fora da página: `self`, `caches`, `clients` são do
  // escopo dele, não de `window`.
  {
    files: ["public/sw.js"],
    languageOptions: {
      globals: globals.serviceworker,
    },
  },
);
