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
