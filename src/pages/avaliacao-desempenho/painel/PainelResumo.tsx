import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "@/context/AuthContext";
import { tomDaNota } from "@/lib/avaliacoes";
import { getResumoDesempenho } from "@/lib/desempenho-resumo";
import { getFrentes } from "@/lib/frentes";
import { diaDoValor } from "@/lib/fuso";
import { formatarData } from "@/lib/projetos";
import { getUsuariosFrentes } from "@/lib/usuarios-frentes";
import { theme } from "@/styles/theme";
import {
  EmptyText,
  ErrorBlock,
  ErrorText,
  PageBadge,
  PageButton,
  PageButtonSm,
  PageCard,
  PageCardContent,
  PageCardHeader,
  PageCardTitle,
  PageLoadingBlock,
} from "@/styles/page.styled";
import { SegmentedButton, SegmentedGroup, TableScrollWrap } from "@/styles/shared.styled";
import { DataTable, FieldSelect, TableBody, TableCell, TableHead, TableHeadCell, TableRow } from "@/pages/Bancas.styled";
import { KpiCard, KpiGrid, KpiNota, KpiRotulo, KpiTexto, KpiValor } from "@/pages/monitoramento/Monitoramento.styled";
import { CaixaGrafico, Descricao, Filtros, GradeDois } from "@/pages/gestao-pessoas/GestaoPessoas.styled";
import { estatisticas, mesCurto } from "@/pages/gestao-pessoas/calculos";
import { numeroPt } from "@/pages/gestao-pessoas/csv";
import type { Frente } from "@/types/banca";
import type { UsuarioFrente } from "@/types/auth";
import type { DesempenhoPapel, DesempenhoResumo, DesempenhoResumoAvaliacao, DesempenhoTipo } from "@/types/desempenho";
import {
  BarraEmpilhada,
  BarraEmpilhadaParte,
  DetalheCriterioBarraFill,
  DetalheCriterioBarraTrilha,
  DetalheCriterioLabel,
  DetalheCriterioNumero,
  DetalheCriterioRow,
  DetalheCriteriosLista,
  PreenchimentoLinha,
  PreenchimentoLista,
  PreenchimentoNome,
  PreenchimentoNumero,
} from "./Painel.styled";

/** Com menos respostas que isto a média não aparece: um número só enganaria
 *  e, em grupo pequeno, deixaria adivinhar quem deu a nota. */
const MINIMO_PARA_MEDIA = 3;
const LOTES_VISIVEIS = 6;

const eixo = { stroke: theme.colors.mutedForeground, fontSize: 12, tickLine: false } as const;

const ROTULO_PAPEL: Record<DesempenhoPapel, string> = {
  consultor: "Consultor",
  coordenador: "Coordenador",
  escopo: "Escopo",
};

function corDaMedia(nota: number): string {
  const tom = tomDaNota(nota);
  return tom === "danger" ? theme.colors.destructive : tom === "warning" ? theme.colors.warning : theme.colors.success;
}

function media(valores: number[]): number {
  return valores.reduce((a, b) => a + b, 0) / valores.length;
}

function percentual(parte: number, total: number): string {
  return total ? `${Math.round((parte / total) * 100)}%` : "sem dado";
}

function SeloMedia({ notas }: { notas: number[] }) {
  if (notas.length === 0) return <PageBadge $tone="muted">sem nota</PageBadge>;
  if (notas.length < MINIMO_PARA_MEDIA) return <PageBadge $tone="muted">poucas respostas</PageBadge>;
  const m = media(notas);
  return <PageBadge $tone={tomDaNota(m)}>{numeroPt(m, 2)}</PageBadge>;
}

