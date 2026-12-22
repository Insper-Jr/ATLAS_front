import styled from "styled-components";
import { theme } from "@/styles/theme";

/** Texto de explicação, menor e mais claro que o conteúdo do formulário. */
export const TextoDeApoio = styled.p`
  margin: 0;
  font-size: ${theme.fontSize.xs};
  line-height: 1.5;
  color: ${theme.colors.mutedForeground};
`;

/** Data e hora de abertura e de fechamento, lado a lado quando cabe. */
export const LinhaDeDatas = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
  gap: ${theme.spacing.md};
`;

/** O endereço do link: quebra em qualquer ponto para caber no modal e
 *  seleciona inteiro com um clique, para quem prefere copiar à mão. */
export const LinkValor = styled.code`
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: ${theme.fontSize.xs};
  color: ${theme.colors.foreground};
  overflow-wrap: anywhere;
  user-select: all;
`;

/* Página pública */

export const CadastroTitulo = styled.h1`
  margin: 0;
  font-size: ${theme.fontSize["2xl"]};
  font-weight: ${theme.fontWeight.bold};
  letter-spacing: -0.01em;
  color: ${theme.colors.foreground};
`;

export const CadastroOpcoes = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${theme.spacing.sm} ${theme.spacing.md};
`;

export const CadastroOpcao = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-size: ${theme.fontSize.sm};
  color: ${theme.colors.foreground};
  cursor: pointer;
`;

export const CadastroSelect = styled.select`
  height: 2.5rem;
  width: 100%;
  padding: 0 0.75rem;
  border-radius: ${theme.borderRadius.md};
  border: 1px solid ${theme.colors.input};
  background: ${theme.colors.background};
  color: ${theme.colors.foreground};
  font-size: ${theme.fontSize.sm};

  &:focus-visible {
    outline: 2px solid ${theme.colors.ring};
    outline-offset: 1px;
  }
`;
