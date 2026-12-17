import { CATEGORIAS_DESPESA_PADRAO } from "@partilhado/constants/categorias";
import { sugerirCategoriaAtalho } from "./categoriaDoAtalho";

describe("sugerirCategoriaAtalho", () => {
  test("aprende com o histórico da pessoa e prefere a escolha mais recente em caso de empate", () => {
    const historico = [
      { descricao: "Padaria São Bento", categoria: "Outros", data: "2026-07-01" },
      { descricao: "Padaria São Bento", categoria: "Compras", data: "2026-07-02" },
      { descricao: "Padaria São Bento", categoria: "Alimentação", data: "2026-07-10" },
    ];
    expect(
      sugerirCategoriaAtalho("PADARIA SAO BENTO", CATEGORIAS_DESPESA_PADRAO, historico),
    ).toEqual({
      categoria: "Alimentação",
      reconhecida: true,
    });
  });

  test("um registo antigo em «Outros» não impede que as regras classifiquem a próxima compra", () => {
    const historico = [{ descricao: "Continente", categoria: "Outros", data: "2026-07-01" }];
    expect(sugerirCategoriaAtalho("Continente", CATEGORIAS_DESPESA_PADRAO, historico)).toEqual({
      categoria: "Alimentação",
      reconhecida: true,
    });
  });

  test("mapeia regras de mercado, restaurante e posto para as categorias padrão da conta", () => {
    expect(sugerirCategoriaAtalho("Continente Bom Dia", CATEGORIAS_DESPESA_PADRAO)).toEqual({
      categoria: "Alimentação",
      reconhecida: true,
    });
    expect(sugerirCategoriaAtalho("Galp Energia", CATEGORIAS_DESPESA_PADRAO)).toEqual({
      categoria: "Transporte",
      reconhecida: true,
    });
    expect(sugerirCategoriaAtalho("Farmácia Central", CATEGORIAS_DESPESA_PADRAO)).toEqual({
      categoria: "Saúde",
      reconhecida: true,
    });
  });

  test("usa a categoria exata quando a pessoa a criou na conta", () => {
    const personalizadas = [...CATEGORIAS_DESPESA_PADRAO, "Mercado", "Restaurante"];
    expect(sugerirCategoriaAtalho("Pingo Doce", personalizadas)).toEqual({
      categoria: "Mercado",
      reconhecida: true,
    });
    expect(sugerirCategoriaAtalho("McDonalds", personalizadas)).toEqual({
      categoria: "Restaurante",
      reconhecida: true,
    });
  });

  test("comerciante desconhecido cai em «Outros» com reconhecida=false", () => {
    expect(sugerirCategoriaAtalho(" Atelier XPTO 42 ", CATEGORIAS_DESPESA_PADRAO)).toEqual({
      categoria: "Outros",
      reconhecida: false,
    });
  });
});
