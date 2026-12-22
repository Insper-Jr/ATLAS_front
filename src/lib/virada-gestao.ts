import { apiFetch } from "@/lib/api";
import { CHAVE_GESTAO_VISUALIZADA } from "@/lib/gestao-visualizada";

/**
 * Virada de gestão assistida (2026-12-21): espelha `routers/virada_gestao.py`.
 *
 * A diretoria prepara a próxima gestão num rascunho e nada vale até a data
 * de início dela. O rascunho guarda só o que foge do padrão ("continua",
 * "manter", "segue"): quem não aparece em `dados` fica como está.
 */

export type StatusGestao = "ativa" | "arquivada" | "agendada" | "transicao";

export interface Gestao {
  id: number;
  nome: string;
  numero_gestao: number | null;
  inicio: string;
  fim: string;
  status: StatusGestao;
}

export type ModoVirada = "transicao" | "direto";
export type AcaoPessoa = "continua" | "muda" | "sai";
export type AcaoCatalogo = "manter" | "desativar";
export type AcaoProjeto = "segue" | "finalizar" | "arquivar";
export type SituacaoConfiguracao = "a_rever" | "mantida" | "alterada";

export interface EscolhaPessoa {
  acao: AcaoPessoa;
  cargos?: string[];
}

export interface DadosVirada {
  pessoas?: Record<string, EscolhaPessoa>;
  frentes?: Record<string, AcaoCatalogo>;
  escopos?: Record<string, AcaoCatalogo>;
  projetos?: Record<string, AcaoProjeto>;
  configuracoes?: Record<string, SituacaoConfiguracao>;
  identidade?: Record<string, string | null> | null;
  /** Passos que a diretoria marcou como concluídos. Só indica progresso. */
  passos_concluidos?: PassoMarcavel[];
}

export type PassoMarcavel = "pessoas" | "identidade" | "catalogo" | "projetos" | "configuracoes";

export interface CalendarioDaVirada {
  frente_id: number | null;
  frente_nome: string | null;
  variante: string | null;
  dias_na_origem: number;
  dias_no_destino: number;
  obrigatorio: boolean;
}

export interface Virada {
  id: number;
  status: "rascunho" | "agendada" | "aplicada" | "cancelada";
  modo: ModoVirada;
  origem: Gestao;
  destino: Gestao;
  dados: DadosVirada;
  calendarios: CalendarioDaVirada[];
  /** O que impede agendar. Vazio libera o botão. */
  pendencias: { chave: string; texto: string }[];
  resumo: {
    pessoas: { ativos: number; mudam: number; saem: number; continuam: number };
    projetos: { abertos: number; finalizam: number; arquivam: number; seguem: number };
    frentes_desativadas: number;
    escopos_desativados: number;
    identidade_alterada: boolean;
    /** Quantos vínculos pessoa x núcleo existem hoje: todos saem na virada. */
    vinculos_de_nucleo: number;
    configuracoes: { mantidas: number; alteradas: number };
  };
  resultado: { feitos: string[]; recusas: string[] } | null;
  atualizado_em: string;
  atualizado_por_nome: string | null;
  aplicada_em: string | null;
}

export interface EstadoGestao {
  ativa: Gestao | null;
  /** A gestão anterior, enquanto as duas ficam visíveis. */
  em_transicao: Gestao | null;
}

export interface EstadoVirada extends EstadoGestao {
  virada: Virada | null;
}

export interface GestaoNovaPayload {
  nome: string;
  inicio: string;
  fim: string;
  numero_gestao: number | null;
  modo: ModoVirada;
}

export function getEstadoGestao(token: string) {
  return apiFetch<EstadoGestao>("/gestao/estado", { token });
}

export function getVirada(token: string) {
  return apiFetch<EstadoVirada>("/virada-gestao", { token });
}

export function iniciarVirada(dados: GestaoNovaPayload, token: string) {
  return apiFetch<Virada>("/virada-gestao", {
    aviso: "Rascunho da virada criado",
    method: "POST",
    token,
    body: JSON.stringify(dados),
  });
}

/** Salva um pedaço do rascunho. Sem aviso: é chamada a cada escolha. */
export function atualizarVirada(
  dados: Partial<Omit<GestaoNovaPayload, "numero_gestao">> & { numero_gestao?: number | null;
    dados?: Omit<DadosVirada, "passos_concluidos">;
    passos?: Partial<Record<PassoMarcavel, boolean>>;
  },
  token: string,
) {
  return apiFetch<Virada>("/virada-gestao", { method: "PATCH", token, body: JSON.stringify(dados) });
}

export function agendarVirada(token: string) {
  return apiFetch<Virada>("/virada-gestao/agendar", { aviso: "Virada agendada", method: "POST", token });
}

export function desagendarVirada(token: string) {
  return apiFetch<Virada>("/virada-gestao/desagendar", { aviso: "Virada voltou para rascunho", method: "POST", token });
}

export function cancelarVirada(token: string) {
  return apiFetch<void>("/virada-gestao", { aviso: "Rascunho descartado", method: "DELETE", token });
}

export function encerrarTransicao(token: string) {
  // Quem estava vendo a gestão anterior volta para a nova.
  try {
    localStorage.removeItem(CHAVE_GESTAO_VISUALIZADA);
  } catch {
    // Sem armazenamento local não há escolha guardada para limpar.
  }
  return apiFetch<EstadoGestao>("/virada-gestao/encerrar-transicao", {
    aviso: "Transição encerrada",
    method: "POST",
    token,
  });
}
