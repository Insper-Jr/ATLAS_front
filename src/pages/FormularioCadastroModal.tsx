import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import {
  abrirLinkCadastro,
  atualizarLinkCadastro,
  criarLinkCadastro,
  encerrarLinkCadastro,
  enderecoDoLink,
  fecharLinkCadastro,
  getLinkCadastro,
  seguirDatasLinkCadastro,
  type LinkCadastro,
} from "@/lib/cadastro-link";
import { camposDeBrasilia, hojeEmBrasilia, instanteDeBrasilia, paraDataUtc, somarDias } from "@/lib/fuso";
import { formatarDataHora } from "@/lib/projetos";
import { ConfirmarModal } from "@/components/ConfirmarModal";
import { EmptyText, PageBadge, PageButton, PageButtonSm } from "@/styles/page.styled";
import {
  EditSection,
  EditSectionTitle,
  FieldGroup,
  FieldInput,
  FieldLabel,
  FormErrorText,
  FormStack,
  HeaderActions,
  ModalBody,
  ModalClose,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  ModalTitle,
  SenhaProvisoriaCaixa,
  WideModalContent,
} from "./Membros.styled";
import { LinhaDeDatas, LinkValor, TextoDeApoio } from "./FormularioCadastro.styled";

/** "Aberto", "Fechado" ou "Abre em ...", e por quê (datas ou à mão). */
function situacao(link: LinkCadastro): { rotulo: string; tom: "success" | "muted" | "warning"; detalhe: string } {
  if (link.override_manual === "aberto") return { rotulo: "Aberto", tom: "success", detalhe: "aberto à mão, ignorando as datas" };
  if (link.override_manual === "fechado") return { rotulo: "Fechado", tom: "muted", detalhe: "fechado à mão, ignorando as datas" };
  if (link.aberto) return { rotulo: "Aberto", tom: "success", detalhe: `fecha sozinho em ${formatarDataHora(link.fecha_em)}` };
  return paraDataUtc(link.abre_em).getTime() > Date.now()
    ? { rotulo: "Agendado", tom: "warning", detalhe: `abre sozinho em ${formatarDataHora(link.abre_em)}` }
    : { rotulo: "Fechado", tom: "muted", detalhe: `fechou em ${formatarDataHora(link.fecha_em)}` };
}

/**
 * O formulário público de cadastro, do lado da diretoria: gerar o link,
 * escolher a janela, abrir e fechar à mão.
 *
 * Quem recebe o link se cadastra sozinho (`CadastroPublico.tsx`) e entra
 * direto na lista de membros, sempre como consultor, com senha provisória
 * por e-mail, igual ao "Adicionar membro". Liderança não passa por aqui. Só existe um link vivo por vez: gerar outro encerra o
 * anterior, e o endereço antigo para de funcionar.
 */
