import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MultiSelect } from "@/components/MultiSelect";
import { SelectCustom } from "@/components/SelectCustom";
import { getIdentidadeInstitucional } from "@/lib/contratos";
import { ROTULO_STATUS, formatarData } from "@/lib/projetos";
import type {
  AcaoCatalogo,
  AcaoPessoa,
  AcaoProjeto,
  DadosVirada,
  GestaoNovaPayload,
  ModoVirada,
  SituacaoConfiguracao,
  Virada,
} from "@/lib/virada-gestao";
import {
  DataTable,
  FieldGroup,
  FieldHint,
  FieldInput,
  FieldLabel,
  NameCell,
  Required,
  TableBody,
  TableCell,
  TableHead,
  TableHeadCell,
  TableRow,
  TableScrollWrap,
} from "@/pages/Bancas.styled";
import {
  EmptyText,
  PageBadge,
  PageButton,
  PageButtonSm,
  PageCard,
  PageCardContent,
  PageCardHeader,
  PageCardTitle,
} from "@/styles/page.styled";
import type { Escopo, Frente } from "@/types/banca";
import type { IdentidadeInstitucional } from "@/types/contratos";
import type { PosicaoPermissao, UsuarioResumo } from "@/types/auth";
import type { ProjetoResumo } from "@/types/projeto";
import {
  CelulaLarga,
  Colunas,
  GradeCampos,
  Linha,
  ListaSimples,
  OpcaoModo,
  OpcaoTexto,
  OpcaoTitulo,
  Pilha,
  Texto,
} from "./ViradaGestao.styled";

/** O que cada passo recebe: a virada, o que salvar e se está travado. */
export interface PropsPasso {
  virada: Virada;
  salvar: (dados: DadosVirada) => Promise<void>;
}

// ------------------------------------------------------------ 1. Gestão nova

interface PropsGestaoNova {
  virada: Virada | null;
  /** O número sugerido quando ainda não há rascunho: o da gestão ativa + 1. */
  numeroSugerido: number | null;
  nomeDaAtual: string | null;
  fimDaAtual: string | null;
  onCriar: (dados: GestaoNovaPayload) => Promise<void>;
  onSalvar: (dados: Partial<GestaoNovaPayload>) => Promise<void>;
}

