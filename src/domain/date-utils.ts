/**
 * Retorna a representação textual de data no formato YYYY-MM-DD
 * baseada estritamente no fuso horário local do ambiente do usuário.
 *
 * Evita o bug de virada antecipada do dia em fusos com offset negativo (ex: UTC-3 Brasil),
 * onde `new Date().toISOString()` vira o dia às 21:00.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Valida uma data civil real no formato estrito YYYY-MM-DD.
 * Rejeita datas impossíveis (ex.: 2026-02-30), horários embutidos e anos
 * de quatro dígitos fora da faixa civil, incluindo 0000-0099.
 */
export function isValidDateString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;

  const maxDay = month === 2 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[month - 1];
  return day <= maxDay;
}

/**
 * Uma data civil pura já é local. Um instante só é considerado confiável
 * quando traz explicitamente o fuso (Z ou offset); valores ambíguos como
 * `0`, `2026` ou `2026-10` não viram data de reparo.
 */
const UNAMBIGUOUS_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|z|[+-]\d{2}:?\d{2})$/;

/**
 * Deriva a data civil local de um created_at legado confiável.
 * Instantes ISO com fuso são convertidos para o fuso local da migração;
 * datas civis puras (YYYY-MM-DD) são preservadas como já locais.
 * Qualquer outro texto (inclusive `0` ou timestamps ambíguos) é rejeitado.
 */
export function deriveLocalDateFromCreatedAt(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return isValidDateString(trimmed) ? trimmed : null;
  }

  if (!UNAMBIGUOUS_TIMESTAMP.test(trimmed)) {
    return null;
  }

  if (!isValidDateString(trimmed.slice(0, 10))) {
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return getLocalDateString(parsed);
}
