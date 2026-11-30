/**
 * Retorna a representação textual de data no formato YYYY-MM-DD
 * baseada estritamente no fuso horário local do ambiente do usuário.
 *
 * Evita o bug de virada antecipada do dia em fusos com offset negativo (ex: UTC-3 Brasil),
 * onde `new Date().toISOString()` vira o dia às 21:00.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Valida uma data civil real no formato estrito YYYY-MM-DD.
 * Rejeita datas impossíveis (ex.: 2026-02-30) e horários embutidos.
 */
export function isValidDateString(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;

  const daysInMonth = new Date(year, month, 0).getDate();
  return day <= daysInMonth;
}

/**
 * Deriva a data civil local de um created_at legado confiável.
 * Instantes ISO são convertidos para o fuso local da migração; datas civis
 * puras (YYYY-MM-DD) são preservadas como já locais.
 */
export function deriveLocalDateFromCreatedAt(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return isValidDateString(trimmed) ? trimmed : null;
  }

  const civilPrefix = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (civilPrefix && !isValidDateString(civilPrefix[1])) {
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return getLocalDateString(parsed);
}
