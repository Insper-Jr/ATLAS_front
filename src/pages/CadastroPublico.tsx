import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { Mail, User } from "lucide-react";
import { useLogoInsperJr } from "@/lib/logo-insper-jr";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { enviarCadastroPublico, getFormularioPublico, type FormularioPublico } from "@/lib/cadastro-link";
import { formatarDataHora, paraDataUtc } from "@/lib/projetos";
import {
  AuthPageWrapper,
  LoginRightPanel,
  LoginFormWrapper,
  LoginHeaderBlock,
  LoginFormLogoWrap,
  LoginBrandLogo,
  LoginFormSubtitle,
  LoginAuthForm,
  LoginFieldGroup,
  LoginInputWrapper,
  LoginIconWrapper,
  LoginSubmitButton,
  LoginErrorMessage,
  LoginSuccessMessage,
  LoginForgotLink,
} from "./Auth.styled";
import { CadastroOpcao, CadastroOpcoes, CadastroSelect, CadastroTitulo } from "./FormularioCadastro.styled";

const SEMESTRES_GRADUACAO = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * A página que o link de cadastro abre. Pública: quem chega aqui ainda não
 * tem conta, e o token do link é a única chave.
 *
 * Os campos são os do "Adicionar membro" da diretoria. Tudo é obrigatório,
 * menos núcleo. A posição aparece marcada como consultor e não se escolhe:
 * o link não é para liderança, e o servidor grava consultor de qualquer jeito.
 */
