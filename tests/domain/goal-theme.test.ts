import { describe, it, expect } from 'vitest';
import { getGoalThemeClasses, getMilestoneThemeClasses } from '../../src/domain/goal-theme';
import type { GoalColorTheme } from '../../src/domain/goal';

describe('getGoalThemeClasses', () => {
  it('retorna tema padrão FOREST quando o tema for indefinido ou desconhecido', () => {
    const defaultTheme = getGoalThemeClasses(undefined);
    expect(defaultTheme.cardBg).toBe('bg-forest-dark text-surface-bright');
    expect(defaultTheme.progressFill).toBe('bg-forest-dark');
    expect(defaultTheme.badgeProgress).toBe('bg-forest-dark text-surface-bright');
    expect(defaultTheme.progressIndicator).toBe('text-forest-container');

    const unknownTheme = getGoalThemeClasses('UNKNOWN' as GoalColorTheme);
    expect(unknownTheme.cardBg).toBe('bg-forest-dark text-surface-bright');
    expect(unknownTheme.progressFill).toBe('bg-forest-dark');
    expect(unknownTheme.badgeProgress).toBe('bg-forest-dark text-surface-bright');
  });

  it('retorna classes corretas para o tema FOREST', () => {
    const theme = getGoalThemeClasses('FOREST');
    expect(theme.cardBg).toBe('bg-forest-dark text-surface-bright');
    expect(theme.progressFill).toBe('bg-forest-dark');
    expect(theme.badgeProgress).toBe('bg-forest-dark text-surface-bright');
    expect(theme.badgeCat).toContain('bg-forest-container');
    expect(theme.badgeCheck).toContain('text-forest-dark');
    expect(theme.titleText).toBe('text-surface-bright');
    expect(theme.descText).toBe('text-primary-fixed-dim');
    expect(theme.footerCheck).toBe('text-primary-fixed');
    expect(theme.footerTelemetry).toBe('text-primary-fixed');
    expect(theme.progressIndicator).toBe('text-forest-container');
  });

  it('retorna classes corretas para o tema AMBER', () => {
    const theme = getGoalThemeClasses('AMBER');
    expect(theme.cardBg).toBe('bg-amber-gold text-ink-black');
    expect(theme.progressFill).toBe('bg-amber-gold');
    expect(theme.badgeProgress).toBe('bg-amber-gold text-ink-black');
    expect(theme.badgeCat).toContain('bg-ink-black');
    expect(theme.badgeCheck).toContain('text-amber-gold');
    expect(theme.titleText).toBe('text-ink-black');
    expect(theme.descText).toBe('text-ink-black/80');
    expect(theme.footerCheck).toBe('text-ink-black');
    expect(theme.footerTelemetry).toBe('text-ink-black');
    expect(theme.progressIndicator).toBe('text-ink-black');
  });

  it('retorna classes corretas para o tema TERRACOTTA', () => {
    const theme = getGoalThemeClasses('TERRACOTTA');
    expect(theme.cardBg).toBe('bg-terracotta text-surface-bright');
    expect(theme.progressFill).toBe('bg-terracotta');
    expect(theme.badgeProgress).toBe('bg-terracotta text-surface-bright');
    expect(theme.badgeCat).toContain('bg-terracotta-dark');
    expect(theme.badgeCheck).toContain('text-terracotta');
    expect(theme.titleText).toBe('text-surface-bright');
    expect(theme.descText).toBe('text-secondary-fixed');
    expect(theme.footerCheck).toBe('text-amber-gold');
    expect(theme.footerTelemetry).toBe('text-amber-gold');
    expect(theme.progressIndicator).toBe('text-terracotta');
  });

  it('retorna classes corretas para o tema INK', () => {
    const theme = getGoalThemeClasses('INK');
    expect(theme.cardBg).toBe('bg-ink-black text-surface-bright');
    expect(theme.progressFill).toBe('bg-ink-black');
    expect(theme.badgeProgress).toBe('bg-ink-black text-surface-bright');
    expect(theme.badgeCat).toContain('bg-on-surface-variant');
    expect(theme.badgeCheck).toContain('text-ink-black');
    expect(theme.titleText).toBe('text-surface-bright');
    expect(theme.descText).toBe('text-surface-container-highest');
    expect(theme.footerCheck).toBe('text-amber-gold');
    expect(theme.footerTelemetry).toBe('text-amber-gold');
    expect(theme.progressIndicator).toBe('text-ink-black');
  });
});

describe('getMilestoneThemeClasses (existing palette characterization)', () => {
  it.each([
    ['FOREST', 'bg-forest-dark text-surface-bright', 'bg-forest-dark'],
    ['AMBER', 'bg-amber-gold text-ink-black', 'bg-amber-gold'],
    ['TERRACOTTA', 'bg-terracotta text-surface-bright', 'bg-terracotta'],
    ['INK', 'bg-ink-black text-surface-bright', 'bg-ink-black'],
  ])('keeps the bicolor %s header and solid progress palette', (name, headerBg, progressBg) => {
    const theme = getMilestoneThemeClasses(name);
    expect(theme.headerBg).toBe(headerBg);
    expect(theme.progressBg).toBe(progressBg);
    expect(theme.dotBg).toBe(progressBg);
    expect(theme.badgeBg).toContain('bg-');
    expect(theme.accentText).toContain('text-');
  });

  it('falls back to FOREST for missing or unknown themes', () => {
    expect(getMilestoneThemeClasses()).toEqual(getMilestoneThemeClasses('FOREST'));
    expect(getMilestoneThemeClasses('UNKNOWN')).toEqual(getMilestoneThemeClasses('FOREST'));
  });
});
