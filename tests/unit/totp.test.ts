// Rodar: npx tsx --test tests/unit/totp.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { codigoTotp, conferirTotp, novoSegredo, paraBase32, passoAtual, SEGREDO_VALIDO } from "../../src/lib/totp";

// Vetores da RFC 6238 (SHA-1, segredo "12345678901234567890"), últimos 6 dígitos
const SEGREDO_RFC = paraBase32(Buffer.from("12345678901234567890"));

test("base32 do segredo da RFC", () => assert.equal(SEGREDO_RFC, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"));

test("códigos batem com a RFC 6238", () => {
  assert.equal(codigoTotp(SEGREDO_RFC, passoAtual(59_000)), "287082");
  assert.equal(codigoTotp(SEGREDO_RFC, passoAtual(1_111_111_109_000)), "081804");
  assert.equal(codigoTotp(SEGREDO_RFC, passoAtual(1_234_567_890_000)), "005924");
  assert.equal(codigoTotp(SEGREDO_RFC, passoAtual(20_000_000_000_000)), "353130");
});

test("aceita 30 s de diferença, recusa mais que isso e recusa código repetido", () => {
  const agora = 1_234_567_890_000;
  const passo = passoAtual(agora);
  const codigo = codigoTotp(SEGREDO_RFC, passo);
  assert.equal(conferirTotp(SEGREDO_RFC, codigo, null, agora), passo);
  assert.equal(conferirTotp(SEGREDO_RFC, codigo.slice(0, 3) + " " + codigo.slice(3), null, agora), passo, "aceita espaço");
  assert.equal(conferirTotp(SEGREDO_RFC, codigoTotp(SEGREDO_RFC, passo - 1), null, agora), passo - 1);
  assert.equal(conferirTotp(SEGREDO_RFC, codigoTotp(SEGREDO_RFC, passo - 2), null, agora), null);
  assert.equal(conferirTotp(SEGREDO_RFC, codigo, passo, agora), null, "mesmo código não vale duas vezes");
  assert.equal(conferirTotp(SEGREDO_RFC, "12345", null, agora), null);
  assert.equal(conferirTotp(SEGREDO_RFC, "abcdef", null, agora), null);
});

test("segredo novo tem 32 letras base32 e muda a cada vez", () => {
  const a = novoSegredo();
  assert.match(a, SEGREDO_VALIDO);
  assert.notEqual(a, novoSegredo());
});
