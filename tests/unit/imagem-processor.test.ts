// Rodar: npx tsx --test tests/unit/imagem-processor.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ImagemInvalida, processarImagem } from "../../src/lib/imagem-processor";

const seg = (marca: number, corpo: number[]) => [0xff, marca, (corpo.length + 2) >> 8, (corpo.length + 2) & 0xff, ...corpo];
const jpeg = (largura: number, altura: number) =>
  Buffer.from([
    0xff, 0xd8,
    ...seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0]), // APP0 JFIF
    ...seg(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, 9, 9]), // APP1 Exif
    ...seg(0xc0, [8, altura >> 8, altura & 0xff, largura >> 8, largura & 0xff, 1, 1, 0x11, 0]), // SOF0
    ...seg(0xda, [1, 1, 0, 0, 0x3f, 0]), 1, 2, 3, // SOS + pixels
    0xff, 0xd9,
  ]);

test("lê as dimensões e remove o EXIF", async () => {
  const r = await processarImagem(jpeg(1600, 1200));
  assert.equal(r.largura, 1600);
  assert.equal(r.altura, 1200);
  assert.equal(r.dados.includes(Buffer.from("Exif")), false);
  assert.equal(r.dados.includes(Buffer.from("JFIF")), true);
});

test("recusa o que não é JPEG ou passa do limite", async () => {
  await assert.rejects(processarImagem(Buffer.from("\x89PNG\r\n\x1a\n")), ImagemInvalida);
  await assert.rejects(processarImagem(jpeg(5000, 3000)), ImagemInvalida);
  await assert.rejects(processarImagem(jpeg(100, 100).subarray(0, 20)), ImagemInvalida);
});
