import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRightLeft, Plus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  createSemestre,
  getSemestres,
  updateSemestre,
  type Semestre,
} from "@/lib/calendario-academico";
import { formatarData } from "@/lib/projetos";
import { getVirada, type EstadoVirada } from "@/lib/virada-gestao";
import { DIRETORIA } from "@/utils/permissoes";
import { NovoSemestreModal } from "../NovoSemestreModal";
import {
  PageCard,
  PageCardHeader,
  PageCardTitle,
  PageCardContent,
  PageBadge,
  PageButtonSm,
  EmptyText,
  ErrorText,
} from "@/styles/page.styled";
import { FieldInput } from "@/pages/Bancas.styled";

/**
 * A gestão semestral, de onde vem o semestre que Calendários base,
 * Bancas e Avaliação de Desempenho todos assumem que já existe.
 *
 * Desde 2026-12-21 trocar de gestão não é mais um botão daqui: quem prepara
 * a próxima é o assistente de virada (`/virada-gestao`), que cadastra a
 * gestão nova com antecedência e aplica tudo na data. Este card mostra a
 * gestão ativa, em que pé está a virada e leva até lá. O "Novo semestre"
 * direto só sobra para a primeira gestão da plataforma, quando ainda não há
 * de onde virar.
 */
export function GestaoSemestralCard() {
  const { token, usuario } = useAuth();
  const [semestre, setSemestre] = useState<Semestre | null>(null);
  const [virada, setVirada] = useState<EstadoVirada | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [criando, setCriando] = useState(false);
  const [editandoNumero, setEditandoNumero] = useState(false);
  const [numero, setNumero] = useState("");

  const conduzVirada = !!usuario && DIRETORIA.includes(usuario.posicao);

  async function buscar() {
    if (!token) return;
    try {
      const semestres = await getSemestres(token);
      setSemestre(semestres.find((s) => s.status === "ativa") ?? null);
      setErro("");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    buscar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!token || !conduzVirada) return;
    getVirada(token)
      .then(setVirada)
      .catch(() => {
        // O estado da virada é acessório aqui: sem ele o card mostra só a gestão.
      });
  }, [token, conduzVirada]);

  // O número da gestão (2026-10-29): 2026.2 é a 51ª, e a próxima nasce com
  // o maior + 1. Aqui dá pra corrigir o da gestão atual.
  async function salvarNumero() {
    if (!token || !semestre) return;
    const valor = numero.trim() ? Number(numero) : null;
    if (valor !== null && (!Number.isInteger(valor) || valor < 1)) {
      setErro("O número da gestão precisa ser inteiro e positivo.");
      return;
    }
    await updateSemestre(semestre.id, { numero_gestao: valor }, token);
    setEditandoNumero(false);
    await buscar();
  }

  async function criar(dados: { nome: string; inicio: string; fim: string; numero_gestao: number | null }) {
    if (!token) return;
    await createSemestre(dados, token);
    setCriando(false);
    await buscar();
  }

  const aberta = virada?.virada ?? null;
  const anterior = virada?.em_transicao ?? null;

  return (
    <PageCard>
      <PageCardHeader style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <PageCardTitle>Gestão semestral</PageCardTitle>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
          {semestre && <PageBadge $tone="success">gestão ativa</PageBadge>}
          {anterior && <PageBadge $tone="warning">em transição com a {anterior.nome}</PageBadge>}
          {aberta && (
            <PageBadge $tone={aberta.status === "agendada" ? "success" : "muted"}>
              {aberta.status === "agendada"
                ? `virada agendada para ${formatarData(aberta.destino.inicio)}`
                : "virada em rascunho"}
            </PageBadge>
          )}
          {semestre && conduzVirada && (
            <PageButtonSm as={Link} to="/virada-gestao" style={{ textDecoration: "none" }}>
              <ArrowRightLeft size={14} />
              {anterior ? "Encerrar transição" : aberta ? "Continuar a virada" : "Preparar virada de gestão"}
            </PageButtonSm>
          )}
          {!carregando && !semestre && (
            <PageButtonSm type="button" onClick={() => setCriando(true)}>
              <Plus size={14} />
              Novo semestre
            </PageButtonSm>
          )}
        </div>
      </PageCardHeader>
      <PageCardContent>
        {erro && <ErrorText>{erro}</ErrorText>}
        {carregando ? (
          <EmptyText>Carregando...</EmptyText>
        ) : semestre ? (
          <>
            <EmptyText>
              <strong>{semestre.nome}</strong>
              {semestre.numero_gestao ? ` · ${semestre.numero_gestao}ª gestão` : " · gestão sem número"} ·{" "}
              {formatarData(semestre.inicio)} a {formatarData(semestre.fim)}. É o semestre que Calendários base, Bancas
              e Avaliação de Desempenho usam por padrão.
            </EmptyText>
            <EmptyText style={{ marginTop: "0.5rem" }}>
              A troca de gestão é feita pela virada de gestão: a próxima é cadastrada com antecedência e entra sozinha
              na data de início, sem apagar nada da atual.
            </EmptyText>
            {editandoNumero ? (
              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginTop: "0.5rem" }}>
                <FieldInput
                  type="number"
                  min={1}
                  aria-label="Número da gestão"
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  style={{ width: "6rem" }}
                />
                <PageButtonSm type="button" onClick={salvarNumero}>
                  Salvar número
                </PageButtonSm>
                <PageButtonSm type="button" $variant="ghost" onClick={() => setEditandoNumero(false)}>
                  Cancelar
                </PageButtonSm>
              </div>
            ) : (
              <PageButtonSm
                type="button"
                $variant="ghost"
                style={{ marginTop: "0.5rem" }}
                onClick={() => {
                  setNumero(semestre.numero_gestao ? String(semestre.numero_gestao) : "");
                  setEditandoNumero(true);
                }}
              >
                {semestre.numero_gestao ? "Corrigir o número da gestão" : "Informar o número da gestão"}
              </PageButtonSm>
            )}
          </>
        ) : (
          <EmptyText>Nenhuma gestão ativa. Crie a primeira para liberar o resto da plataforma.</EmptyText>
        )}
      </PageCardContent>

      {criando && <NovoSemestreModal onCancelar={() => setCriando(false)} onSalvar={criar} numeroSugerido={null} />}
    </PageCard>
  );
}
