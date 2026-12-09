-- CreateTable
CREATE TABLE "Noticia" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "publicada" BOOLEAN NOT NULL DEFAULT false,
    "publicadaEm" TIMESTAMP(3),
    "autorId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Noticia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Video" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "codigo" TEXT,
    "tamanho" INTEGER NOT NULL DEFAULT 0,
    "duracaoSeg" INTEGER,
    "competicao" TEXT,
    "data" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atletaSlug" TEXT,
    "noticiaId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Video_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Noticia_slug_key" ON "Noticia"("slug");

-- CreateIndex
CREATE INDEX "Noticia_publicada_publicadaEm_idx" ON "Noticia"("publicada", "publicadaEm");

-- CreateIndex
CREATE INDEX "Video_atletaSlug_idx" ON "Video"("atletaSlug");

-- CreateIndex
CREATE INDEX "Video_noticiaId_idx" ON "Video"("noticiaId");

-- AddForeignKey
ALTER TABLE "Video" ADD CONSTRAINT "Video_atletaSlug_fkey" FOREIGN KEY ("atletaSlug") REFERENCES "Atleta"("slug") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Video" ADD CONSTRAINT "Video_noticiaId_fkey" FOREIGN KEY ("noticiaId") REFERENCES "Noticia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

