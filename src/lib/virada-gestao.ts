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
  /** Com `renomeado_para`, são os dias do calendário de nome novo. */
  dias_no_destino: number;
  /** O nome com que este calendário segue na gestão nova, quando mudou. */
  renomeado_para: string | null;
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
  /** Há rascunho, virada agendada ou transição aberta. */
  virada_em_andamento: boolean;
  /** O item "Virada de gestão" aparece na barra lateral da diretoria: há
   *  virada em andamento e ninguém escolheu esconder. */
  virada_no_menu: boolean;
}

/** Avisa o menu de que uma virada começou ou terminou, para o item
 *  "Virada de gestão" aparecer ou sumir sem recarregar a página. */
export const EVENTO_VIRADA_MUDOU = "atlas:virada-mudou";

function avisarQueMudou<T>(resposta: T): T {
  window.dispatchEvent(new Event(EVENTO_VIRADA_MUDOU));
  return resposta;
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
  }).then(avisarQueMudou);
}

/** Salva um pedaço do rascunho. Sem aviso: é chamada a cada escolha. */
export function atualizarVirada(
  dados: Partial<Omit<GestaoNovaPayload, "numero_gestao">> & { numero_gestao?: number | null;
    dados?: Omit<DadosVirada, "passos_concluidos">;
    passos?: Partial<Record<PassoMarcavel, boolean>>;
    /** `para` nulo desfaz. */
    calendario_renomeado?: { frente_id: number; de: string; para: string | null };
  },
  token: string,
) {
  return apiFetch<Virada>("/virada-gestao", { method: "PATCH", token, body: JSON.stringify(dados) });
}

export function agendarVirada(token: string) {
  // Com a data de início já vencida, agendar aplica na hora e abre a transição.
  return apiFetch<Virada>("/virada-gestao/agendar", { aviso: "Virada agendada", method: "POST", token }).then(
    avisarQueMudou,
  );
}

export function desagendarVirada(token: string) {
  return apiFetch<Virada>("/virada-gestao/desagendar", { aviso: "Virada voltou para rascunho", method: "POST", token });
}

export function cancelarVirada(token: string) {
  return apiFetch<void>("/virada-gestao", { aviso: "Rascunho descartado", method: "DELETE", token }).then(
    avisarQueMudou,
  );
}

/** Mostra ou esconde o item da barra lateral, para toda a diretoria. */
export function definirMenuDaVirada(mostrar: boolean, token: string) {
  return apiFetch<EstadoVirada>("/virada-gestao/menu", {
    aviso: mostrar ? "Virada de gestão de volta à barra lateral" : "Virada de gestão fora da barra lateral",
    method: "PUT",
    token,
    body: JSON.stringify({ mostrar }),
  }).then(avisarQueMudou);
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
  }).then(avisarQueMudou);
}
