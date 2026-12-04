"use client";

import { useEffect, useRef } from "react";

/**
 * Luz laranja que segue o mouse + um rastro de bolinhas de luz em fila ("cobrinha"):
 * cada bolinha persegue a anterior, então o rastro faz curvas pelo caminho do mouse.
 * O rastro só aparece enquanto o mouse se move.
 * Só com mouse e desligado com "reduzir movimento"; mexe só em transform e o laço para
 * quando tudo alcança o cursor.
 */
const BOLINHAS = 16;

export function CursorBrilho() {
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    html.classList.remove("cursor-brilho--ativo", "cursor-brilho--andando"); // marca que sobrou de outra montagem
    // [luz, bolinha 1, bolinha 2, ...]: a luz e a bolinha 1 seguem o mouse; as demais seguem a da frente
    const els = Array.from(raiz.current!.children) as HTMLElement[];
    const pos = els.map(() => ({ x: 0, y: 0 }));
    const alvo = { x: 0, y: 0 };
    let quadro = 0, parado = 0;

    const passo = () => {
      let andando = false;
      pos.forEach((p, i) => {
        const guia = i <= 1 ? alvo : pos[i - 1];
        const k = i === 0 ? 0.2 : 0.3;
        p.x += (guia.x - p.x) * k;
        p.y += (guia.y - p.y) * k;
        if (Math.abs(guia.x - p.x) + Math.abs(guia.y - p.y) > 0.3) andando = true;
        els[i].style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      });
      quadro = andando ? requestAnimationFrame(passo) : 0;
    };
    const mover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      alvo.x = e.clientX;
      alvo.y = e.clientY;
      // Primeiro movimento (ou volta à janela/aba): tudo nasce no cursor, sem atravessar a tela
      if (!html.classList.contains("cursor-brilho--ativo")) {
        pos.forEach((p) => Object.assign(p, alvo));
        html.classList.add("cursor-brilho--ativo");
      }
      // O rastro só aparece em movimento: some um instante depois que o mouse para
      html.classList.add("cursor-brilho--andando");
      clearTimeout(parado);
      parado = window.setTimeout(() => html.classList.remove("cursor-brilho--andando"), 120);
      if (!quadro) quadro = requestAnimationFrame(passo);
    };
    const sair = () => html.classList.remove("cursor-brilho--ativo", "cursor-brilho--andando");
    // Aba em segundo plano congela a animação: ao voltar, recomeça do cursor em vez de puxar um rastro velho
    const visibilidade = () => document.hidden && sair();

    window.addEventListener("pointermove", mover, { passive: true });
    html.addEventListener("pointerleave", sair);
    document.addEventListener("visibilitychange", visibilidade);
    return () => {
      cancelAnimationFrame(quadro);
      clearTimeout(parado);
      window.removeEventListener("pointermove", mover);
      html.removeEventListener("pointerleave", sair);
      document.removeEventListener("visibilitychange", visibilidade);
      sair();
    };
  }, []);

  return (
    <div ref={raiz} className="cursor-brilho" aria-hidden="true">
      <span className="cursor-brilho__luz" />
      {Array.from({ length: BOLINHAS }, (_, i) => (
        // --t: 0 na primeira bolinha, 1 na ponta do rastro (tamanho e brilho diminuem no CSS)
        <span key={i} className="cursor-brilho__bolinha" style={{ "--t": i / (BOLINHAS - 1) } as React.CSSProperties} />
      ))}
    </div>
  );
}
