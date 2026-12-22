import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  definirCriarTarefasMcp,
  desconectarMcp,
  getMinhasConexoesMcp,
  getStatusMcp,
  type ConexaoMcp,
  type StatusMcp,
} from "@/lib/mcp";
import {
  PageCard,
  PageCardHeader,
  PageCardTitle,
  PageCardContent,
  PageButtonSm,
  EmptyText,
} from "@/styles/page.styled";
import { formatarData, formatarDataHora } from "@/lib/projetos";
import { Explicacao } from "@/pages/MeuPerfil.styled";
import { ToggleRow } from "@/pages/Membros.styled";
import { FormErrorText } from "@/pages/Bancas.styled";

// Os carimbos do backend são UTC sem "Z": `formatarDataHora` é quem sabe
// ler e mostrar no relógio de Brasília. `new Date(iso)` cru mostrava 3h a mais.
function quando(iso: string | null): string {
  if (!iso) return "ainda não usado";
  return formatarDataHora(iso).replace(" ", " às ");
}

/**
 * O card "Claude conectado" do Meu perfil (2026-11-24).
 *
 * Mostra as conexões vivas do Claude da pessoa com o ATLAS e deixa
 * desconectar. Some inteiro quando o conector não está ligado no ambiente
 * (`/mcp/status`), para não anunciar algo que não existe.
 *
 * Criar tarefas (2026-12-21) é um segundo sim, por conexão: a pessoa
 * autorizou o Claude a ler, e só passa a gravar se ela marcar a caixa aqui.
 * A caixa só aparece quando o ambiente oferece a ação.
 */
export function ClaudeConectado() {
  const { token } = useAuth();
  const [status, setStatus] = useState<StatusMcp | null>(null);
  const [conexoes, setConexoes] = useState<ConexaoMcp[]>([]);
  const [erro, setErro] = useState("");
  const [removendo, setRemovendo] = useState<number | null>(null);
  const [mudando, setMudando] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;
    let ativo = true;
    (async () => {
      try {
        const s = await getStatusMcp(token);
        if (!ativo) return;
        setStatus(s);
        if (s.ativo) {
          const lista = await getMinhasConexoesMcp(token);
          if (ativo) setConexoes(lista);
        }
      } catch {
        if (ativo) setStatus({ ativo: false, url: null });
      }
    })();
    return () => {
      ativo = false;
    };
  }, [token]);

  if (!status?.ativo || !token) return null;

  async function desconectar(id: number) {
    if (!token) return;
    setErro("");
    setRemovendo(id);
    try {
      await desconectarMcp(id, token);
      setConexoes((atual) => atual.filter((c) => c.id !== id));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível desconectar");
    } finally {
      setRemovendo(null);
    }
  }

  async function definirCriarTarefas(id: number, permitir: boolean) {
    if (!token) return;
    setErro("");
    setMudando(id);
    try {
      const atualizada = await definirCriarTarefasMcp(id, permitir, token);
      setConexoes((atual) => atual.map((c) => (c.id === id ? { ...c, pode_criar_tarefas: atualizada.pode_criar_tarefas } : c)));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível mudar a permissão");
    } finally {
      setMudando(null);
    }
  }

  return (
    <PageCard>
      <PageCardHeader>
        <PageCardTitle>Claude conectado</PageCardTitle>
      </PageCardHeader>
      <PageCardContent>
        <Explicacao>
          Para o seu Claude consultar o ATLAS (seus projetos, o acervo, as fichas da Tool Box, seus pontos),
          adicione um conector personalizado no Claude com este endereço e autorize com o seu login:
          <br />
          <code>{status.url}</code>
          <br />O Claude só lê, sempre com a sua visão do ATLAS. Desconectar aqui derruba o acesso na hora.
          {status.criar_tarefas && (
            <>
              <br />
              Se você marcar "Permitir criar tarefas", ele também cria tarefas no kanban dos seus projetos, em seu
              nome. Antes de criar ele mostra a lista e espera o seu ok: leia, porque a tarefa sai com o seu nome e
              é você quem explica à equipe. Editar, mover, concluir e apagar continuam só no ATLAS.
            </>
          )}
        </Explicacao>
        {conexoes.length === 0 ? (
          <EmptyText>Nenhum Claude conectado.</EmptyText>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.5rem" }}>
            {conexoes.map((c) => (
              <li
                key={c.id}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}
              >
                <span>
                  <strong>{c.cliente}</strong> · conectado em {formatarData(c.criado_em)} · último uso:{" "}
                  {quando(c.ultimo_uso_em)}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                  {status.criar_tarefas && (
                    <ToggleRow>
                      <input
                        type="checkbox"
                        checked={c.pode_criar_tarefas}
                        disabled={mudando === c.id}
                        onChange={(e) => void definirCriarTarefas(c.id, e.target.checked)}
                      />
                      Permitir criar tarefas
                    </ToggleRow>
                  )}
                  <PageButtonSm type="button" $variant="outline" disabled={removendo === c.id} onClick={() => void desconectar(c.id)}>
                    {removendo === c.id ? "Desconectando…" : "Desconectar"}
                  </PageButtonSm>
                </span>
              </li>
            ))}
          </ul>
        )}
        {erro && <FormErrorText>{erro}</FormErrorText>}
      </PageCardContent>
    </PageCard>
  );
}