/**
 * Estatística geral das avaliações de desempenho: como estão as notas no
 * conjunto, sem abrir avaliação por avaliação (isso é a aba Avaliações) nem
 * pessoa por pessoa (aba Relatórios).
 *
 * A "média" daqui é sempre a da NOTA GERAL, o campo que o avaliador preenche
 * de 1 a 5. As notas dos critérios aparecem só no card próprio, e a Avaliação
 * do Escopo fica num bloco à parte: é opinião sobre o escopo, não sobre
 * alguém, e não pode entrar nos números de pessoas.
 */
export function PainelResumo() {
  const { token } = useAuth();
  const [dados, setDados] = useState<DesempenhoResumo | null>(null);
  const [frentes, setFrentes] = useState<Frente[]>([]);
  const [usuariosFrentes, setUsuariosFrentes] = useState<UsuarioFrente[]>([]);
  const [erro, setErro] = useState("");

  const [filtroLote, setFiltroLote] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<DesempenhoTipo | "">("");
  const [filtroPapel, setFiltroPapel] = useState<"consultor" | "coordenador" | "">("");
  const [filtroFrente, setFiltroFrente] = useState("");
  const [papelCriterio, setPapelCriterio] = useState<DesempenhoPapel>("consultor");
  const [todosOsLotes, setTodosOsLotes] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    Promise.all([getResumoDesempenho(token), getFrentes(token), getUsuariosFrentes(token)])
      .then(([r, f, uf]) => {
        if (!vivo) return;
        setErro("");
        setDados(r);
        setFrentes(f);
        setUsuariosFrentes(uf);
      })
      .catch((err) => vivo && setErro(err instanceof Error ? err.message : "Erro ao carregar o resumo"));
    return () => {
      vivo = false;
    };
  }, [token, tentativa]);

  const frentesPorUsuario = useMemo(() => {
    const mapa = new Map<number, Set<number>>();
    for (const uf of usuariosFrentes) {
      if (!mapa.has(uf.usuario_id)) mapa.set(uf.usuario_id, new Set());
      mapa.get(uf.usuario_id)!.add(uf.frente_id);
    }
    return mapa;
  }, [usuariosFrentes]);

  const calculo = useMemo(() => {
    if (!dados) return null;
    const lotePorId = new Map(dados.lotes.map((l) => [l.id, l]));
    const frenteId = filtroFrente ? Number(filtroFrente) : null;

    const passaTipo = (loteId: number) => !filtroTipo || lotePorId.get(loteId)?.tipo === filtroTipo;
    const passaLote = (loteId: number) => passaTipo(loteId) && (!filtroLote || loteId === Number(filtroLote));
    const naFrente = (usuarioId: number, f: number | null) => f === null || !!frentesPorUsuario.get(usuarioId)?.has(f);
    const passaPapel = (papel: DesempenhoPapel | null) => !filtroPapel || papel === filtroPapel;

    const dePessoas = dados.avaliacoes.filter((a) => !a.eh_escopo);
    const deEscopo = dados.avaliacoes.filter((a) => a.eh_escopo);

    // KPIs e distribuição: todos os filtros.
    const filtradas = dePessoas.filter(
      (a) => passaLote(a.lote_id) && passaPapel(a.papel) && naFrente(a.avaliado_id, frenteId),
    );
    const notas = filtradas.map((a) => a.nota_geral);
    const stats = estatisticas(notas);
    const abaixoDeTres = notas.filter((n) => n < 3).length;
    const distribuicao = [1, 2, 3, 4, 5].map((nota) => ({
      nota: `Nota ${nota}`,
      valor: nota,
      qtd: notas.filter((n) => n === nota).length,
    }));

    // Preenchimento: o que cada formulário pede. Sem filtro de papel entra
    // também a Avaliação do Escopo, que faz parte do mesmo formulário.
    const esperadasDoLote = (loteId: number) =>
      (lotePorId.get(loteId)?.esperadas ?? []).filter(
        (e) => (!filtroPapel || e.form_type === filtroPapel) && naFrente(e.avaliado_id, frenteId),
      );
    const lotesDoTipo = dados.lotes.filter((l) => passaTipo(l.id));
    const preenchimento = lotesDoTipo
      .map((l) => {
        const itens = esperadasDoLote(l.id);
        return { lote: l, total: itens.length, respondidas: itens.filter((e) => e.respondida).length };
      })
      .filter((p) => p.total > 0)
      .sort((a, b) => b.lote.data_fim.localeCompare(a.lote.data_fim));
    const noRecorte = preenchimento.filter((p) => !filtroLote || p.lote.id === Number(filtroLote));
    const esperadasTotal = noRecorte.reduce((t, p) => t + p.total, 0);
    const respondidasTotal = noRecorte.reduce((t, p) => t + p.respondidas, 0);

    // Evolução: por mês do prazo do formulário. Um formulário de finalização
    // tem poucas avaliações, e ponto por formulário viraria ruído.
    const porMes = new Map<string, number[]>();
    for (const a of dePessoas) {
      const lote = lotePorId.get(a.lote_id);
      if (!lote || !passaTipo(a.lote_id) || !passaPapel(a.papel) || !naFrente(a.avaliado_id, frenteId)) continue;
      const mes = `${diaDoValor(lote.data_fim).slice(0, 7)}-01`;
      porMes.set(mes, [...(porMes.get(mes) ?? []), a.nota_geral]);
    }
    const evolucao = [...porMes.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([mes, v]) => ({ mes: mesCurto(mes), media: Number(media(v).toFixed(2)), n: v.length }));

    // Critérios: do papel escolhido no card. No escopo a frente é a do
    // escopo avaliado; nas pessoas, a de quem foi avaliado.
    const doPapel = dados.avaliacoes.filter(
      (a) =>
        a.papel === papelCriterio &&
        passaLote(a.lote_id) &&
        (a.eh_escopo
          ? frenteId === null || a.escopo?.frente_id === frenteId
          : naFrente(a.avaliado_id, frenteId)),
    );
    const porCriterio = new Map<string, number[]>();
    for (const a of doPapel) {
      for (const n of a.notas) {
        const rotulo = n.label.trim();
        porCriterio.set(rotulo, [...(porCriterio.get(rotulo) ?? []), n.nota]);
      }
    }
    const criterios = [...porCriterio.entries()]
      .filter(([, v]) => v.length >= MINIMO_PARA_MEDIA)
      .map(([rotulo, v]) => ({ rotulo, media: media(v), n: v.length }))
      .sort((a, b) => a.media - b.media);

    // Por frente: ignora o filtro de frente, senão sobraria uma linha só.
    const base = dePessoas.filter((a) => passaLote(a.lote_id) && passaPapel(a.papel));
    const porFrente = frentes
      .map((f) => {
        const linhas = base.filter((a) => naFrente(a.avaliado_id, f.id));
        return {
          frente: f,
          pessoas: new Set(linhas.map((a) => a.avaliado_id)).size,
          notas: linhas.map((a) => a.nota_geral),
        };
      })
      .filter((l) => l.notas.length > 0 || l.frente.ativa);

    // Escopo: agrupado pelo catálogo (ou pelo nome, no escopo sem catálogo).
    const grupos = new Map<string, { nome: string; frenteId: number | null; notas: number[] }>();
    for (const a of deEscopo) {
      if (!passaLote(a.lote_id)) continue;
      if (frenteId !== null && a.escopo?.frente_id !== frenteId) continue;
      const chave = a.escopo ? String(a.escopo.escopo_id ?? `nome:${a.escopo.nome}`) : "sem";
      const grupo = grupos.get(chave) ?? {
        nome: a.escopo?.nome ?? "Escopo não identificado",
        frenteId: a.escopo?.frente_id ?? null,
        notas: [],
      };
      grupo.notas.push(a.nota_geral);
      grupos.set(chave, grupo);
    }
    const escopos = [...grupos.values()].sort(
      (a, b) =>
        Number(a.notas.length < MINIMO_PARA_MEDIA) - Number(b.notas.length < MINIMO_PARA_MEDIA) ||
        media(a.notas) - media(b.notas),
    );

    return {
      filtradas,
      stats,
      abaixoDeTres,
      distribuicao,
      preenchimento,
      esperadasTotal,
      respondidasTotal,
      evolucao,
      doPapel,
      criterios,
      porFrente,
      escopos,
    };
  }, [dados, frentes, frentesPorUsuario, filtroLote, filtroTipo, filtroPapel, filtroFrente, papelCriterio]);

  if (erro) {
    return (
      <ErrorBlock>
        <ErrorText>{erro}</ErrorText>
        <PageButton type="button" $variant="outline" onClick={() => setTentativa((t) => t + 1)}>
          Tentar de novo
        </PageButton>
      </ErrorBlock>
    );
  }
  if (!dados || !calculo) return <PageLoadingBlock />;

  const nomeDaFrente = (id: number | null) => frentes.find((f) => f.id === id)?.nome ?? "";
  const lotesNoSeletor = [...dados.lotes]
    .filter((l) => !filtroTipo || l.tipo === filtroTipo)
    .sort((a, b) => b.data_fim.localeCompare(a.data_fim));
  const { stats } = calculo;
  const semNotas = calculo.filtradas.length === 0;
  const pessoasAvaliadas = new Set(calculo.filtradas.map((a: DesempenhoResumoAvaliacao) => a.avaliado_id)).size;
  const lotesMostrados = todosOsLotes ? calculo.preenchimento : calculo.preenchimento.slice(0, LOTES_VISIVEIS);

  return (
    <>
      <PageCard>
        <PageCardContent>
          <Filtros style={{ marginBottom: 0 }}>
            <FieldSelect
              aria-label="Tipo"
              value={filtroTipo}
              onChange={(e) => {
                setFiltroTipo(e.target.value as DesempenhoTipo | "");
                setFiltroLote("");
              }}
            >
              <option value="">Todos os tipos</option>
              <option value="periodico">Periódica</option>
              <option value="finalizacao">Finalização</option>
            </FieldSelect>
            <FieldSelect aria-label="Formulário" value={filtroLote} onChange={(e) => setFiltroLote(e.target.value)}>
              <option value="">Todos os formulários</option>
              {lotesNoSeletor.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </FieldSelect>
            <FieldSelect
              aria-label="Papel do avaliado"
              value={filtroPapel}
              onChange={(e) => setFiltroPapel(e.target.value as "consultor" | "coordenador" | "")}
            >
              <option value="">Consultores e coordenadores</option>
              <option value="consultor">Consultores</option>
              <option value="coordenador">Coordenadores</option>
            </FieldSelect>
            <FieldSelect aria-label="Frente" value={filtroFrente} onChange={(e) => setFiltroFrente(e.target.value)}>
              <option value="">Todas as frentes</option>
              {frentes.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </FieldSelect>
          </Filtros>
        </PageCardContent>
      </PageCard>

      <KpiGrid>
        {[
          [semNotas ? "sem nota" : numeroPt(stats.media, 2), "Média da nota geral", "a nota geral que o avaliador dá, de 1 a 5"],
          [semNotas ? "sem nota" : numeroPt(stats.mediana, 1), "Mediana da nota geral", "metade das avaliações ficou acima"],
          [String(stats.n), "Avaliações", "respondidas, entre pessoas"],
          [String(pessoasAvaliadas), "Pessoas avaliadas", "com ao menos uma nota"],
          [
            percentual(calculo.respondidasTotal, calculo.esperadasTotal),
            "Preenchimento",
            `${calculo.respondidasTotal} de ${calculo.esperadasTotal} itens pedidos`,
          ],
          [percentual(calculo.abaixoDeTres, stats.n), "Notas abaixo de 3", `${calculo.abaixoDeTres} avaliações`],
        ].map(([valor, rotulo, nota]) => (
          <KpiCard key={rotulo}>
            <KpiTexto>
              <KpiValor>{valor}</KpiValor>
              <KpiRotulo>{rotulo}</KpiRotulo>
              <KpiNota>{nota}</KpiNota>
            </KpiTexto>
          </KpiCard>
        ))}
      </KpiGrid>

      <GradeDois>
        <PageCard>
          <PageCardHeader>
            <PageCardTitle>Distribuição das notas gerais</PageCardTitle>
          </PageCardHeader>
          <PageCardContent>
            <Descricao>Quantas avaliações deram cada nota geral, de 1 a 5.</Descricao>
            {semNotas ? (
              <EmptyText>Nenhuma avaliação nesse filtro.</EmptyText>
            ) : (
              <CaixaGrafico $altura="15rem">
                <ResponsiveContainer>
                  <BarChart data={calculo.distribuicao} margin={{ top: 20, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke={theme.colors.border} vertical={false} />
                    <XAxis dataKey="nota" {...eixo} />
                    <YAxis allowDecimals={false} width={32} {...eixo} axisLine={false} />
                    <Tooltip
                      cursor={{ fill: theme.colors.muted }}
                      formatter={(valor) => [`${valor} avaliações (${percentual(Number(valor), stats.n)})`, "Quantidade"]}
                    />
                    <Bar
                      dataKey="qtd"
                      maxBarSize={56}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                      label={{ position: "top", fontSize: 12, fill: theme.colors.foreground }}
                    >
                      {calculo.distribuicao.map((d) => (
                        <Cell key={d.valor} fill={corDaMedia(d.valor)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CaixaGrafico>
            )}
          </PageCardContent>
        </PageCard>

        <PageCard>
          <PageCardHeader>
            <PageCardTitle>Evolução por mês</PageCardTitle>
          </PageCardHeader>
          <PageCardContent>
            <Descricao>
              Média da nota geral pelo mês do prazo de cada formulário. Respeita tipo, papel e frente, e ignora o
              filtro de formulário.
            </Descricao>
            {calculo.evolucao.length === 0 ? (
              <EmptyText>Nenhuma avaliação nesse filtro.</EmptyText>
            ) : (
              <CaixaGrafico $altura="15rem">
                <ResponsiveContainer>
                  <LineChart data={calculo.evolucao} margin={{ top: 20, right: 24, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke={theme.colors.border} vertical={false} />
                    <XAxis dataKey="mes" {...eixo} padding={{ left: 24, right: 24 }} />
                    <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} width={32} {...eixo} axisLine={false} />
                    <Tooltip
                      cursor={{ stroke: theme.colors.border }}
                      formatter={(valor, _nome, item) => [
                        `${numeroPt(Number(valor), 2)} em ${item?.payload?.n ?? 0} avaliações`,
                        "Média",
                      ]}
                    />
                    <Line
                      dataKey="media"
                      type="monotone"
                      stroke={theme.colors.primary}
                      strokeWidth={2}
                      dot={{ r: 4, fill: theme.colors.primary }}
                      isAnimationActive={false}
                      label={{
                        position: "top",
                        fontSize: 12,
                        fill: theme.colors.foreground,
                        formatter: (v: unknown) => numeroPt(Number(v), 2),
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CaixaGrafico>
            )}
          </PageCardContent>
        </PageCard>
      </GradeDois>

      <GradeDois>
        <PageCard>
          <PageCardHeader>
            <PageCardTitle>Média por critério</PageCardTitle>
            <SegmentedGroup role="group" aria-label="Formulário">
              {(["consultor", "coordenador", "escopo"] as DesempenhoPapel[]).map((p) => (
                <SegmentedButton
                  key={p}
                  type="button"
                  $ativo={papelCriterio === p}
                  aria-pressed={papelCriterio === p}
                  onClick={() => setPapelCriterio(p)}
                >
                  {ROTULO_PAPEL[p]}
                </SegmentedButton>
              ))}
            </SegmentedGroup>
          </PageCardHeader>
          <PageCardContent>
            <Descricao>
              Só as notas dos critérios, cada um com a sua média; elas não entram na nota geral. Cada formulário
              tem os seus critérios, por isso ficam separados. Do mais baixo para o mais alto, em{" "}
              {calculo.doPapel.length} avaliações.
            </Descricao>
            {calculo.criterios.length === 0 ? (
              <EmptyText>Menos de {MINIMO_PARA_MEDIA} avaliações desse formulário no filtro.</EmptyText>
            ) : (
              <DetalheCriteriosLista>
                {calculo.criterios.map((c) => (
                  <DetalheCriterioRow key={c.rotulo}>
                    <DetalheCriterioLabel title={`${c.rotulo} (${c.n} notas)`}>{c.rotulo}</DetalheCriterioLabel>
                    <DetalheCriterioBarraTrilha>
                      <DetalheCriterioBarraFill $percent={(c.media / 5) * 100} $cor={corDaMedia(c.media)} />
                    </DetalheCriterioBarraTrilha>
                    <DetalheCriterioNumero $cor={corDaMedia(c.media)}>{numeroPt(c.media, 1)}</DetalheCriterioNumero>
                  </DetalheCriterioRow>
                ))}
              </DetalheCriteriosLista>
            )}
          </PageCardContent>
        </PageCard>

        <PageCard>
          <PageCardHeader>
            <PageCardTitle>Por frente</PageCardTitle>
          </PageCardHeader>
          <PageCardContent>
            <Descricao>
              Frente atual de quem foi avaliado; quem está em duas frentes conta nas duas. Com menos de{" "}
              {MINIMO_PARA_MEDIA} avaliações a média não aparece.
            </Descricao>
            <TableScrollWrap>
              <DataTable>
                <TableHead>
                  <TableRow>
                    <TableHeadCell>Frente</TableHeadCell>
                    <TableHeadCell>Pessoas</TableHeadCell>
                    <TableHeadCell>Avaliações</TableHeadCell>
                    <TableHeadCell>Média</TableHeadCell>
                    <TableHeadCell>Abaixo de 3</TableHeadCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {calculo.porFrente.map((l) => (
                    <TableRow key={l.frente.id}>
                      <TableCell>{l.frente.nome}</TableCell>
                      <TableCell>{l.pessoas}</TableCell>
                      <TableCell>{l.notas.length}</TableCell>
                      <TableCell>
                        <SeloMedia notas={l.notas} />
                      </TableCell>
                      <TableCell>
                        {l.notas.length >= MINIMO_PARA_MEDIA
                          ? percentual(l.notas.filter((n) => n < 3).length, l.notas.length)
                          : ""}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
            </TableScrollWrap>
          </PageCardContent>
        </PageCard>
      </GradeDois>

      <PageCard>
        <PageCardHeader>
          <PageCardTitle>Avaliação de escopo</PageCardTitle>
        </PageCardHeader>
        <PageCardContent>
          <Descricao>
            Opinião de quem trabalhou em cada escopo, juntando os projetos. Não entra nos números de pessoas acima.
            Respeita os filtros de tipo, formulário e frente. Com menos de {MINIMO_PARA_MEDIA} respostas a média não
            aparece.
          </Descricao>
          {calculo.escopos.length === 0 ? (
            <EmptyText>Nenhuma avaliação de escopo nesse filtro.</EmptyText>
          ) : (
            <TableScrollWrap>
              <DataTable>
                <TableHead>
                  <TableRow>
                    <TableHeadCell>Escopo</TableHeadCell>
                    <TableHeadCell>Frente</TableHeadCell>
                    <TableHeadCell>Respostas</TableHeadCell>
                    <TableHeadCell>Média</TableHeadCell>
                    <TableHeadCell style={{ width: "35%" }}>Distribuição</TableHeadCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {calculo.escopos.map((e) => {
                    const total = e.notas.length;
                    const partes = [
                      { rotulo: "abaixo de 3", cor: theme.colors.destructive, qtd: e.notas.filter((n) => n < 3).length },
                      { rotulo: "nota 3", cor: theme.colors.warning, qtd: e.notas.filter((n) => n === 3).length },
                      { rotulo: "acima de 3", cor: theme.colors.success, qtd: e.notas.filter((n) => n > 3).length },
                    ];
                    return (
                      <TableRow key={`${e.nome}-${e.frenteId}`}>
                        <TableCell>{e.nome}</TableCell>
                        <TableCell>{nomeDaFrente(e.frenteId)}</TableCell>
                        <TableCell>{total}</TableCell>
                        <TableCell>
                          <SeloMedia notas={e.notas} />
                        </TableCell>
                        <TableCell>
                          {total >= MINIMO_PARA_MEDIA && (
                            <BarraEmpilhada
                              role="img"
                              aria-label={partes.map((p) => `${p.qtd} ${p.rotulo}`).join(", ")}
                              title={partes.map((p) => `${p.qtd} ${p.rotulo}`).join(", ")}
                            >
                              {partes.map((p) => (
                                <BarraEmpilhadaParte key={p.rotulo} $percent={(p.qtd / total) * 100} $cor={p.cor} />
                              ))}
                            </BarraEmpilhada>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </DataTable>
            </TableScrollWrap>
          )}
        </PageCardContent>
      </PageCard>

      <PageCard>
        <PageCardHeader>
          <PageCardTitle>Preenchimento por formulário</PageCardTitle>
        </PageCardHeader>
        <PageCardContent>
          <Descricao>
            Itens respondidos sobre os pedidos em cada formulário, do mais recente para o mais antigo. Sem filtro de
            papel a Avaliação do Escopo entra na conta. Em formulário antigo o pedido é recalculado com a equipe de
            hoje, então o percentual pode não bater com o da época.
          </Descricao>
          {calculo.preenchimento.length === 0 ? (
            <EmptyText>Nenhum formulário nesse filtro.</EmptyText>
          ) : (
            <PreenchimentoLista>
              {lotesMostrados.map((p) => (
                <PreenchimentoLinha key={p.lote.id}>
                  <PreenchimentoNome>
                    <span title={p.lote.nome}>{p.lote.nome}</span>
                    <span>
                      <PageBadge $tone={p.lote.aberto ? "success" : "muted"}>{p.lote.aberto ? "Aberto" : "Fechado"}</PageBadge>{" "}
                      <KpiNota>prazo {formatarData(p.lote.data_fim)}</KpiNota>
                    </span>
                  </PreenchimentoNome>
                  <DetalheCriterioBarraTrilha>
                    <DetalheCriterioBarraFill $percent={(p.respondidas / p.total) * 100} $cor={theme.colors.primary} />
                  </DetalheCriterioBarraTrilha>
                  <PreenchimentoNumero>
                    <strong>{percentual(p.respondidas, p.total)}</strong> {p.respondidas} de {p.total}
                  </PreenchimentoNumero>
                </PreenchimentoLinha>
              ))}
              {calculo.preenchimento.length > LOTES_VISIVEIS && (
                <div>
                  <PageButtonSm type="button" $variant="outline" onClick={() => setTodosOsLotes((v) => !v)}>
                    {todosOsLotes ? "Ver só os mais recentes" : `Ver todos os ${calculo.preenchimento.length}`}
                  </PageButtonSm>
                </div>
              )}
            </PreenchimentoLista>
          )}
        </PageCardContent>
      </PageCard>
    </>
  );
}
