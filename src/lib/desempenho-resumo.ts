import { apiFetch } from "@/lib/api";
import type { DesempenhoResumo } from "@/types/desempenho";

export function getResumoDesempenho(token: string) {
  return apiFetch<DesempenhoResumo>("/desempenho/resumo", { token });
}
