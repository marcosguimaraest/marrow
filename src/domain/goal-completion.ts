import { getLocalDateString, isValidDateString } from './date-utils';

/**
 * Carimbo de conclusão de uma meta.
 *
 * `completedAt` é sempre um instante ISO 8601 em UTC; `completedLocalDate` é o
 * dia civil (YYYY-MM-DD) usado pela avaliação da recorrência. Os dois campos
 * podem ser gravados a partir de uma única leitura de relógio.
 */
export interface CompletionStamp {
  completedAt: string;
  completedLocalDate: string;
}

const EXPLICIT_ZONED_INSTANT =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|z|[+-]\d{2}:?\d{2})$/;

/**
 * Deriva o dia civil local de um instante e rejeita resultados que não sejam
 * uma data civil de quatro dígitos. Anos extremos (por exemplo, antes de 0000
 * ou depois de 9999) podem produzir `00-1-12-31` ou `10000-01-01`.
 */
function derivedLocalDate(date: Date, explicit?: string): string {
  const localDate = getLocalDateString(date);
  if (!isValidDateString(localDate)) {
    throw new Error(`Instante de conclusão inválido: dia local fora da faixa${explicit ? ` (${explicit})` : ''}`);
  }
  return localDate;
}

/**
 * Resolve o par instante/dia de uma conclusão.
 *
 * Entradas explícitas mantidas por compatibilidade:
 * - `YYYY-MM-DD` é um dia civil informado pelo chamador; o instante real vem
 *   da leitura de relógio da operação, nunca do texto bruto.
 * - Um instante ISO com fuso explícito (`Z` ou offset) é normalizado para UTC
 *   e tem seu dia local derivado do próprio instante. Um datetime sem fuso é
 *   ambíguo e é rejeitado.
 * - Qualquer outro valor é rejeitado antes de qualquer gravação.
 */
export function resolveCompletionStamp(now: Date, explicit?: string): CompletionStamp {
  if (explicit === undefined) {
    return {
      completedAt: now.toISOString(),
      completedLocalDate: derivedLocalDate(now),
    };
  }

  const trimmed = explicit.trim();
  if (isValidDateString(trimmed as unknown)) {
    return {
      completedAt: now.toISOString(),
      completedLocalDate: trimmed,
    };
  }

  const parsed = EXPLICIT_ZONED_INSTANT.test(trimmed) && isValidDateString(trimmed.slice(0, 10) as unknown)
    ? new Date(trimmed)
    : null;
  if (!parsed || Number.isNaN(parsed.getTime())) {
    throw new Error(`Instante de conclusão inválido: ${explicit}`);
  }

  return {
    completedAt: parsed.toISOString(),
    completedLocalDate: derivedLocalDate(parsed, explicit),
  };
}