import type { GoalColorTheme } from './goal';

export interface GoalThemeClasses {
  cardBg: string;
  progressFill: string;
  badgeCat: string;
  badgeType: string;
  badgeCheck: string;
  badgeProgress: string;
  titleText: string;
  descText: string;
  borderDivider: string;
  footerCheck: string;
  footerStatus: string;
  footerTelemetry: string;
  progressIndicator: string;
}

export function getGoalThemeClasses(theme?: GoalColorTheme | string): GoalThemeClasses {
  switch (theme) {
    case 'AMBER':
      return {
        cardBg: 'bg-amber-gold text-ink-black',
        progressFill: 'bg-amber-gold',
        badgeCat: 'bg-ink-black text-surface-bright',
        badgeType: 'bg-ink-black/80 text-amber-gold',
        badgeCheck: 'bg-ink-black text-amber-gold',
        badgeProgress: 'bg-amber-gold text-ink-black',
        titleText: 'text-ink-black',
        descText: 'text-ink-black/80',
        borderDivider: 'border-ink-black/25',
        footerCheck: 'text-ink-black',
        footerStatus: 'text-ink-black',
        footerTelemetry: 'text-ink-black',
        progressIndicator: 'text-ink-black',
      };
    case 'TERRACOTTA':
      return {
        cardBg: 'bg-terracotta text-surface-bright',
        progressFill: 'bg-terracotta',
        badgeCat: 'bg-terracotta-dark text-secondary-fixed',
        badgeType: 'bg-[#5b2207] text-secondary-fixed',
        badgeCheck: 'bg-surface-bright text-terracotta',
        badgeProgress: 'bg-terracotta text-surface-bright',
        titleText: 'text-surface-bright',
        descText: 'text-secondary-fixed',
        borderDivider: 'border-white/20',
        footerCheck: 'text-amber-gold',
        footerStatus: 'text-surface-bright',
        footerTelemetry: 'text-amber-gold',
        progressIndicator: 'text-terracotta',
      };
    case 'INK':
      return {
        cardBg: 'bg-ink-black text-surface-bright',
        progressFill: 'bg-ink-black',
        badgeCat: 'bg-on-surface-variant text-surface-bright',
        badgeType: 'bg-surface-container text-ink-black',
        badgeCheck: 'bg-surface-bright text-ink-black',
        badgeProgress: 'bg-ink-black text-surface-bright',
        titleText: 'text-surface-bright',
        descText: 'text-surface-container-highest',
        borderDivider: 'border-white/20',
        footerCheck: 'text-amber-gold',
        footerStatus: 'text-surface-bright',
        footerTelemetry: 'text-amber-gold',
        progressIndicator: 'text-ink-black',
      };
    case 'FOREST':
    default:
      return {
        cardBg: 'bg-forest-dark text-surface-bright',
        progressFill: 'bg-forest-dark',
        badgeCat: 'bg-forest-container text-surface-bright',
        badgeType: 'bg-[#002110] text-primary-fixed-dim',
        badgeCheck: 'bg-surface-bright text-forest-dark',
        badgeProgress: 'bg-forest-dark text-surface-bright',
        titleText: 'text-surface-bright',
        descText: 'text-primary-fixed-dim',
        borderDivider: 'border-white/20',
        footerCheck: 'text-primary-fixed',
        footerStatus: 'text-surface-bright',
        footerTelemetry: 'text-primary-fixed',
        progressIndicator: 'text-forest-container',
      };
  }
}

export interface MilestoneThemeClasses {
  headerBg: string;
  badgeBg: string;
  accentText: string;
  progressBg: string;
  dotBg: string;
}

export function getMilestoneThemeClasses(theme?: string): MilestoneThemeClasses {
  const goalTheme = getGoalThemeClasses(theme);
  switch (theme) {
    case 'AMBER':
      return {
        headerBg: goalTheme.cardBg,
        badgeBg: 'bg-ink-black text-surface-bright',
        accentText: 'text-ink-black font-extrabold',
        progressBg: goalTheme.progressFill,
        dotBg: goalTheme.progressFill,
      };
    case 'TERRACOTTA':
      return {
        headerBg: goalTheme.cardBg,
        badgeBg: 'bg-terracotta-dark text-secondary-fixed',
        accentText: 'text-amber-gold font-extrabold',
        progressBg: goalTheme.progressFill,
        dotBg: goalTheme.progressFill,
      };
    case 'INK':
      return {
        headerBg: goalTheme.cardBg,
        badgeBg: 'bg-on-surface-variant text-surface-bright',
        accentText: 'text-amber-gold font-extrabold',
        progressBg: goalTheme.progressFill,
        dotBg: goalTheme.progressFill,
      };
    case 'FOREST':
    default:
      return {
        headerBg: goalTheme.cardBg,
        badgeBg: 'bg-forest-container text-primary-fixed',
        accentText: 'text-amber-gold font-extrabold',
        progressBg: goalTheme.progressFill,
        dotBg: goalTheme.progressFill,
      };
  }
}
