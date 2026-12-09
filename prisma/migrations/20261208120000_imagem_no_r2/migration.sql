-- Fotos novas ficam no R2: o conteúdo no banco passa a ser opcional (as antigas continuam aqui)
ALTER TABLE "Imagem" ALTER COLUMN "dados" DROP NOT NULL;
