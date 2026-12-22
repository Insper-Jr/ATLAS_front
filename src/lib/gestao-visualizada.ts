/**
 * Qual gestão a pessoa escolheu ver durante a transição (2026-12-21).
 *
 * Fica no navegador e vai em toda chamada no cabeçalho `X-Atlas-Gestao`
 * (ver `apiFetch`). O backend só respeita a escolha enquanto aquela gestão
 * está em transição; fora disso o cabeçalho é ignorado.
 */
export const CHAVE_GESTAO_VISUALIZADA = "atlas.gestao_visualizada";

export function gestaoVisualizada(): string | null {
  try {
    return localStorage.getItem(CHAVE_GESTAO_VISUALIZADA);
  } catch {
    return null;
  }
}

/** `null` volta para a gestão ativa. */
export function escolherGestaoVisualizada(gestaoId: number | null) {
  try {
    if (gestaoId === null) localStorage.removeItem(CHAVE_GESTAO_VISUALIZADA);
    else localStorage.setItem(CHAVE_GESTAO_VISUALIZADA, String(gestaoId));
  } catch {
    // Sem armazenamento local a escolha não persiste; a tela segue na ativa.
  }
}
