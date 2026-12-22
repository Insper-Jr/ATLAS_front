import { useCallback, useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { ConfirmarModal } from "@/components/ConfirmarModal";
import { useAuth } from "@/context/AuthContext";
import { getEscopos } from "@/lib/escopos";
import { getFrentes } from "@/lib/frentes";
import { getPosicoesPermissoes } from "@/lib/posicoes-permissoes";
import { formatarData, formatarDataHora, getProjetos } from "@/lib/projetos";
import { getUsuarios } from "@/lib/usuarios";
import {
  agendarVirada,
  atualizarVirada,
  cancelarVirada,
  definirMenuDaVirada,
  desagendarVirada,
  encerrarTransicao,
  getVirada,
  iniciarVirada,
  type DadosVirada,
  type EstadoVirada,
  type GestaoNovaPayload,
  type PassoMarcavel,
  type Virada,
} from "@/lib/virada-gestao";
import { TabBar, TabBotao } from "@/pages/Config.styled";
import {
  ErrorText,
  PageBadge,
  PageButton,
  PageCard,
  PageCardContent,
  PageCardHeader,
  PageCardTitle,
  PageHeader,
  PageHeaderText,
  PageLoadingBlock,
  PageStack,
  PageStats,
  PageSubtitle,
  PageTitle,
} from "@/styles/page.styled";
import type { Escopo, Frente } from "@/types/banca";
import type { PosicaoPermissao, UsuarioResumo } from "@/types/auth";
import type { ProjetoResumo } from "@/types/projeto";
import { DIRETORIA } from "@/utils/permissoes";
import {
  PassoCalendarios,
  PassoCatalogo,
  PassoConfiguracoes,
  PassoGestaoNova,
  PassoIdentidade,
  PassoPessoas,
  PassoProjetos,
  PassoResumo,
} from "./Passos";
import { Linha, PassoNumero, Pilha, Rodape, Texto } from "./ViradaGestao.styled";

const PASSOS = [
  "Gestão nova",
  "Calendários base",
  "Pessoas",
  "Identidade",
  "Frentes e escopos",
  "Projetos",
  "Configurações",
  "Resumo",
];

/** O passo de cada posição que a diretoria marca à mão como concluído. */
const MARCAVEL: Partial<Record<number, PassoMarcavel>> = {
  3: "pessoas",
  4: "identidade",
  5: "catalogo",
  6: "projetos",
  7: "configuracoes",
};

/**
 * O progresso salvo no rascunho. Gestão nova, calendários e resumo se
 * resolvem sozinhos (rascunho criado, calendários enviados, virada
 * agendada); os demais dependem de alguém marcar.
 */
function passoConcluido(virada: Virada, numero: number) {
  if (numero === 1) return true;
  if (numero === 2) return virada.calendarios.filter((c) => c.obrigatorio).every((c) => c.dias_no_destino > 0);
  if (numero === 8) return virada.status === "agendada";
  const chave = MARCAVEL[numero];
  return !!chave && (virada.dados.passos_concluidos ?? []).includes(chave);
}

interface Apoio {
  usuarios: UsuarioResumo[];
  cargos: PosicaoPermissao[];
  frentes: Frente[];
  escopos: Escopo[];
  projetos: ProjetoResumo[];
}

/**
 * O assistente de virada de gestão (2026-12-21).
 *
 * Um rascunho só, compartilhado por toda a diretoria: cada escolha é salva
 * na hora e nada vale até a data de início da gestão nova. O passo fica em
 * `?passo=`, para o link de volta de Calendários base cair no lugar certo.
 */
export function ViradaGestao() {
  const { token, usuario } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [estado, setEstado] = useState<EstadoVirada | null>(null);
  const [apoio, setApoio] = useState<Apoio | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState<"descartar" | "encerrar" | null>(null);

  const virada = estado?.virada ?? null;
  // Sem `?passo=`, quem volta ao rascunho cai no primeiro passo que falta.
  const retomar = virada ? (PASSOS.findIndex((_, i) => !passoConcluido(virada, i + 1)) + 1 || PASSOS.length) : 1;
  const pedido = Number(searchParams.get("passo")) || retomar;
  const passo = virada ? Math.min(Math.max(pedido, 1), PASSOS.length) : 1;

  const carregar = useCallback(async () => {
    if (!token) return;
    try {
      setEstado(await getVirada(token));
      setErro("");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar a virada");
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    getVirada(token)
      .then((resposta) => {
        if (vivo) setEstado(resposta);
      })
      .catch((err) => {
        if (vivo) setErro(err instanceof Error ? err.message : "Erro ao carregar a virada");
      });
    return () => {
      vivo = false;
    };
  }, [token]);

  // Quem volta de outra aba (Calendários base, Configurações) vê o rascunho
  // em dia sem precisar recarregar a página.
  useEffect(() => {
    window.addEventListener("focus", carregar);
    return () => window.removeEventListener("focus", carregar);
  }, [carregar]);

  useEffect(() => {
    if (!token) return;
    Promise.all([getUsuarios(token), getPosicoesPermissoes(token), getFrentes(token), getEscopos(token), getProjetos(token)])
      .then(([usuarios, cargos, frentes, escopos, projetos]) => setApoio({ usuarios, cargos, frentes, escopos, projetos }))
      .catch((err) => setErro(err instanceof Error ? err.message : "Erro ao carregar as listas"));
  }, [token]);

  if (usuario && !DIRETORIA.includes(usuario.posicao)) return <Navigate to="/projetos" replace />;
  if (!token || !estado) return erro ? <ErrorText>{erro}</ErrorText> : <PageLoadingBlock />;

  function irPara(numero: number) {
    setSearchParams({ passo: String(numero) }, { replace: true });
  }

  /** Roda uma chamada que devolve a virada e põe o resultado na tela. */
  async function executar(acao: () => Promise<unknown>, relancar = false) {
    setOcupado(true);
    try {
      await acao();
      await carregar();
      setErro("");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar");
      if (relancar) throw err;
    } finally {
      setOcupado(false);
    }
  }

  const tokenAtual = token;
  const salvar = (dados: DadosVirada) => executar(() => atualizarVirada({ dados }, tokenAtual));
  const marcarPasso = (chave: PassoMarcavel, feito: boolean) =>
    executar(() => atualizarVirada({ passos: { [chave]: feito } }, tokenAtual));
  const salvarGestao = (dados: Partial<GestaoNovaPayload>) => executar(() => atualizarVirada(dados, tokenAtual), true);
  const criar = (dados: GestaoNovaPayload) =>
    executar(async () => {
      await iniciarVirada(dados, tokenAtual);
      irPara(2);
    }, true);

  const { ativa, em_transicao: anterior } = estado;

  return (
    <PageStack>
      <PageHeader>
        <PageHeaderText>
          <PageTitle>Virada de gestão</PageTitle>
          <PageSubtitle>
            {virada
              ? `Rascunho da passagem da ${virada.origem.nome} para a ${virada.destino.nome}. Nada é aplicado até o início da gestão nova.`
              : "Prepare a próxima gestão com antecedência. Quem é diretor hoje pode abrir e preencher o rascunho."}
          </PageSubtitle>
        </PageHeaderText>
        {virada && (
          <PageStats>
            <PageBadge $tone={virada.status === "agendada" ? "success" : "muted"}>
              {virada.status === "agendada" ? "agendada" : "rascunho"}
            </PageBadge>
            <PageBadge>entra em {formatarData(virada.destino.inicio)}</PageBadge>
          </PageStats>
        )}
        {estado.virada_em_andamento && (
          <PageButton
            type="button"
            $variant="outline"
            disabled={ocupado}
            title="Vale para toda a diretoria. Escondida, a página continua em Configurações."
            onClick={() => executar(() => definirMenuDaVirada(!estado.virada_no_menu, tokenAtual))}
          >
            {estado.virada_no_menu ? "Esconder da barra lateral" : "Mostrar na barra lateral"}
          </PageButton>
        )}
      </PageHeader>

      {erro && <ErrorText>{erro}</ErrorText>}

      {anterior && ativa && (
        <PageCard>
          <PageCardHeader>
            <PageCardTitle>Transição em andamento</PageCardTitle>
            <PageBadge $tone="warning">gestões em transição</PageBadge>
          </PageCardHeader>
          <PageCardContent>
            <Pilha>
              <Texto>
                A <strong>{ativa.nome}</strong> já é a gestão ativa e a <strong>{anterior.nome}</strong> continua
                visível para todo mundo pelo seletor no topo das telas. Quando tudo estiver fechado na {anterior.nome},
                encerre a transição: ela é arquivada e o seletor some.
              </Texto>
              <Linha>
                <PageButton type="button" disabled={ocupado} onClick={() => setConfirmando("encerrar")}>
                  Encerrar transição e arquivar {anterior.nome}
                </PageButton>
              </Linha>
            </Pilha>
          </PageCardContent>
        </PageCard>
      )}

      {!anterior && (
        <>
          {virada && (
            <TabBar aria-label="Passos da virada">
              {PASSOS.map((rotulo, indice) => {
                const numero = indice + 1;
                return (
                  <TabBotao
                    key={rotulo}
                    type="button"
                    className={numero === passo ? "active" : undefined}
                    aria-current={numero === passo ? "step" : undefined}
                    onClick={() => irPara(numero)}
                  >
                    <PassoNumero
                      $estado={numero === passo ? "atual" : passoConcluido(virada, numero) ? "feito" : "pendente"}
                      title={passoConcluido(virada, numero) ? "Concluído" : "Em aberto"}
                    >
                      {numero}
                    </PassoNumero>
                    {rotulo}
                  </TabBotao>
                );
              })}
            </TabBar>
          )}

          {passo === 1 && (
            <PassoGestaoNova
              key={virada?.id ?? "nova"}
              virada={virada}
              numeroSugerido={ativa?.numero_gestao ? ativa.numero_gestao + 1 : null}
              nomeDaAtual={ativa?.nome ?? null}
              fimDaAtual={ativa?.fim ?? null}
              onCriar={criar}
              onSalvar={salvarGestao}
            />
          )}
          {virada && passo === 2 && (
            <PassoCalendarios
              virada={virada}
              onRenomear={(frenteId, de, para) =>
                executar(() => atualizarVirada({ calendario_renomeado: { frente_id: frenteId, de, para } }, tokenAtual))
              }
            />
          )}
          {virada && passo > 2 && passo < 8 && !apoio && <PageLoadingBlock />}
          {virada && apoio && passo === 3 && (
            <PassoPessoas virada={virada} salvar={salvar} usuarios={apoio.usuarios} cargos={apoio.cargos} />
          )}
          {virada && passo === 4 && apoio && <PassoIdentidade virada={virada} salvar={salvar} token={token} />}
          {virada && apoio && passo === 5 && (
            <PassoCatalogo virada={virada} salvar={salvar} frentes={apoio.frentes} escopos={apoio.escopos} />
          )}
          {virada && apoio && passo === 6 && <PassoProjetos virada={virada} salvar={salvar} projetos={apoio.projetos} />}
          {virada && apoio && passo === 7 && <PassoConfiguracoes virada={virada} salvar={salvar} />}
          {virada && passo === 8 && (
            <PassoResumo
              virada={virada}
              ocupado={ocupado}
              onAgendar={() => executar(() => agendarVirada(tokenAtual))}
              onDesagendar={() => executar(() => desagendarVirada(tokenAtual))}
              onDescartar={() => setConfirmando("descartar")}
            />
          )}

          {virada && (
            <Rodape>
              <Texto>
                Passo {passo} de {PASSOS.length} · {PASSOS.filter((_, i) => passoConcluido(virada, i + 1)).length}{" "}
                concluídos · {ocupado ? "salvando…" : "rascunho salvo"}, última alteração em{" "}
                {formatarDataHora(virada.atualizado_em)}
                {virada.atualizado_por_nome ? ` por ${virada.atualizado_por_nome}` : ""}. Pode sair e continuar depois.
              </Texto>
              <Linha>
                {MARCAVEL[passo] && (
                  <PageButton
                    type="button"
                    $variant="outline"
                    disabled={ocupado}
                    onClick={() => marcarPasso(MARCAVEL[passo]!, !passoConcluido(virada, passo))}
                  >
                    {passoConcluido(virada, passo) ? "Reabrir passo" : "Marcar passo como concluído"}
                  </PageButton>
                )}
                <PageButton type="button" $variant="outline" disabled={passo === 1} onClick={() => irPara(passo - 1)}>
                  Voltar
                </PageButton>
                {passo < PASSOS.length && (
                  <PageButton type="button" onClick={() => irPara(passo + 1)}>
                    Continuar
                  </PageButton>
                )}
              </Linha>
            </Rodape>
          )}
        </>
      )}

      {confirmando === "descartar" && virada && (
        <ConfirmarModal
          titulo="Descartar rascunho"
          mensagem={`Descartar a virada para a ${virada.destino.nome}? As escolhas feitas e os calendários já subidos para ela são apagados. A ${virada.origem.nome} não muda.`}
          rotuloConfirmar="Descartar"
          onCancelar={() => setConfirmando(null)}
          onConfirmar={async () => {
            await executar(() => cancelarVirada(tokenAtual));
            setConfirmando(null);
            irPara(1);
          }}
        />
      )}

      {confirmando === "encerrar" && anterior && (
        <ConfirmarModal
          titulo="Encerrar transição"
          mensagem={`Arquivar a ${anterior.nome}? A partir daqui só a ${ativa?.nome ?? "gestão nova"} aparece para todo mundo. Nada é apagado: a ${anterior.nome} continua nos históricos.`}
          rotuloConfirmar="Encerrar transição"
          onCancelar={() => setConfirmando(null)}
          onConfirmar={async () => {
            await executar(() => encerrarTransicao(tokenAtual));
            setConfirmando(null);
          }}
        />
      )}
    </PageStack>
  );
}
