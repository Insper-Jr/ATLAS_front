import { useEffect, useState } from "react";
import styled from "styled-components";
import { useAuth } from "@/context/AuthContext";
import { escolherGestaoVisualizada, gestaoVisualizada } from "@/lib/gestao-visualizada";
import { getEstadoGestao, type EstadoGestao } from "@/lib/virada-gestao";
import { PageBadge } from "@/styles/page.styled";
import { SegmentedButton, SegmentedGroup } from "@/styles/shared.styled";
import { theme } from "@/styles/theme";

const Faixa = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${theme.spacing.sm} ${theme.spacing.md};
  margin-bottom: ${theme.spacing.md};
  padding: ${theme.spacing.sm} ${theme.spacing.md};
  border: 1px solid ${theme.colors.border};
  border-radius: ${theme.borderRadius.xl};
  background: ${theme.colors.card};
  box-shadow: ${theme.shadows.sm};
`;

const Texto = styled.span`
  font-size: ${theme.fontSize.sm};
  color: ${theme.colors.mutedForeground};
`;

/**
 * O seletor de gestão do período de transição (2026-12-21).
 *
 * Só aparece enquanto a gestão anterior está em transição: fora disso a
 * plataforma tem uma gestão só e não há o que escolher. Trocar recarrega a
 * página, porque toda tela já buscou os dados da gestão que estava valendo.
 */
export function FaixaGestao() {
  const { token } = useAuth();
  const [estado, setEstado] = useState<EstadoGestao | null>(null);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    getEstadoGestao(token)
      .then((resposta) => {
        if (!vivo) return;
        // Escolha guardada de uma transição que já acabou: volta para a ativa.
        if (!resposta.em_transicao && gestaoVisualizada() !== null) escolherGestaoVisualizada(null);
        setEstado(resposta);
      })
      .catch(() => {
        // A faixa é acessória: sem resposta, a tela segue na gestão ativa.
      });
    return () => {
      vivo = false;
    };
  }, [token]);

  if (!estado?.ativa || !estado.em_transicao) return null;

  const { ativa, em_transicao: anterior } = estado;
  const vendoAnterior = gestaoVisualizada() === String(anterior.id);

  function escolher(gestaoId: number | null) {
    escolherGestaoVisualizada(gestaoId);
    window.location.reload();
  }

  return (
    <Faixa>
      <PageBadge $tone="warning">gestões em transição</PageBadge>
      <SegmentedGroup role="group" aria-label="Gestão em visualização">
        <SegmentedButton type="button" $ativo={!vendoAnterior} aria-pressed={!vendoAnterior} onClick={() => escolher(null)}>
          {ativa.nome}
        </SegmentedButton>
        <SegmentedButton
          type="button"
          $ativo={vendoAnterior}
          aria-pressed={vendoAnterior}
          onClick={() => escolher(anterior.id)}
        >
          {anterior.nome}
        </SegmentedButton>
      </SegmentedGroup>
      <Texto>
        {vendoAnterior
          ? `Você está vendo a ${anterior.nome}: pontos, grades e calendários de como a gestão fechou.`
          : `Você está vendo a ${ativa.nome}. A ${anterior.nome} continua disponível até a diretoria encerrar a transição.`}
      </Texto>
    </Faixa>
  );
}
