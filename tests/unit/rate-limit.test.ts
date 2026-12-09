// Rodar: npx tsx --test tests/unit/rate-limit.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { _testes, dentroDoLimite, ipDe } from "../../src/security/rate-limit";

test("contagem em memória: libera até o limite e bloqueia depois, zerando após 1 minuto", () => {
  _testes.memoria.clear();
  const t0 = 1_000_000;
  for (let i = 0; i < 10; i++) assert.equal(_testes.dentroDoLimiteEmMemoria("login:1.2.3.4", 10, t0 + i), true);
  assert.equal(_testes.dentroDoLimiteEmMemoria("login:1.2.3.4", 10, t0 + 100), false);
  assert.equal(_testes.dentroDoLimiteEmMemoria("login:5.6.7.8", 10, t0 + 100), true, "outro IP não é afetado");
  assert.equal(_testes.dentroDoLimiteEmMemoria("login:1.2.3.4", 10, t0 + 60_000), true, "novo minuto");
});

test("sem a Cloudflare usa a memória; sem IP não limita", async () => {
  _testes.memoria.clear();
  for (let i = 0; i < 10; i++) assert.equal(await dentroDoLimite("login", "9.9.9.9"), true);
  assert.equal(await dentroDoLimite("login", "9.9.9.9"), false);
  assert.equal(await dentroDoLimite("login", null), true);
});

test("IP: cf-connecting-ip tem prioridade sobre x-forwarded-for", () => {
  assert.equal(ipDe(new Headers({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2, 3.3.3.3" })), "1.1.1.1");
  assert.equal(ipDe(new Headers({ "x-forwarded-for": "2.2.2.2, 3.3.3.3" })), "2.2.2.2");
  assert.equal(ipDe(new Headers()), null);
});