export function PassoGestaoNova({ virada, numeroSugerido, nomeDaAtual, fimDaAtual, onCriar, onSalvar }: PropsGestaoNova) {
  const destino = virada?.destino ?? null;
  const [nome, setNome] = useState(destino?.nome ?? "");
  const [numero, setNumero] = useState(
    destino?.numero_gestao ? String(destino.numero_gestao) : numeroSugerido ? String(numeroSugerido) : "",
  );
  const [inicio, setInicio] = useState(destino?.inicio.slice(0, 10) ?? "");
  const [fim, setFim] = useState(destino?.fim.slice(0, 10) ?? "");
  const [modo, setModo] = useState<ModoVirada>(virada?.modo ?? "transicao");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim() || !inicio || !fim) {
      setErro("Preencha nome, início e fim.");
      return;
    }
    setErro("");
    setSalvando(true);
    const dados = { nome: nome.trim(), inicio, fim, numero_gestao: numero ? Number(numero) : null };
    try {
      if (virada) await onSalvar(dados);
      else await onCriar({ ...dados, modo });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar");
    } finally {
      setSalvando(false);
    }
  }

  async function escolherModo(novo: ModoVirada) {
    setModo(novo);
    if (!virada) return;
    try {
      await onSalvar({ modo: novo });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar");
    }
  }

  const nomeNova = nome.trim() || "gestão nova";
  const nomeAnterior = nomeDaAtual ?? "gestão atual";

  return (
    <Pilha>
      <Colunas>
        <PageCard style={{ flexGrow: 2 }}>
          <PageCardHeader>
            <PageCardTitle>Gestão nova</PageCardTitle>
            {destino && <PageBadge $tone="muted">agendada</PageBadge>}
          </PageCardHeader>
          <PageCardContent>
            <form onSubmit={enviar}>
              <Pilha>
                <GradeCampos>
                  <FieldGroup>
                    <FieldLabel htmlFor="virada-nome">
                      Nome<Required>*</Required>
                    </FieldLabel>
                    <FieldInput id="virada-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="2027.1" />
                  </FieldGroup>
                  <FieldGroup>
                    <FieldLabel htmlFor="virada-numero">Número da gestão</FieldLabel>
                    <FieldInput
                      id="virada-numero"
                      type="number"
                      min={1}
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                    />
                  </FieldGroup>
                  <FieldGroup>
                    <FieldLabel htmlFor="virada-inicio">
                      Início<Required>*</Required>
                    </FieldLabel>
                    <FieldInput id="virada-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
                  </FieldGroup>
                  <FieldGroup>
                    <FieldLabel htmlFor="virada-fim">
                      Fim<Required>*</Required>
                    </FieldLabel>
                    <FieldInput
                      id="virada-fim"
                      type="date"
                      value={fim}
                      min={inicio || undefined}
                      onChange={(e) => setFim(e.target.value)}
                    />
                  </FieldGroup>
                </GradeCampos>
                <FieldHint>
                  A gestão nova entra sozinha no dia do início. Até lá, a {nomeAnterior} continua valendo em toda a
                  plataforma. Se sobrar um intervalo entre as duas, a {nomeAnterior} é esticada até a véspera, para
                  nenhum dia ficar sem gestão.
                </FieldHint>
                {erro && <Texto style={{ color: "var(--atlas-destructive)" }}>{erro}</Texto>}
                <Linha>
                  <PageButton type="submit" disabled={salvando}>
                    {salvando ? "Salvando…" : virada ? "Salvar gestão nova" : "Criar rascunho da virada"}
                  </PageButton>
                </Linha>
              </Pilha>
            </form>
          </PageCardContent>
        </PageCard>

        <PageCard>
          <PageCardHeader>
            <PageCardTitle>Gestão atual</PageCardTitle>
            <PageBadge $tone="success">gestão ativa</PageBadge>
          </PageCardHeader>
          <PageCardContent>
            <Pilha>
              <Texto>
                <strong>{nomeAnterior}</strong>
                {fimDaAtual ? ` · termina em ${formatarData(fimDaAtual)}` : ""}
              </Texto>
              <Texto>
                Arquivar muda só o status: projetos, bancas, avaliações e pontos continuam guardados.
              </Texto>
            </Pilha>
          </PageCardContent>
        </PageCard>
      </Colunas>

      <PageCard>
        <PageCardHeader>
          <PageCardTitle>Como a gestão nova entra</PageCardTitle>
          <PageBadge $tone="muted">{modo === "transicao" ? "período de transição" : "troca de vez"}</PageBadge>
        </PageCardHeader>
        <PageCardContent>
          <GradeCampos>
            <OpcaoModo type="button" $ativa={modo === "transicao"} aria-pressed={modo === "transicao"} onClick={() => escolherModo("transicao")}>
              <OpcaoTitulo>Período de transição</OpcaoTitulo>
              <OpcaoTexto>
                As duas gestões ficam visíveis para todo mundo, com um seletor no topo das telas. A {nomeAnterior} só
                é arquivada quando a diretoria encerrar a transição.
              </OpcaoTexto>
            </OpcaoModo>
            <OpcaoModo type="button" $ativa={modo === "direto"} aria-pressed={modo === "direto"} onClick={() => escolherModo("direto")}>
              <OpcaoTitulo>Trocar de vez</OpcaoTitulo>
              <OpcaoTexto>
                No dia do início, o ATLAS inteiro passa para a {nomeNova} e a {nomeAnterior} é arquivada na mesma
                hora. A gestão anterior fica só nos históricos.
              </OpcaoTexto>
            </OpcaoModo>
          </GradeCampos>
        </PageCardContent>
      </PageCard>
    </Pilha>
  );
}

// ------------------------------------------------------------ 2. Calendários base

interface PropsCalendarios {
  virada: Virada;
  onRenomear: (frenteId: number, de: string, para: string | null) => Promise<void>;
}