export function FormularioCadastroModal({
  token,
  onClose,
}: {
  token: string;
  onClose: () => void;
}) {
  const [link, setLink] = useState<LinkCadastro | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [encerrando, setEncerrando] = useState(false);

  const hoje = hojeEmBrasilia();
  const [abreDia, setAbreDia] = useState(hoje);
  const [abreHora, setAbreHora] = useState("08:00");
  const [fechaDia, setFechaDia] = useState(somarDias(hoje, 7));
  const [fechaHora, setFechaHora] = useState("23:59");

  function preencher(l: LinkCadastro | null) {
    setLink(l);
    if (!l) return;
    const abre = camposDeBrasilia(l.abre_em);
    const fecha = camposDeBrasilia(l.fecha_em);
    setAbreDia(abre.dia);
    setAbreHora(abre.hora);
    setFechaDia(fecha.dia);
    setFechaHora(fecha.hora);
  }

  useEffect(() => {
    let vivo = true;
    getLinkCadastro(token)
      .then((r) => {
        if (!vivo) return;
        preencher(r.link);
      })
      .catch((err) => vivo && setErro(err instanceof Error ? err.message : "Erro ao carregar o formulário de cadastro"))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [token]);

  async function executar(acao: () => Promise<LinkCadastro | null>) {
    setErro("");
    setSalvando(true);
    try {
      preencher(await acao());
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar");
    } finally {
      setSalvando(false);
    }
  }

  function handleSalvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = {
      abre_em: instanteDeBrasilia(abreDia, abreHora),
      fecha_em: instanteDeBrasilia(fechaDia, fechaHora),
    };
    if (dados.fecha_em <= dados.abre_em) {
      setErro("O fechamento precisa ser depois da abertura.");
      return;
    }
    executar(() => (link ? atualizarLinkCadastro(link.id, dados, token) : criarLinkCadastro(dados, token)));
  }

  async function copiar() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(enderecoDoLink(link.token));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErro("Não foi possível copiar. Selecione o endereço e copie à mão.");
    }
  }

  const sit = link ? situacao(link) : null;

  return (
    <ModalOverlay onClick={onClose} role="presentation">
      <WideModalContent onClick={(e) => e.stopPropagation()} role="dialog" aria-labelledby="formulario-cadastro-titulo">
        <ModalHeader>
          <ModalTitle id="formulario-cadastro-titulo">Formulário de cadastro</ModalTitle>
          <ModalClose type="button" aria-label="Fechar" onClick={onClose}>
            <X size={18} />
          </ModalClose>
        </ModalHeader>

        <FormStack onSubmit={handleSalvar}>
          <ModalBody>
            <TextoDeApoio>
              Gera um link para a pessoa se cadastrar sozinha, sem você digitar nada. Quem envia o formulário entra
              direto na lista de membros como consultor e recebe a senha provisória por e-mail, como no "Adicionar
              membro". Qualquer outro cargo continua sendo dado por você.
            </TextoDeApoio>

            {carregando && <EmptyText>Carregando...</EmptyText>}

            {!carregando && link && sit && (
              <EditSection>
                <EditSectionTitle>
                  Link <PageBadge $tone={sit.tom}>{sit.rotulo}</PageBadge>
                </EditSectionTitle>
                <SenhaProvisoriaCaixa>
                  <LinkValor>{enderecoDoLink(link.token)}</LinkValor>
                  <PageButtonSm type="button" $variant="outline" onClick={copiar}>
                    {copiado ? "Copiado" : "Copiar"}
                  </PageButtonSm>
                </SenhaProvisoriaCaixa>
                <TextoDeApoio>
                  {sit.detalhe.charAt(0).toUpperCase() + sit.detalhe.slice(1)}. {link.cadastros}{" "}
                  {link.cadastros === 1 ? "pessoa se cadastrou" : "pessoas se cadastraram"} por este link.
                </TextoDeApoio>
                <HeaderActions>
                  {!link.aberto && (
                    <PageButtonSm type="button" disabled={salvando} onClick={() => executar(() => abrirLinkCadastro(link.id, token))}>
                      Abrir agora
                    </PageButtonSm>
                  )}
                  {link.aberto && (
                    <PageButtonSm
                      type="button"
                      $variant="outline"
                      disabled={salvando}
                      onClick={() => executar(() => fecharLinkCadastro(link.id, token))}
                    >
                      Fechar agora
                    </PageButtonSm>
                  )}
                  {link.override_manual && (
                    <PageButtonSm
                      type="button"
                      $variant="outline"
                      disabled={salvando}
                      onClick={() => executar(() => seguirDatasLinkCadastro(link.id, token))}
                    >
                      Voltar a seguir as datas
                    </PageButtonSm>
                  )}
                  <PageButtonSm type="button" $variant="ghost" disabled={salvando} onClick={() => setEncerrando(true)}>
                    Encerrar link
                  </PageButtonSm>
                </HeaderActions>
              </EditSection>
            )}

            {!carregando && (
              <EditSection>
                <EditSectionTitle>{link ? "Janela" : "Novo link"}</EditSectionTitle>
                <LinhaDeDatas>
                  <FieldGroup>
                    <FieldLabel htmlFor="cadastro-abre-dia">Abre em</FieldLabel>
                    <FieldInput id="cadastro-abre-dia" type="date" value={abreDia} onChange={(e) => setAbreDia(e.target.value)} required />
                  </FieldGroup>
                  <FieldGroup>
                    <FieldLabel htmlFor="cadastro-abre-hora">Hora</FieldLabel>
                    <FieldInput id="cadastro-abre-hora" type="time" value={abreHora} onChange={(e) => setAbreHora(e.target.value)} required />
                  </FieldGroup>
                  <FieldGroup>
                    <FieldLabel htmlFor="cadastro-fecha-dia">Fecha em</FieldLabel>
                    <FieldInput id="cadastro-fecha-dia" type="date" value={fechaDia} onChange={(e) => setFechaDia(e.target.value)} required />
                  </FieldGroup>
                  <FieldGroup>
                    <FieldLabel htmlFor="cadastro-fecha-hora">Hora</FieldLabel>
                    <FieldInput id="cadastro-fecha-hora" type="time" value={fechaHora} onChange={(e) => setFechaHora(e.target.value)} required />
                  </FieldGroup>
                </LinhaDeDatas>

                {erro && <FormErrorText>{erro}</FormErrorText>}
              </EditSection>
            )}
          </ModalBody>
          <ModalFooter>
            <PageButton $variant="outline" type="button" onClick={onClose}>
              Fechar
            </PageButton>
            <PageButton type="submit" disabled={salvando || carregando}>
              {salvando ? "Salvando…" : link ? "Salvar" : "Gerar link"}
            </PageButton>
          </ModalFooter>
        </FormStack>
        {encerrando && link && (
          <ConfirmarModal
            titulo="Encerrar o link?"
            mensagem="O endereço para de funcionar de vez, mesmo dentro da janela. Quem já se cadastrou continua na lista de membros. Para voltar a receber cadastros será preciso gerar outro link."
            rotuloConfirmar="Encerrar link"
            onCancelar={() => setEncerrando(false)}
            onConfirmar={async () => {
              setEncerrando(false);
              await executar(async () => {
                await encerrarLinkCadastro(link.id, token);
                return null;
              });
            }}
          />
        )}
      </WideModalContent>
    </ModalOverlay>
  );
}
