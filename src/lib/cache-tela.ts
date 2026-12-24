import { gestaoVisualizada } from "@/lib/gestao-visualizada";

/**
 * A última resposta de uma tela, guardada em memória para a próxima visita
 * abrir direto no conteúdo (2026-12-22).
 *
 * Trocar de aba desmonta a tela, e ao voltar ela buscava tudo de novo antes
 * de mostrar qualquer coisa: o bloco de carregamento ficava na frente pelo
 * tempo do backend, a cada ida e volta. Com a foto guardada, a tela abre com
 * o que tinha da última vez e a busca de sempre roda por baixo e troca os
 * dados quando chega. É a mesma ideia do usuário em cache do `AuthContext`.
 *
 * Só em memória: some no recarregar da página e no "Sair", e nunca vai para
 * o `localStorage`. A chave leva o usuário e a gestão em visualização, para
 * a foto de uma conta ou de uma gestão não aparecer na outra.
 */
const fotos = new Map<string, unknown>();

function chave(tela: string, usuarioId: number | undefined): string {
  return `${usuarioId ?? "anon"}:${gestaoVisualizada() ?? "ativa"}:${tela}`;
}

export function lerCacheTela<T>(tela: string, usuarioId: number | undefined): T | undefined {
  return fotos.get(chave(tela, usuarioId)) as T | undefined;
}

export function guardarCacheTela<T>(tela: string, usuarioId: number | undefined, dados: T): void {
  fotos.set(chave(tela, usuarioId), dados);
}

export function limparCacheTela(): void {
  fotos.clear();
}
