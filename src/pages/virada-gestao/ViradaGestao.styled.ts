import styled from "styled-components";
import { theme } from "@/styles/theme";

export const PassoNumero = styled.span<{ $estado: "atual" | "feito" | "pendente" }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  margin-right: 0.5rem;
  border-radius: ${theme.borderRadius.full};
  font-size: ${theme.fontSize.xs};
  background: ${({ $estado }) =>
    $estado === "atual"
      ? theme.colors.primary
      : $estado === "feito"
        ? `color-mix(in srgb, ${theme.colors.success} 14%, var(--atlas-card))`
        : theme.colors.muted};
  color: ${({ $estado }) =>
    $estado === "atual"
      ? theme.colors.primaryForeground
      : $estado === "feito"
        ? theme.colors.success
        : theme.colors.mutedForeground};
`;

export const Colunas = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: ${theme.spacing.lg};

  > * {
    flex: 1 1 20rem;
    min-width: 0;
  }
`;

export const GradeCampos = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
  gap: ${theme.spacing.md};
`;

export const Pilha = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${theme.spacing.md};
`;

export const Linha = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${theme.spacing.sm};
`;

export const Texto = styled.p`
  margin: 0;
  font-size: ${theme.fontSize.sm};
  line-height: 1.5;
  color: ${theme.colors.mutedForeground};

  strong {
    color: ${theme.colors.foreground};
  }
`;

export const OpcaoModo = styled.button<{ $ativa: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: ${theme.spacing.md};
  border-radius: ${theme.borderRadius.lg};
  border: 1px solid ${({ $ativa }) => ($ativa ? theme.colors.primary : theme.colors.border)};
  box-shadow: ${({ $ativa }) =>
    $ativa ? `0 0 0 3px color-mix(in srgb, ${theme.colors.ring} 18%, transparent)` : "none"};
  background: ${theme.colors.background};
  font: inherit;
  text-align: left;
  color: ${theme.colors.foreground};
  cursor: pointer;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

export const OpcaoTitulo = styled.span`
  font-size: ${theme.fontSize.sm};
  font-weight: ${theme.fontWeight.medium};
`;

export const OpcaoTexto = styled.span`
  font-size: ${theme.fontSize.xs};
  line-height: 1.4;
  color: ${theme.colors.mutedForeground};
`;

export const Rodape = styled.footer`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${theme.spacing.md};
`;

export const ListaSimples = styled.ul`
  margin: 0;
  padding-left: 1.125rem;
  font-size: ${theme.fontSize.sm};
  line-height: 1.6;
  color: ${theme.colors.foreground};
`;

export const CelulaLarga = styled.div`
  min-width: 11rem;
`;
