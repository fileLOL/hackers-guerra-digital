import { describe, it, expect } from 'vitest';
import { newGame, playCard, endTurn } from './engine';
import { cards } from './cards';

describe('combat engine', () => {
  it('provides 120 distinct cards in four factions', () => {
    expect(cards).toHaveLength(120);
    expect(new Set(cards.map(c => c.name)).size).toBe(120);
    expect(new Set(cards.map(c => c.faction)).size).toBe(4);
  });
  it('starts a duel with 5 cards and 30 core HP', () => {
    const g = newGame(42);
    expect(g.hand).toHaveLength(5);
    expect(g.playerHp).toBe(30);
  });
  it('gives campaign, survival, and duel distinct rules and scaling', () => {
    const duel = newGame(42, 'DUEL');
    const campaign = newGame(42, 'CAMPAIGN', 1);
    const survival1 = newGame(42, 'SURVIVAL', 1);
    const survival3 = newGame(42, 'SURVIVAL', 3);
    expect(campaign.aiHp).toBeLessThan(duel.aiHp);
    expect(campaign.energy).toBeGreaterThan(duel.energy);
    expect(survival1.playerMaxHp).toBeLessThan(duel.playerMaxHp);
    expect(survival3.aiHp).toBeGreaterThan(survival1.aiHp);
  });
  it('rejects unaffordable cards and spends energy', () => {
    let g = newGame(13);
    g.energy = 0;
    expect(() => playCard(g, g.hand[0].id)).toThrow('Energia insuficient');
    g.energy = 10;
    g = playCard(g, g.hand[0].id);
    expect(g.hand).toHaveLength(4);
  });
  it('advances energy, turn and AI actions', () => {
    const g = endTurn(newGame(11));
    expect(g.turn).toBe(2);
    expect(g.maxEnergy).toBe(2);
    expect(g.log.some(s => s.includes('IA desplega'))).toBe(true);
  });
});