export function PassoCalendarios({ virada, onRenomear }: PropsCalendarios) {
  const obrigatorios = virada.calendarios.filter((c) => c.obrigatorio);
  // Calendários que só existem na gestão nova: são os candidatos a "é o
  // mesmo de antes, com outro nome".
  const jaUsados = new Set(virada.calendarios.map((c) => `${c.frente_id}|${c.renomeado_para}`));
  const novosDaFrente = (frenteId: number | null, atual: string | null) =>
    virada.calendarios
      .filter((c) => c.frente_id === frenteId && c.variante !== null && c.dias_na_origem === 0 && c.dias_no_destino > 0)
      .filter((c) => c.variante === atual || !jaUsados.has(`${c.frente_id}|${c.variante}`))
      .map((c) => ({ value: c.variante as string, label: c.variante as string }));
  const enviados = obrigatorios.filter((c) => c.dias_no_destino > 0).length;
  return (
    <PageCard>
      <PageCardHeader>
        <PageCardTitle>Calendários base da {virada.destino.nome}</PageCardTitle>
        <PageBadge $tone={enviados === obrigatorios.length ? "success" : "warning"}>
          {enviados} de {obrigatorios.length} enviados
        </PageBadge>
      </PageCardHeader>
      <PageCardContent>
        <Pilha>
          <Texto>
            É o único passo obrigatório: sem o calendário, a contagem de dias úteis dos cronogramas da gestão nova sai
            errada. A lista vem dos calendários que existem na {virada.origem.nome}. Se um deles mudou de nome na{" "}
            {virada.destino.nome}, aponte qual é o novo: os projetos que seguiam o antigo passam a seguir o novo na
            virada.
          </Texto>
          {virada.calendarios.length === 0 ? (
            <EmptyText>A {virada.origem.nome} não tem calendário base carregado, então nenhum é cobrado.</EmptyText>
          ) : (
            <TableScrollWrap>
              <DataTable>
                <TableHead>
                  <tr>
                    <TableHeadCell>Frente</TableHeadCell>
                    <TableHeadCell>Calendário</TableHeadCell>
                    <TableHeadCell>Na {virada.origem.nome}</TableHeadCell>
                    <TableHeadCell>Na {virada.destino.nome}</TableHeadCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {virada.calendarios.map((c) => (
                    <TableRow key={`${c.frente_id}-${c.variante}`}>
                      <NameCell>{c.frente_nome ?? "Todas"}</NameCell>
                      <TableCell>{c.variante ?? (c.frente_id === null ? "Feriados e recessos" : "Único")}</TableCell>
                      <TableCell>{c.dias_na_origem} dias</TableCell>
                      <TableCell>
                        <Linha>
                          {c.dias_no_destino > 0 ? (
                            <PageBadge $tone="success">
                              {c.dias_no_destino} dias{c.renomeado_para ? ` como ${c.renomeado_para}` : ""}
                            </PageBadge>
                          ) : c.obrigatorio ? (
                            <PageBadge $tone="warning">pendente</PageBadge>
                          ) : (
                            <PageBadge $tone="muted">opcional</PageBadge>
                          )}
                          {c.frente_id !== null &&
                            c.variante !== null &&
                            c.dias_na_origem > 0 &&
                            (c.renomeado_para !== null || c.dias_no_destino === 0) &&
                            novosDaFrente(c.frente_id, c.renomeado_para).length > 0 && (
                              <CelulaLarga>
                                <SelectCustom
                                  aria-label={`Novo nome de ${c.variante} na ${virada.destino.nome}`}
                                  value={c.renomeado_para ?? ""}
                                  onChange={(e) =>
                                    onRenomear(c.frente_id as number, c.variante as string, e.target.value || null)
                                  }
                                >
                                  <option value="">Mudou de nome?</option>
                                  {novosDaFrente(c.frente_id, c.renomeado_para).map((o) => (
                                    <option key={o.value} value={o.value}>
                                      Agora é {o.label}
                                    </option>
                                  ))}
                                </SelectCustom>
                              </CelulaLarga>
                            )}
                        </Linha>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
            </TableScrollWrap>
          )}
          <Linha>
            <PageButton as={Link} to={`/calendarios-base?semestre=${virada.destino.id}`} style={{ textDecoration: "none" }}>
              Subir calendários da {virada.destino.nome}
            </PageButton>
            <FieldHint>Abre Calendários base já na gestão nova. Ao voltar, esta lista se atualiza.</FieldHint>
          </Linha>
        </Pilha>
      </PageCardContent>
    </PageCard>
  );
}

// ------------------------------------------------------------ 3. Pessoas

const ROTULO_ACAO_PESSOA: Record<AcaoPessoa, string> = {
  continua: "Continua",
  muda: "Muda de cargo",
  sai: "Sai",
};

interface PropsPessoas extends PropsPasso {
  usuarios: UsuarioResumo[];
  cargos: PosicaoPermissao[];
}

export function PassoPessoas({ virada, salvar, usuarios, cargos }: PropsPessoas) {
  const [busca, setBusca] = useState("");
  const [cargoFiltro, setCargoFiltro] = useState("");
  const nomeDoCargo = useMemo(() => new Map(cargos.map((c) => [String(c.posicao), c.nome])), [cargos]);
  const opcoesCargo = useMemo(() => cargos.map((c) => ({ value: String(c.posicao), label: c.nome })), [cargos]);
  const escolhas = virada.dados.pessoas ?? {};
  const { pessoas } = virada.resumo;

  const visiveis = usuarios
    .filter((u) => u.status === "ativo")
    .filter((u) => !cargoFiltro || u.posicao === cargoFiltro || (u.cargos_extras ?? []).includes(cargoFiltro))
    .filter((u) => u.nome.toLowerCase().includes(busca.trim().toLowerCase()))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  function cargosAtuais(u: UsuarioResumo) {
    return [u.posicao, ...(u.cargos_extras ?? [])]
      .map((c) => nomeDoCargo.get(c) ?? c)
      .join(" + ");
  }

  return (
    <PageCard>
      <PageCardHeader>
        <PageCardTitle>Pessoas</PageCardTitle>
        <Linha>
          <PageBadge $tone="muted">{pessoas.ativos} ativos</PageBadge>
          <PageBadge $tone="success">{pessoas.continuam} continuam</PageBadge>
          <PageBadge>{pessoas.mudam} mudam de cargo</PageBadge>
          <PageBadge $tone="muted">{pessoas.saem} saem</PageBadge>
        </Linha>
      </PageCardHeader>
      <PageCardContent>
        <Pilha>
          <Texto>
            Todo mundo começa como "Continua". Quem sai vira ex-membro e mantém o histórico. Em "Novos cargos" dá para
            marcar mais de um, seguindo as regras de sobreposição: os cargos sobreponíveis somam a outro, e os demais
            não combinam entre si.
          </Texto>
          <Texto>
            <strong>Semestre da graduação:</strong> quem fica na empresa sobe um semestre na virada (o 8º não sobe).
            Quem não acompanhou a turma é corrigido depois, em Membros.
          </Texto>
          <Texto>
            <strong>Núcleos:</strong> na virada todo mundo sai do núcleo em que estava
            {virada.resumo.vinculos_de_nucleo > 0 ? ` (${virada.resumo.vinculos_de_nucleo} vínculo(s) hoje)` : ""}. Os
            núcleos continuam cadastrados e as pessoas são recolocadas à mão depois, em Membros ou em Configurações.
          </Texto>
          <Linha>
            <FieldInput
              aria-label="Buscar pessoa"
              placeholder="Buscar pelo nome"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              style={{ width: "16rem" }}
            />
            <SelectCustom aria-label="Filtrar por cargo" value={cargoFiltro} onChange={(e) => setCargoFiltro(e.target.value)} style={{ width: "14rem" }}>
              <option value="">Todos os cargos</option>
              {cargos.map((c) => (
                <option key={c.posicao} value={c.posicao}>
                  {c.nome}
                </option>
              ))}
            </SelectCustom>
          </Linha>
          {visiveis.length === 0 ? (
            <EmptyText>Ninguém com esse filtro.</EmptyText>
          ) : (
            <TableScrollWrap>
              <DataTable>
                <TableHead>
                  <tr>
                    <TableHeadCell>Membro</TableHeadCell>
                    <TableHeadCell>Cargo na {virada.origem.nome}</TableHeadCell>
                    <TableHeadCell>Na {virada.destino.nome}</TableHeadCell>
                    <TableHeadCell>Novos cargos</TableHeadCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {visiveis.map((u) => {
                    const escolha = escolhas[String(u.id)] ?? { acao: "continua" as AcaoPessoa };
                    return (
                      <TableRow key={u.id}>
                        <NameCell>{u.nome}</NameCell>
                        <TableCell>{cargosAtuais(u)}</TableCell>
                        <TableCell>
                          <CelulaLarga>
                            <SelectCustom
                              aria-label={`Situação de ${u.nome}`}
                              value={escolha.acao}
                              onChange={(e) => {
                                const acao = e.target.value as AcaoPessoa;
                                salvar({ pessoas: { [u.id]: { acao, cargos: acao === "muda" ? (escolha.cargos ?? []) : undefined } } });
                              }}
                            >
                              {(Object.keys(ROTULO_ACAO_PESSOA) as AcaoPessoa[]).map((acao) => (
                                <option key={acao} value={acao}>
                                  {ROTULO_ACAO_PESSOA[acao]}
                                </option>
                              ))}
                            </SelectCustom>
                          </CelulaLarga>
                        </TableCell>
                        <TableCell>
                          {escolha.acao === "muda" ? (
                            <CelulaLarga>
                              <MultiSelect
                                aria-label={`Novos cargos de ${u.nome}`}
                                valores={escolha.cargos ?? []}
                                onChange={(valores) => salvar({ pessoas: { [u.id]: { acao: "muda", cargos: valores } } })}
                                opcoes={opcoesCargo}
                                rotuloVazio="Escolha o cargo"
                                resumo={(n) => `${n} cargos`}
                              />
                            </CelulaLarga>
                          ) : (
                            <Texto>{escolha.acao === "sai" ? "ex-membro" : "sem mudança"}</Texto>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </DataTable>
            </TableScrollWrap>
          )}
        </Pilha>
      </PageCardContent>
    </PageCard>
  );
}

// ------------------------------------------------------------ 4. Identidade institucional

const CAMPOS_IDENTIDADE: { titulo: string; campos: [keyof IdentidadeInstitucional, string][] }[] = [
  {
    titulo: "Presidente",
    campos: [
      ["presidente_nome", "Nome completo"],
      ["presidente_cpf", "CPF"],
      ["presidente_rg", "RG"],
      ["presidente_orgao_emissor", "Órgão emissor"],
      ["presidente_estado_civil", "Estado civil"],
      ["presidente_nacionalidade", "Nacionalidade"],
      ["presidente_profissao", "Profissão"],
      ["presidente_email", "E-mail"],
      ["presidente_telefone", "Telefone"],
      ["presidente_endereco_rua", "Rua"],
      ["presidente_endereco_numero", "Número"],
      ["presidente_endereco_complemento", "Complemento"],
      ["presidente_endereco_bairro", "Bairro"],
      ["presidente_endereco_cidade", "Cidade"],
      ["presidente_endereco_estado", "Estado"],
      ["presidente_endereco_cep", "CEP"],
    ],
  },
  {
    titulo: "Testemunha 1",
    campos: [
      ["testemunha1_nome", "Nome completo"],
      ["testemunha1_cpf", "CPF"],
      ["testemunha1_email", "E-mail"],
      ["testemunha1_telefone", "Telefone"],
    ],
  },
  {
    titulo: "Testemunha 2",
    campos: [
      ["testemunha2_nome", "Nome completo"],
      ["testemunha2_cpf", "CPF"],
      ["testemunha2_email", "E-mail"],
      ["testemunha2_telefone", "Telefone"],
    ],
  },
];

export function PassoIdentidade({ virada, salvar, token }: PropsPasso & { token: string }) {
  const [atual, setAtual] = useState<IdentidadeInstitucional | null>(null);
  const [semAcesso, setSemAcesso] = useState(false);
  const novos = virada.dados.identidade ?? {};
  const alterados = Object.keys(novos).length;

  useEffect(() => {
    getIdentidadeInstitucional(token)
      .then(setAtual)
      .catch(() => setSemAcesso(true));
  }, [token]);

  function aoSair(campo: keyof IdentidadeInstitucional, valor: string) {
    const emVigor = campo in novos ? (novos[campo] ?? "") : (atual?.[campo] ?? "");
    if (valor === emVigor) return;
    salvar({ identidade: { [campo]: valor } });
  }

  return (
    <PageCard>
      <PageCardHeader>
        <PageCardTitle>Identidade institucional</PageCardTitle>
        <Linha>
          <PageBadge $tone={alterados ? "default" : "muted"}>
            {alterados ? `${alterados} campo(s) mudam` : "sem mudança"}
          </PageBadge>
          {alterados > 0 && (
            <PageButtonSm type="button" $variant="outline" onClick={() => salvar({ identidade: null })}>
              Manter como está
            </PageButtonSm>
          )}
        </Linha>
      </PageCardHeader>
      <PageCardContent>
        <Pilha>
          <Texto>
            São os dados de quem assina pela Júnior nos contratos gerados a partir da virada. O que você mudar aqui só
            passa a valer no início da {virada.destino.nome}; contratos já gerados não mudam.
          </Texto>
          {semAcesso && (
            <EmptyText>
              Você não tem a permissão "Editar identidade institucional", então os dados atuais não aparecem. O que
              for preenchido aqui é aplicado na virada do mesmo jeito.
            </EmptyText>
          )}
          {CAMPOS_IDENTIDADE.map((grupo) => (
            <Pilha key={grupo.titulo}>
              <FieldLabel as="h3" style={{ margin: 0 }}>
                {grupo.titulo}
              </FieldLabel>
              <GradeCampos>
                {grupo.campos.map(([campo, rotulo]) => (
                  <FieldGroup key={`${campo}-${novos[campo] ?? atual?.[campo] ?? ""}`}>
                    <FieldLabel htmlFor={`identidade-${campo}`}>{rotulo}</FieldLabel>
                    <FieldInput
                      id={`identidade-${campo}`}
                      defaultValue={campo in novos ? (novos[campo] ?? "") : (atual?.[campo] ?? "")}
                      onBlur={(e) => aoSair(campo, e.target.value.trim())}
                    />
                    {campo in novos && <FieldHint>Hoje: {atual?.[campo] || "vazio"}</FieldHint>}
                  </FieldGroup>
                ))}
              </GradeCampos>
            </Pilha>
          ))}
        </Pilha>
      </PageCardContent>
    </PageCard>
  );
}

// ------------------------------------------------------------ 5. Frentes e escopos

function SeletorCatalogo({
  rotulo,
  valor,
  onChange,
}: {
  rotulo: string;
  valor: AcaoCatalogo;
  onChange: (acao: AcaoCatalogo) => void;
}) {
  return (
    <CelulaLarga>
      <SelectCustom aria-label={rotulo} value={valor} onChange={(e) => onChange(e.target.value as AcaoCatalogo)}>
        <option value="manter">Manter</option>
        <option value="desativar">Desativar</option>
      </SelectCustom>
    </CelulaLarga>
  );
}

export function PassoCatalogo({ virada, salvar, frentes, escopos }: PropsPasso & { frentes: Frente[]; escopos: Escopo[] }) {
  const nomeDaFrente = new Map(frentes.map((f) => [f.id, f.nome]));
  const frentesAtivas = frentes.filter((f) => f.ativa);
  const escoposAtivos = escopos
    .filter((e) => e.ativo)
    .sort((a, b) => (nomeDaFrente.get(a.frente_id ?? 0) ?? "").localeCompare(nomeDaFrente.get(b.frente_id ?? 0) ?? "") || a.nome.localeCompare(b.nome));

  return (
    <Pilha>
      <Texto>
        Desativar tira a frente ou o escopo dos projetos novos a partir da {virada.destino.nome}; os projetos que já
        usam continuam com eles. Para renomear ou criar, use{" "}
        <Link to="/config?aba=geral">Configurações</Link>: essas mudanças valem na hora.
      </Texto>
      <Colunas>
        <PageCard>
          <PageCardHeader>
            <PageCardTitle>Frentes</PageCardTitle>
          </PageCardHeader>
          <PageCardContent>
            <TableScrollWrap>
              <DataTable>
                <TableHead>
                  <tr>
                    <TableHeadCell>Frente</TableHeadCell>
                    <TableHeadCell>Escopos</TableHeadCell>
                    <TableHeadCell>Na {virada.destino.nome}</TableHeadCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {frentesAtivas.map((f) => (
                    <TableRow key={f.id}>
                      <NameCell>{f.nome}</NameCell>
                      <TableCell>{escoposAtivos.filter((e) => e.frente_id === f.id).length}</TableCell>
                      <TableCell>
                        <SeletorCatalogo
                          rotulo={`${f.nome} na gestão nova`}
                          valor={virada.dados.frentes?.[String(f.id)] ?? "manter"}
                          onChange={(acao) => salvar({ frentes: { [f.id]: acao } })}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
            </TableScrollWrap>
          </PageCardContent>
        </PageCard>

        <PageCard style={{ flexGrow: 2 }}>
          <PageCardHeader>
            <PageCardTitle>Escopos</PageCardTitle>
          </PageCardHeader>
          <PageCardContent>
            <TableScrollWrap>
              <DataTable>
                <TableHead>
                  <tr>
                    <TableHeadCell>Escopo</TableHeadCell>
                    <TableHeadCell>Frente</TableHeadCell>
                    <TableHeadCell>Na {virada.destino.nome}</TableHeadCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {escoposAtivos.map((e) => (
                    <TableRow key={e.id}>
                      <NameCell>{e.nome}</NameCell>
                      <TableCell>{e.frente_id ? (nomeDaFrente.get(e.frente_id) ?? "") : ""}</TableCell>
                      <TableCell>
                        <SeletorCatalogo
                          rotulo={`${e.nome} na gestão nova`}
                          valor={virada.dados.escopos?.[String(e.id)] ?? "manter"}
                          onChange={(acao) => salvar({ escopos: { [e.id]: acao } })}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
            </TableScrollWrap>
          </PageCardContent>
        </PageCard>
      </Colunas>
    </Pilha>
  );
}

// ------------------------------------------------------------ 6. Projetos

export function PassoProjetos({ virada, salvar, projetos }: PropsPasso & { projetos: ProjetoResumo[] }) {
  const abertos = projetos
    .filter((p) => p.status !== "finalizado" && !p.institucional)
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const { projetos: resumo } = virada.resumo;

  return (
    <PageCard>
      <PageCardHeader>
        <PageCardTitle>Projetos abertos</PageCardTitle>
        <Linha>
          <PageBadge $tone="success">{resumo.seguem} seguem</PageBadge>
          <PageBadge $tone="muted">{resumo.finalizam} finalizam</PageBadge>
          <PageBadge $tone="muted">{resumo.arquivam} arquivam</PageBadge>
        </Linha>
      </PageCardHeader>
      <PageCardContent>
        <Pilha>
          <Texto>
            Projeto não pertence a uma gestão, então todos começam como "Segue". Finalizar manda para o Histórico de
            projetos; arquivar tira das listagens sem apagar nada. As duas coisas acontecem no início da{" "}
            {virada.destino.nome}.
          </Texto>
          {abertos.length === 0 ? (
            <EmptyText>Nenhum projeto aberto na sua visão.</EmptyText>
          ) : (
            <TableScrollWrap>
              <DataTable>
                <TableHead>
                  <tr>
                    <TableHeadCell>Projeto</TableHeadCell>
                    <TableHeadCell>Cliente</TableHeadCell>
                    <TableHeadCell>Status</TableHeadCell>
                    <TableHeadCell>Na {virada.destino.nome}</TableHeadCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {abertos.map((p) => (
                    <TableRow key={p.id}>
                      <NameCell>{p.nome}</NameCell>
                      <TableCell>{p.cliente ?? ""}</TableCell>
                      <TableCell>
                        <PageBadge $tone="muted">{ROTULO_STATUS[p.status] ?? p.status}</PageBadge>
                      </TableCell>
                      <TableCell>
                        <CelulaLarga>
                          <SelectCustom
                            aria-label={`${p.nome} na gestão nova`}
                            value={virada.dados.projetos?.[String(p.id)] ?? "segue"}
                            onChange={(e) => salvar({ projetos: { [p.id]: e.target.value as AcaoProjeto } })}
                          >
                            <option value="segue">Segue</option>
                            <option value="finalizar">Finalizar</option>
                            <option value="arquivar">Arquivar</option>
                          </SelectCustom>
                        </CelulaLarga>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
            </TableScrollWrap>
          )}
        </Pilha>
      </PageCardContent>
    </PageCard>
  );
}

// ------------------------------------------------------------ 7. Configurações

const CONFIGURACOES: { chave: string; nome: string; onde: string; destino: string }[] = [
  { chave: "composicao_banca", nome: "Composição por combinação de frentes", onde: "Bancas", destino: "/config?aba=bancas" },
  { chave: "situacoes_carga", nome: "Situações de carga", onde: "Bancas", destino: "/config?aba=bancas" },
  { chave: "gp_limites", nome: "Limites e alerta", onde: "Gestão de Pessoas", destino: "/config?aba=gp" },
  { chave: "gp_tipos", nome: "Tipos de ocorrência", onde: "Gestão de Pessoas", destino: "/config?aba=gp" },
  { chave: "gp_automaticos", nome: "Pontuação automática", onde: "Gestão de Pessoas", destino: "/config?aba=gp" },
  { chave: "gp_avisos", nome: "Aviso por e-mail", onde: "Gestão de Pessoas", destino: "/config?aba=gp" },
  { chave: "ht_regra", nome: "Status geral do projeto", onde: "Health Track", destino: "/config?aba=health" },
  { chave: "ht_pilares", nome: "Pilares", onde: "Health Track", destino: "/config?aba=health" },
  { chave: "ht_persistencia", nome: "Persistência", onde: "Health Track", destino: "/config?aba=health" },
  { chave: "nucleos", nome: "Núcleos", onde: "Núcleos", destino: "/config?aba=nucleos" },
  { chave: "permissoes", nome: "Permissões por posição", onde: "Acesso", destino: "/config?aba=acesso" },
  { chave: "formulario_avaliacao", nome: "Formulário de avaliação de bancas", onde: "Dashboard Bancas", destino: "/avaliacoes" },
];

const ROTULO_SITUACAO: Record<SituacaoConfiguracao, string> = {
  a_rever: "a rever",
  mantida: "mantida",
  alterada: "alterada",
};

export function PassoConfiguracoes({ virada, salvar }: PropsPasso) {
  const situacoes = virada.dados.configuracoes ?? {};
  const revistas = CONFIGURACOES.filter((c) => (situacoes[c.chave] ?? "a_rever") !== "a_rever").length;

  return (
    <PageCard>
      <PageCardHeader>
        <PageCardTitle>Configurações que valem rever</PageCardTitle>
        <PageBadge $tone="muted">
          {revistas} de {CONFIGURACOES.length} revistas
        </PageBadge>
      </PageCardHeader>
      <PageCardContent>
        <Pilha>
          <Texto>
            Nenhuma é obrigatória, e a gestão nova herda tudo como está. "Abrir" leva para a tela de sempre, onde a
            mudança vale na hora; aqui você só marca o que já foi olhado.
          </Texto>
          <TableScrollWrap>
            <DataTable>
              <TableHead>
                <tr>
                  <TableHeadCell>Configuração</TableHeadCell>
                  <TableHeadCell>Onde fica</TableHeadCell>
                  <TableHeadCell>Situação</TableHeadCell>
                  <TableHeadCell />
                </tr>
              </TableHead>
              <TableBody>
                {CONFIGURACOES.map((c) => {
                  const situacao = situacoes[c.chave] ?? "a_rever";
                  return (
                    <TableRow key={c.chave}>
                      <NameCell>{c.nome}</NameCell>
                      <TableCell>{c.onde}</TableCell>
                      <TableCell>
                        <PageBadge $tone={situacao === "mantida" ? "success" : situacao === "alterada" ? "default" : "muted"}>
                          {ROTULO_SITUACAO[situacao]}
                        </PageBadge>
                      </TableCell>
                      <TableCell>
                        <Linha>
                          <PageButtonSm type="button" $variant="outline" onClick={() => salvar({ configuracoes: { [c.chave]: "mantida" } })}>
                            Manter
                          </PageButtonSm>
                          <PageButtonSm type="button" $variant="outline" onClick={() => salvar({ configuracoes: { [c.chave]: "alterada" } })}>
                            Marcar como alterada
                          </PageButtonSm>
                          <PageButtonSm as={Link} to={c.destino} $variant="ghost" style={{ textDecoration: "none" }}>
                            Abrir
                          </PageButtonSm>
                        </Linha>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </DataTable>
          </TableScrollWrap>
        </Pilha>
      </PageCardContent>
    </PageCard>
  );
}

// ------------------------------------------------------------ 8. Resumo

interface PropsResumo {
  virada: Virada;
  onAgendar: () => Promise<void>;
  onDesagendar: () => Promise<void>;
  onDescartar: () => void;
  ocupado: boolean;
}

export function PassoResumo({ virada, onAgendar, onDesagendar, onDescartar, ocupado }: PropsResumo) {
  const { resumo, pendencias, destino, origem, modo } = virada;
  const inicio = formatarData(destino.inicio);
  const obrigatorios = virada.calendarios.filter((c) => c.obrigatorio);
  const enviados = obrigatorios.filter((c) => c.dias_no_destino > 0).length;
  const agendada = virada.status === "agendada";

  const linhas: [string, string, boolean][] = [
    [
      "Gestão",
      modo === "transicao"
        ? `A ${destino.nome} entra e a ${origem.nome} segue visível até a transição ser encerrada`
        : `A ${origem.nome} é arquivada e a ${destino.nome} entra`,
      true,
    ],
    ["Calendários base", `${enviados} de ${obrigatorios.length} enviados`, enviados === obrigatorios.length],
    [
      "Pessoas",
      `${resumo.pessoas.mudam} mudam de cargo, ${resumo.pessoas.saem} viram ex-membros`,
      !pendencias.some((p) => p.chave === "pessoas"),
    ],
    ["Semestre da graduação", "Quem fica na empresa sobe um semestre", true],
    [
      "Núcleos",
      resumo.vinculos_de_nucleo > 0
        ? `Todo mundo sai do núcleo em que estava (${resumo.vinculos_de_nucleo} vínculo(s)); recadastrar depois`
        : "Ninguém está em núcleo hoje",
      true,
    ],
    ["Identidade institucional", resumo.identidade_alterada ? "Dados novos de quem assina" : "Sem mudança", true],
    [
      "Frentes e escopos",
      resumo.frentes_desativadas + resumo.escopos_desativados === 0
        ? "Sem mudança"
        : `${resumo.frentes_desativadas} frente(s) e ${resumo.escopos_desativados} escopo(s) desativados`,
      true,
    ],
    ["Projetos", `${resumo.projetos.seguem} seguem, ${resumo.projetos.finalizam} são finalizados, ${resumo.projetos.arquivam} arquivados`, true],
    ["Configurações", `${resumo.configuracoes.mantidas} mantidas, ${resumo.configuracoes.alteradas} alteradas`, true],
  ];

  return (
    <Colunas>
      <PageCard style={{ flexGrow: 2 }}>
        <PageCardHeader>
          <PageCardTitle>O que acontece em {inicio}</PageCardTitle>
          {pendencias.length > 0 ? (
            <PageBadge $tone="danger">{pendencias.length} pendência(s) impedem agendar</PageBadge>
          ) : (
            <PageBadge $tone="success">{agendada ? "agendada" : "pronta para agendar"}</PageBadge>
          )}
        </PageCardHeader>
        <PageCardContent>
          <Pilha>
            <TableScrollWrap>
              <DataTable>
                <TableHead>
                  <tr>
                    <TableHeadCell>Passo</TableHeadCell>
                    <TableHeadCell>Mudança</TableHeadCell>
                    <TableHeadCell>Situação</TableHeadCell>
                  </tr>
                </TableHead>
                <TableBody>
                  {linhas.map(([passo, mudanca, pronto]) => (
                    <TableRow key={passo}>
                      <NameCell>{passo}</NameCell>
                      <TableCell>{mudanca}</TableCell>
                      <TableCell>
                        <PageBadge $tone={pronto ? "success" : "danger"}>{pronto ? "pronto" : "pendente"}</PageBadge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
            </TableScrollWrap>
            {pendencias.length > 0 && (
              <ListaSimples>
                {pendencias.map((p) => (
                  <li key={p.texto}>{p.texto}</li>
                ))}
              </ListaSimples>
            )}
            <Linha>
              {agendada ? (
                <PageButton type="button" $variant="outline" disabled={ocupado} onClick={onDesagendar}>
                  Voltar para rascunho
                </PageButton>
              ) : (
                <PageButton type="button" disabled={ocupado || pendencias.length > 0} onClick={onAgendar}>
                  {modo === "transicao" ? `Iniciar transição em ${inicio}` : `Agendar virada para ${inicio}`}
                </PageButton>
              )}
              <PageButton type="button" $variant="ghost" disabled={ocupado} onClick={onDescartar}>
                Descartar rascunho
              </PageButton>
            </Linha>
            {agendada && (
              <Texto>
                A virada está agendada e entra sozinha em {inicio}. Até lá ainda dá para mudar qualquer passo.
              </Texto>
            )}
          </Pilha>
        </PageCardContent>
      </PageCard>

      <PageCard>
        <PageCardHeader>
          <PageCardTitle>Depois da virada</PageCardTitle>
        </PageCardHeader>
        <PageCardContent>
          <Pilha>
            <Texto>O que depende de cada membro não entra neste rascunho:</Texto>
            <Texto>
              <strong>Grade horária</strong>
              <br />
              Cada pessoa preenche a da {destino.nome}. A tela de Membros mostra quem falta.
            </Texto>
            <Texto>
              <strong>Membros novos</strong>
              <br />
              Quem entrar pelo processo seletivo é cadastrado em Membros, como hoje.
            </Texto>
          </Pilha>
        </PageCardContent>
      </PageCard>
    </Colunas>
  );
}
