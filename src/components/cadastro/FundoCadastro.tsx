/**
 * Fundo da página de cadastro: holofote laranja atrás do formulário (o ponto focal), um feixe de luz
 * que cruza a cena de tempos em tempos, grão e vinheta. Só CSS, sem imagens nem JavaScript; as
 * animações mexem só em transform/opacity e param com "reduzir movimento".
 */
export function FundoCadastro() {
  return (
    <div className="fundo-cadastro" aria-hidden="true">
      <span className="fundo-cadastro__luz fundo-cadastro__luz--form" />
      <span className="fundo-cadastro__feixe" />
    </div>
  );
}
