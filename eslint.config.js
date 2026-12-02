import js from "@eslint/js";
import globals from "globals";
import {defineConfig} from "eslint/config";

export default defineConfig([
  {ignores: ["dist/"]},
  {files: ["**/*.{js,ts}"], plugins: {js}, extends: ["js/recommended"]},
  {files: ["src/**/*.{js,ts}"], languageOptions: {globals: globals.browser}},
  {languageOptions: {ecmaVersion: 2019, sourceType: "module"}},
  {files: ["test/transformCssCard-test.js"], languageOptions: {ecmaVersion: 2020}},
  {rules: {"no-cond-assign": 0, "no-useless-assignment": 0}},
  {files: ["rollup.config.js"], languageOptions: {ecmaVersion: 2026}}
]);
