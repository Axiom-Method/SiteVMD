/**
 * Confere uma imagem enviada pelo painel antes de gravar no banco.
 *
 * Quem reduz a foto é o navegador (components/admin/atletas/EnvioImagens.tsx): ele endireita pela
 * orientação da câmera, limita a 2000 px e manda sempre JPEG. Aqui não dá para usar o sharp (não roda
 * na Cloudflare), então o servidor só:
 * - aceita JPEG de verdade, lendo o conteúdo (não a extensão nem o tipo que o navegador diz);
 * - lê largura e altura do cabeçalho e recusa imagem fora do limite;
 * - remove os blocos de metadados (EXIF, GPS, XMP, comentários), o que importa para a LGPD,
 *   mesmo que alguém envie o arquivo sem passar pela redução do navegador.
 */

export const TAMANHO_MAXIMO_ENVIO = 8 * 1024 * 1024;
/** O navegador manda no máximo 2000 px; um pouco de folga para não recusar por arredondamento */
const LADO_MAXIMO = 2100;

export type ImagemProcessada = { dados: Buffer; largura: number; altura: number; tipo: "image/jpeg" };

export class ImagemInvalida extends Error {}

const ilegivel = () => new ImagemInvalida("Não foi possível ler a imagem. Envie JPG, PNG ou WebP.");

export async function processarImagem(entrada: Buffer): Promise<ImagemProcessada> {
  if (entrada.length === 0) throw new ImagemInvalida("O arquivo está vazio.");
  if (entrada.length > TAMANHO_MAXIMO_ENVIO) throw new ImagemInvalida("A imagem passa de 8 MB.");
  if (entrada[0] !== 0xff || entrada[1] !== 0xd8) throw ilegivel();

  const partes: Buffer[] = [entrada.subarray(0, 2)];
  let largura = 0, altura = 0;
  let i = 2;
  while (i + 4 <= entrada.length) {
    if (entrada[i] !== 0xff) throw ilegivel();
    const marca = entrada[i + 1];
    if (marca === 0xff) { i++; continue; } // byte de preenchimento
    if (marca === 0xda) { partes.push(entrada.subarray(i)); i = entrada.length + 1; break; } // início dos pixels: o resto vai inteiro
    const tamanho = entrada.readUInt16BE(i + 2);
    const fim = i + 2 + tamanho;
    if (tamanho < 2 || fim > entrada.length) throw ilegivel();
    // SOFn (C0–CF, menos C4/C8/CC, que são tabelas): tem as dimensões
    if (marca >= 0xc0 && marca <= 0xcf && marca !== 0xc4 && marca !== 0xc8 && marca !== 0xcc) {
      altura = entrada.readUInt16BE(i + 5);
      largura = entrada.readUInt16BE(i + 7);
    }
    // APP1–APP15 (EXIF, XMP, ...) e COM (comentário) saem; APP0 (JFIF) e o resto ficam
    const metadado = (marca >= 0xe1 && marca <= 0xef) || marca === 0xfe;
    if (!metadado) partes.push(entrada.subarray(i, fim));
    i = fim;
  }
  if (i !== entrada.length + 1 || !largura || !altura) throw ilegivel();
  if (largura > LADO_MAXIMO || altura > LADO_MAXIMO) throw new ImagemInvalida(`A imagem passa de ${LADO_MAXIMO} px; envie pelo painel, que reduz a foto antes.`);

  const dados = Buffer.concat(partes);
  return { dados, largura, altura, tipo: "image/jpeg" };
}
