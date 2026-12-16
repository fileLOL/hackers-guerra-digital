import { cards, Card } from './cards';

export type Mode = 'DUEL' | 'CAMPAIGN' | 'SURVIVAL';
export type Unit = Card & { hp: number; owner: 'player' | 'ai'; shield: number };
export type Game = {
  mode: Mode; stage: number; playerMaxHp: number; aiMaxHp: number;
  playerHp: number; aiHp: number; energy: number; maxEnergy: number; turn: number;
  hand: Card[]; aiHand: Card[]; playerBoard: Unit[]; aiBoard: Unit[]; deck: Card[];
  log: string[]; over: boolean; winner?: 'player' | 'ai';
};

export function newGame(seed = Date.now(), mode: Mode = 'DUEL', stage = 1, carriedHp?: number): Game {
  let x = seed >>> 0;
  const rand = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
  const deck = [...cards].sort(() => rand() - .5).slice(0, 40);
  const playerMaxHp = mode === 'SURVIVAL' ? 24 : mode === 'CAMPAIGN' ? 32 : 30;
  const aiMaxHp = mode === 'DUEL' ? 30 : mode === 'CAMPAIGN' ? 18 + stage * 2 : 14 + stage * 3;
  const openingEnergy = mode === 'DUEL' ? 1 : 2;
  return {
    mode, stage, playerMaxHp, aiMaxHp, playerHp: Math.min(carriedHp ?? playerMaxHp, playerMaxHp), aiHp: aiMaxHp,
    energy: openingEnergy, maxEnergy: openingEnergy, turn: 1,
    hand: deck.splice(0, 5), aiHand: deck.splice(0, 5), playerBoard: [], aiBoard: [], deck,
    log: [mode === 'DUEL' ? 'DUEL TÀCTIC: nuclis equilibrats. Bona caça, operador.' : mode === 'CAMPAIGN' ? `MISSIÓ ${stage}: completa l’objectiu per desbloquejar el següent sector.` : `ONA ${stage}: cada victòria obre una onada més difícil. La integritat del nucli es conserva.`],
    over: false,
  };
}

export function playCard(g: Game, id: string): Game {
  if (g.over) return g;
  const hand = [...g.hand], i = hand.findIndex(c => c.id === id);
  if (i < 0) throw Error('Carta no trobada a la mà.');
  const c = hand[i];
  if (c.cost > g.energy) throw Error('Energia insuficient.');
  hand.splice(i, 1);
  const n = { ...g, hand, energy: g.energy - c.cost, playerBoard: [...g.playerBoard], aiBoard: [...g.aiBoard], log: [...g.log] };
  if (c.kind === 'PROTOCOL') resolve(n, c, 'player');
  else n.playerBoard.push({ ...c, hp: c.health, owner: 'player', shield: 0 });
  n.log.unshift(`Has desplegat ${c.name}.`);
  return n;
}

function resolve(g: Game, c: Card, owner: 'player' | 'ai') {
  const power = owner === 'ai' && g.mode !== 'DUEL' ? 2 + Math.floor((g.stage - 1) / 3) : 2;
  if (c.effect === 'DAMAGE') { if (owner === 'player') g.aiHp -= 2; else g.playerHp -= power; }
  if (c.effect === 'HEAL') { if (owner === 'player') g.playerHp = Math.min(g.playerMaxHp, g.playerHp + 2); else g.aiHp = Math.min(g.aiMaxHp, g.aiHp + power); }
  if (c.effect === 'SHIELD') { const b = owner === 'player' ? g.playerBoard : g.aiBoard; if (b.length) b[b.length - 1].shield += 2; }
  if (c.effect === 'DRAW') { const h = owner === 'player' ? g.hand : g.aiHand; if (g.deck.length) h.push(g.deck.pop()!); }
}

export function endTurn(g: Game): Game {
  if (g.over) return g;
  const n = { ...g, playerBoard: g.playerBoard.map(u => ({ ...u })), aiBoard: g.aiBoard.map(u => ({ ...u })), hand: [...g.hand], aiHand: [...g.aiHand], deck: [...g.deck], log: [...g.log] };
  for (const u of n.playerBoard) {
    let d = u.attack;
    for (const foe of n.aiBoard) { if (d <= 0) break; const b = Math.min(foe.shield, d); foe.shield -= b; d -= b; foe.hp -= d; d = 0; }
    if (d > 0) n.aiHp -= d;
  }
  n.aiBoard = n.aiBoard.filter(u => u.hp > 0);
  if (n.aiHp <= 0) { n.over = true; n.winner = 'player'; n.log.unshift('NUCLI RIVAL COMPROMÈS. VICTÒRIA.'); return n; }
  n.maxEnergy = Math.min(10, n.maxEnergy + 1); n.energy = n.maxEnergy; n.turn++;
  n.hand.push(...n.deck.splice(0, 1)); n.aiHand.push(...n.deck.splice(0, 1));
  const ai = n.aiHand.filter(c => c.cost <= n.maxEnergy).sort((a, b) => a.cost - b.cost).pop();
  if (ai) {
    n.aiHand = n.aiHand.filter(c => c.id !== ai.id);
    if (ai.kind === 'PROTOCOL') resolve(n, ai, 'ai');
    else {
      const bonus = n.mode === 'DUEL' ? 0 : Math.floor((n.stage - 1) / (n.mode === 'SURVIVAL' ? 2 : 3));
      n.aiBoard.push({ ...ai, attack: ai.attack + bonus, hp: ai.health + bonus, owner: 'ai', shield: 0 });
    }
    n.log.unshift(`IA desplega ${ai.name}.`);
  }
  for (const u of n.aiBoard) {
    let d = u.attack;
    for (const p of n.playerBoard) { if (d <= 0) break; const b = Math.min(p.shield, d); p.shield -= b; d -= b; p.hp -= d; d = 0; }
    if (d > 0) n.playerHp -= d;
  }
  n.playerBoard = n.playerBoard.filter(u => u.hp > 0);
  if (n.playerHp <= 0) { n.playerHp = 0; n.over = true; n.winner = 'ai'; n.log.unshift('EL TEU NUCLI HA CAIGUT.'); }
  n.log.unshift(`TORN ${n.turn} — energia restaurada.`);
  return n;
}