export function CadastroPublico() {
  const insperJrLogo = useLogoInsperJr("horizontal");
  const { token = "" } = useParams<{ token: string }>();

  const [formulario, setFormulario] = useState<FormularioPublico | null>(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [aindaNaoAbriu, setAindaNaoAbriu] = useState(false);

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [semestre, setSemestre] = useState("");
  const [frenteIds, setFrenteIds] = useState<number[]>([]);
  const [nucleoIds, setNucleoIds] = useState<number[]>([]);

  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<{ nome: string; email: string; email_enviado: boolean } | null>(null);

  useEffect(() => {
    let vivo = true;
    getFormularioPublico(token)
      .then((f) => {
        if (!vivo) return;
        setFormulario(f);
        setAindaNaoAbriu(paraDataUtc(f.abre_em).getTime() > Date.now());
      })
      .catch(() => vivo && setNaoEncontrado(true));
    return () => {
      vivo = false;
    };
  }, [token]);

  function alternarFrente(id: number) {
    setFrenteIds((atual) => (atual.includes(id) ? atual.filter((f) => f !== id) : [...atual, id]));
  }

  function alternarNucleo(id: number) {
    setNucleoIds((atual) => (atual.includes(id) ? atual.filter((n) => n !== id) : [...atual, id]));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");
    if (!semestre) return setErro("Escolha o semestre da graduação.");
    if (frenteIds.length === 0) return setErro("Escolha ao menos uma frente.");

    setEnviando(true);
    try {
      setFeito(
        await enviarCadastroPublico(token, {
          nome: nome.trim(),
          email: email.trim(),
          semestre_graduacao: Number(semestre),
          frente_ids: frenteIds,
          nucleo_ids: nucleoIds,
        }),
      );
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível enviar o cadastro");
    } finally {
      setEnviando(false);
    }
  }

  function conteudo() {
    if (naoEncontrado) {
      return (
        <LoginErrorMessage>
          Este link de cadastro não existe ou foi encerrado. Peça um link novo para a diretoria.
        </LoginErrorMessage>
      );
    }
    if (!formulario) return <LoginFormSubtitle>Carregando...</LoginFormSubtitle>;

    if (feito) {
      return (
        <>
          <LoginSuccessMessage>
            {feito.email_enviado
              ? `Cadastro feito, ${feito.nome.split(" ")[0]}. Enviamos uma senha provisória para ${feito.email}. Entre com ela e escolha a sua senha no primeiro acesso.`
              : `Cadastro feito, ${feito.nome.split(" ")[0]}, mas não conseguimos enviar o e-mail com a senha provisória para ${feito.email}. Avise a diretoria para reenviar a sua senha.`}
          </LoginSuccessMessage>
          <LoginForgotLink to="/login">Ir para o login</LoginForgotLink>
        </>
      );
    }

    if (!formulario.aberto) {
      return (
        <LoginErrorMessage>
          {aindaNaoAbriu
            ? `O formulário de cadastro ainda não abriu. Previsto para ${formatarDataHora(formulario.abre_em)}.`
            : "O formulário de cadastro está fechado. Fale com a diretoria se você ainda precisa se cadastrar."}
        </LoginErrorMessage>
      );
    }

    const frentes = formulario.frentes ?? [];
    const nucleos = formulario.nucleos ?? [];

    return (
      <LoginAuthForm onSubmit={handleSubmit}>
        <LoginFieldGroup>
          <Label htmlFor="cadastro-nome">Nome</Label>
          <LoginInputWrapper>
            <LoginIconWrapper>
              <User size={16} />
            </LoginIconWrapper>
            <Input
              id="cadastro-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome completo"
              maxLength={150}
              required
              autoFocus
            />
          </LoginInputWrapper>
        </LoginFieldGroup>

        <LoginFieldGroup>
          <Label htmlFor="cadastro-email">E-mail pessoal</Label>
          <LoginInputWrapper>
            <LoginIconWrapper>
              <Mail size={16} />
            </LoginIconWrapper>
            <Input
              id="cadastro-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@email.com"
              maxLength={150}
              required
            />
          </LoginInputWrapper>
        </LoginFieldGroup>

        <LoginFieldGroup role="radiogroup" aria-labelledby="cadastro-posicao-rotulo">
          <Label id="cadastro-posicao-rotulo">Posição na plataforma</Label>
          <CadastroOpcoes>
            <CadastroOpcao>
              <input type="radio" name="cadastro-posicao" checked readOnly />
              Consultor(a)
            </CadastroOpcao>
          </CadastroOpcoes>
        </LoginFieldGroup>

        <LoginFieldGroup>
          <Label htmlFor="cadastro-semestre">Semestre da graduação</Label>
          <CadastroSelect id="cadastro-semestre" value={semestre} onChange={(e) => setSemestre(e.target.value)} required>
            <option value="">Escolha</option>
            {SEMESTRES_GRADUACAO.map((n) => (
              <option key={n} value={n}>
                {n}º semestre
              </option>
            ))}
          </CadastroSelect>
        </LoginFieldGroup>

        <LoginFieldGroup role="group" aria-labelledby="cadastro-frentes-rotulo">
          <Label id="cadastro-frentes-rotulo">Frentes</Label>
          <CadastroOpcoes>
            {frentes.map((f) => (
              <CadastroOpcao key={f.id}>
                <input type="checkbox" checked={frenteIds.includes(f.id)} onChange={() => alternarFrente(f.id)} />
                {f.nome}
              </CadastroOpcao>
            ))}
          </CadastroOpcoes>
        </LoginFieldGroup>

        {nucleos.length > 0 && (
          <LoginFieldGroup role="group" aria-labelledby="cadastro-nucleos-rotulo">
            <Label id="cadastro-nucleos-rotulo">Núcleos (opcional)</Label>
            <CadastroOpcoes>
              {nucleos.map((n) => (
                <CadastroOpcao key={n.id}>
                  <input type="checkbox" checked={nucleoIds.includes(n.id)} onChange={() => alternarNucleo(n.id)} />
                  {n.nome}
                </CadastroOpcao>
              ))}
            </CadastroOpcoes>
          </LoginFieldGroup>
        )}

        {erro && <LoginErrorMessage>{erro}</LoginErrorMessage>}

        <LoginSubmitButton type="submit" size="lg" disabled={enviando}>
          {enviando ? "Enviando..." : "Enviar cadastro"}
        </LoginSubmitButton>
      </LoginAuthForm>
    );
  }

  return (
    <AuthPageWrapper>
      <LoginRightPanel>
        <LoginFormWrapper>
          <LoginHeaderBlock>
            <LoginFormLogoWrap>
              <LoginBrandLogo src={insperJrLogo} alt="Insper Jr." />
            </LoginFormLogoWrap>
            <CadastroTitulo>Bem-vindo ao ATLAS</CadastroTitulo>
            <LoginFormSubtitle>
              {feito ? "Cadastro feito." : "Cadastre-se aqui para entrar na plataforma da Insper Jr."}
            </LoginFormSubtitle>
          </LoginHeaderBlock>
          {conteudo()}
        </LoginFormWrapper>
      </LoginRightPanel>
    </AuthPageWrapper>
  );
}
