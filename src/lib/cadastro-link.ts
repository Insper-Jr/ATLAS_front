import { apiFetch } from "@/lib/api";

/** O link do formulário público de cadastro de membros. Quem se cadastra
 *  por ele entra sempre como consultor: não há escolha de posição. */
export interface LinkCadastro {
  id: number;
  token: string;
  abre_em: string;
  fecha_em: string;
  /** Nulo segue as datas; "aberto" e "fechado" forçam, como no lote de desempenho. */
  override_manual: "aberto" | "fechado" | null;
  aberto: boolean;
  cadastros: number;
  criado_em: string;
}

export interface LinkCadastroPayload {
  abre_em: string;
  fecha_em: string;
}

/** O endereço que a diretoria copia e manda para quem vai se cadastrar. */
export function enderecoDoLink(token: string): string {
  return `${window.location.origin}/cadastro/${token}`;
}

/** O link vivo, ou nulo se não há nenhum. */
export function getLinkCadastro(token: string) {
  return apiFetch<{ link: LinkCadastro | null }>("/cadastro-link", { token });
}

export function criarLinkCadastro(dados: LinkCadastroPayload, token: string) {
  return apiFetch<LinkCadastro>("/cadastro-link", {
    aviso: "Link de cadastro gerado", method: "POST", token, body: JSON.stringify(dados),
  });
}

export function atualizarLinkCadastro(id: number, dados: LinkCadastroPayload, token: string) {
  return apiFetch<LinkCadastro>(`/cadastro-link/${id}`, {
    aviso: "Formulário de cadastro salvo", method: "PUT", token, body: JSON.stringify(dados),
  });
}

export function abrirLinkCadastro(id: number, token: string) {
  return apiFetch<LinkCadastro>(`/cadastro-link/${id}/abrir`, { aviso: "Formulário aberto", method: "POST", token });
}

export function fecharLinkCadastro(id: number, token: string) {
  return apiFetch<LinkCadastro>(`/cadastro-link/${id}/fechar`, { aviso: "Formulário fechado", method: "POST", token });
}

export function seguirDatasLinkCadastro(id: number, token: string) {
  return apiFetch<LinkCadastro>(`/cadastro-link/${id}/seguir-datas`, {
    aviso: "Formulário voltou a seguir as datas", method: "POST", token,
  });
}

/** Encerra de vez: o endereço para de funcionar. */
export function encerrarLinkCadastro(id: number, token: string) {
  return apiFetch(`/cadastro-link/${id}`, { aviso: "Link encerrado", method: "DELETE", token });
}

/* ------------------------------------------------------------------ */
/* Lado público: sem token de sessão, a chave é o token do link.       */

export interface FormularioPublico {
  aberto: boolean;
  abre_em: string;
  fecha_em: string;
  /** As opções só vêm com o formulário aberto. */
  frentes?: { id: number; nome: string }[];
  nucleos?: { id: number; nome: string }[];
}

export interface CadastroPublicoPayload {
  nome: string;
  email: string;
  semestre_graduacao: number;
  frente_ids: number[];
  nucleo_ids: number[];
}

export function getFormularioPublico(tokenDoLink: string) {
  return apiFetch<FormularioPublico>(`/cadastro-publico/${encodeURIComponent(tokenDoLink)}`);
}

export function enviarCadastroPublico(tokenDoLink: string, dados: CadastroPublicoPayload) {
  return apiFetch<{ nome: string; email: string; email_enviado: boolean }>(
    `/cadastro-publico/${encodeURIComponent(tokenDoLink)}`,
    { method: "POST", body: JSON.stringify(dados) },
  );
}
