import { useEffect, useRef, useState } from 'react';
import type { PlayerBattleStats } from '../../data/encounters';
import { gameStore, useGame, type BattleStage } from '../core/gameStore';
import { COMMAND_INFO, type Command } from './battle';
import { groupCanUse, REMEDY_HEAL, standing, type GroupCommand, type GroupState } from './group';
import { useTouchDevice } from '../input/touch';
import { useSettings } from '../settings/settings';
import { statsForLevel } from './growth';
import { menuStep } from './menuNav';

/** A line on a battle menu: a command, the Items submenu, an item, or Back. */
type Entry = GroupCommand | 'items' | 'back';
type Menu = 'main' | 'items';

/** The main menu: Sweeping Light and River Ward appear once Adrian knows them. */
function commandsFor(player: PlayerBattleStats): Entry[] {
  return ['attack', 'skill', ...(player.sweep ? (['sweep'] as const) : []), ...(player.ward ? (['ward'] as const) : []), 'defend', 'items'];
}
const ITEM_ENTRIES: Entry[] = ['remedy', 'tonic', 'back'];
const entriesOf = (menu: Menu, player: PlayerBattleStats) => (menu === 'items' ? ITEM_ENTRIES : commandsFor(player));

/** Can this line be chosen now? */
function usableEntry(state: GroupState, player: PlayerBattleStats, entry: Entry): boolean {
  if (state.phase !== 'command') return false;
  if (entry === 'back') return true;
  if (entry === 'items') return state.items.remedy + state.items.tonic > 0;
  return groupCanUse(state, entry, player);
}

function labelOf(entry: Entry, state: GroupState, player: PlayerBattleStats): string {
  switch (entry) {
    case 'skill':
      return `${COMMAND_INFO.skill.label} ×${state.skillCharges}`;
    case 'sweep':
      return player.sweep?.name ?? 'Sweeping Light';
    case 'ward':
      return `${COMMAND_INFO.ward.label} ×${state.wardCharges}`;
    case 'items':
      return 'Items';
    case 'remedy':
      return `Remedy ×${state.items.remedy}`;
    case 'tonic':
      return `Tonic ×${state.items.tonic}`;
    case 'back':
      return 'Back';
    default:
      return COMMAND_INFO[entry].label;
  }
}

function helpOf(entry: Entry, player: PlayerBattleStats): string {
  switch (entry) {
    case 'sweep':
      return `A wide arc of light: ${player.sweep?.damage ?? 0} damage to every enemy. Uses one ${player.skillName}; cannot break armour.`;
    case 'items':
      return 'Use a Remedy or a Tonic. It takes your turn.';
    case 'remedy':
      return `Recover ${REMEDY_HEAL} HP. Takes your turn.`;
    case 'tonic':
      return `Restore one use of ${player.skillName}. Takes your turn.`;
    case 'back':
      return 'Back to the commands.';
    default:
      return COMMAND_INFO[entry].help(player);
  }
}

/** How long each automatic stage stays on screen before moving on (ms). */
const STAGE_DELAY: Partial<Record<BattleStage, number>> = {
  intro: 1900,
  player_action: 1150,
  enemy_action: 1150,
  waiting: 50, // only resolves in Wait mode (the player switched from Active mid-fight)
};

const CONFIRM_KEYS = new Set(['KeyE', 'Enter', 'Space', 'NumpadEnter']);
const UP_KEYS = new Set(['ArrowUp', 'KeyW']);
const DOWN_KEYS = new Set(['ArrowDown', 'KeyS']);
const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const BACK_KEYS = new Set(['Escape', 'Backspace']);
const AIMED = new Set<Entry>(['attack', 'skill']);

/** Battle interface: status panels, command menu, battle log, result screens. */
export function BattleHud() {
  const battle = useGame((s) => s.battle);
  const paused = useGame((s) => s.paused);
  const touch = useTouchDevice();
  const [selected, setSelected] = useState<Entry>('attack');
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const [menu, setMenu] = useState<Menu>('main');
  const menuRef = useRef(menu);
  menuRef.current = menu;
  /** Opens a menu on its first usable line; coming back from Items, the cursor returns to Items. */
  const openMenu = (next: Menu) => {
    const b = gameStore.getState().battle;
    setMenu(next);
    if (b) setSelected(next === 'main' ? 'items' : (entriesOf(next, b.player).find((e) => usableEntry(b.state, b.player, e)) ?? 'back'));
  };
  /** Choosing which enemy an aimed command hits (only with two or more standing). */
  const [aim, setAim] = useState<{ cmd: Command; enemy: number } | null>(null);
  const aimRef = useRef(aim);
  aimRef.current = aim;
  const active = useSettings((s) => s.battleTime === 'active');

  /** Runs a command: at once, or after a target is chosen when there is a choice. */
  const choose = (entry: Entry) => {
    const s = gameStore.getState();
    const b = s.battle;
    if (!b || b.stage !== 'command' || !usableEntry(b.state, b.player, entry)) return;
    if (entry === 'items') return openMenu('items');
    if (entry === 'back') return openMenu('main');
    const up = standing(b.state);
    if (AIMED.has(entry) && up.length > 1) setAim({ cmd: entry as Command, enemy: up[0] });
    else s.chooseCommand(entry);
  };
  const confirmAim = (enemy: number) => {
    const a = aimRef.current;
    if (!a) return;
    setAim(null);
    gameStore.getState().chooseCommand(a.cmd, enemy);
  };

  const stage = battle?.stage;
  const state = battle?.state;

  // Automatic pacing of non-interactive stages (held while paused).
  useEffect(() => {
    const delay = stage ? STAGE_DELAY[stage] : undefined;
    if (delay === undefined || paused) return;
    const t = setTimeout(() => gameStore.getState().advanceBattle(), delay);
    return () => clearTimeout(t);
  }, [stage, battle?.seq, paused]);

  // Target choice and the Items submenu end when the command stage does
  // (Adrian acted, or an enemy acts first in Active mode).
  useEffect(() => {
    if (stage !== 'command') {
      setAim(null);
      setMenu('main');
    }
  }, [stage]);

  // Active battle time: the bars fill in real time.
  useEffect(() => {
    if (!active || !battle) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      if (!document.hidden) gameStore.getState().tickBattle((now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [active, !battle]);

  // Never leave the cursor on a command that has become unavailable.
  useEffect(() => {
    if (!battle || !state || stage !== 'command') return;
    const entries = entriesOf(menu, battle.player);
    if (!entries.includes(selected) || !usableEntry(state, battle.player, selected)) {
      setSelected(entries.find((e) => usableEntry(state, battle.player, e)) ?? 'attack');
    }
  }, [battle, state, stage, selected, menu]);

  // Keyboard controls.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const s = gameStore.getState();
      const b = s.battle;
      if (!b || s.paused) return;
      const entries = entriesOf(menuRef.current, b.player);
      const dir = UP_KEYS.has(e.code) ? 'up' : DOWN_KEYS.has(e.code) ? 'down' : LEFT_KEYS.has(e.code) ? 'left' : RIGHT_KEYS.has(e.code) ? 'right' : null;

      const a = aimRef.current;
      if (b.stage === 'command' && a) {
        const up = standing(b.state);
        if (LEFT_KEYS.has(e.code) || RIGHT_KEYS.has(e.code)) {
          e.preventDefault();
          const step = LEFT_KEYS.has(e.code) ? -1 : 1;
          setAim({ ...a, enemy: up[(up.indexOf(a.enemy) + step + up.length) % up.length] ?? up[0] });
        } else if (CONFIRM_KEYS.has(e.code)) {
          e.preventDefault();
          confirmAim(a.enemy);
        }
        return; // Esc and Backspace are handled by `onBack`, before the pause menu sees them
      }
      if (b.stage === 'command') {
        if (dir) {
          e.preventDefault();
          setSelected((cur) => menuStep(entries, (entry) => usableEntry(b.state, b.player, entry), cur, dir));
        } else if (CONFIRM_KEYS.has(e.code)) {
          e.preventDefault();
          choose(selectedRef.current);
        }
        return;
      }
      if (!CONFIRM_KEYS.has(e.code)) return;
      e.preventDefault();
      if (b.stage === 'defeat') s.retryBattle();
      else s.advanceBattle(); // continue after victory, or skip the wait on messages
    };
    // Going back from target choice or the Items submenu runs in the capture phase, so Esc doesn't also open the pause
    // menu. Everything else stays in the bubble phase, after the game's action-key handler: a key
    // that closes the Victory screen must not also be read as "skip the next line of dialogue".
    const onBack = (e: KeyboardEvent) => {
      const inSubmenu = !!aimRef.current || menuRef.current === 'items';
      if (!inSubmenu || !BACK_KEYS.has(e.code) || gameStore.getState().paused) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (aimRef.current) setAim(null);
      else openMenu('main');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keydown', onBack, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', onBack, true);
    };
  }, []);

  if (!battle || !state) return null;
  const { encounter, player } = battle;
  const suffix = (i: number) => (i === 0 ? '' : `-${i}`);
  const showTutorial = encounter.tutorial && state.round === 1 && stage === 'command';
  const showTip = !encounter.tutorial && !!encounter.tip && state.round === 1 && stage === 'command';

  return (
    <div className={`battle-ui${active ? ' live' : ''}`} data-testid="battle-ui">
      {stage === 'intro' && <div className="battle-flash" />}

      <div className={`battle-enemies${battle.enemies.length > 1 ? ' many' : ''}`}>
        {battle.enemies.map((def, i) => {
          const e = state.enemies[i];
          const aimed = aim?.enemy === i;
          return (
            <div
              key={i}
              className={`battle-status enemy pixel-panel${e.out ? ' out' : ''}${aimed ? ' aimed' : ''}`}
              data-testid={`enemy-status${suffix(i)}`}
            >
              {aim && !e.out && (
                <button
                  type="button"
                  className="battle-target"
                  data-testid={`target${suffix(i)}`}
                  aria-label={`Target ${def.enemyName}`}
                  onMouseEnter={() => setAim({ ...aim, enemy: i })}
                  onClick={() => confirmAim(i)}
                />
              )}
              <div className="battle-name">
                {aimed && <span aria-hidden="true">▶ </span>}
                {def.enemyName}
              </div>
              <HpBar hp={e.hp} max={e.maxHp} testId={`enemy-hp${suffix(i)}`} enemy />
              <Gauge value={e.out ? 0 : e.gauge} testId={`enemy-gauge${suffix(i)}`} />
              {e.armored && (
                <div className="battle-armored" data-testid={`enemy-armored${suffix(i)}`}>
                  Armoured
                </div>
              )}
              {e.charging && (
                <div className="battle-charging" data-testid={`enemy-charging${suffix(i)}`}>
                  Charging a heavy blow!
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="battle-bottom">
        <div className="battle-status player pixel-panel" data-testid="player-status">
          <div className="battle-name">Adrian</div>
          <HpBar hp={state.playerHp} max={state.playerMaxHp} testId="player-hp" />
          <Gauge value={state.playerGauge} testId="player-gauge" />
          <div className="battle-charges" title="Radiant Strike uses left">
            {player.skillName}{' '}
            {Array.from({ length: player.skillCharges }, (_, i) => (
              <span key={i} className={i < state.skillCharges ? 'pip on' : 'pip'}>◆</span>
            ))}
          </div>
          {player.ward && (
            <div className="battle-charges" title="River Ward uses left">
              {player.ward.name}{' '}
              {Array.from({ length: player.ward.charges }, (_, i) => (
                <span key={i} className={i < state.wardCharges ? 'pip on' : 'pip'}>◆</span>
              ))}
            </div>
          )}
          {state.warded && <div className="battle-guard battle-ward" data-testid="warded">Warded</div>}
          {state.defending && <div className="battle-guard">Guarding</div>}
        </div>

        <div className="battle-message pixel-panel" data-testid="battle-message" aria-live="polite">
          {aim ? (
            <div data-testid="target-prompt">
              Choose a target for {COMMAND_INFO[aim.cmd].label}: {battle.enemies[aim.enemy]?.enemyName}.
              <div className="battle-help">
                {touch ? 'Tap an enemy.' : '← → to pick, E to confirm, Esc to go back.'}{' '}
                <button type="button" className="battle-back" onClick={() => setAim(null)}>
                  Back
                </button>
              </div>
            </div>
          ) : (
            battle.message
          )}
          {stage === 'command' && !aim && (
            <div className="battle-help">{helpOf(selected, player)}</div>
          )}
        </div>

        <div
          className={`battle-menu pixel-panel${entriesOf(menu, player).length > 4 ? ' wide' : ''}`}
          role="menu"
          aria-label={menu === 'items' ? 'Items' : 'Battle commands'}
        >
          {entriesOf(menu, player).map((entry) => {
            const usable = stage === 'command' && usableEntry(state, player, entry);
            const id = entry === 'remedy' || entry === 'tonic' ? `item-${entry}` : entry === 'back' ? 'items-back' : `cmd-${entry}`;
            return (
              <button
                key={entry}
                role="menuitem"
                className={`battle-cmd${selected === entry && stage === 'command' ? ' selected' : ''}`}
                disabled={!usable}
                aria-disabled={!usable}
                data-testid={id}
                onMouseEnter={() => usable && setSelected(entry)}
                onClick={() => {
                  setSelected(entry);
                  choose(entry);
                }}
              >
                {labelOf(entry, state, player)}
              </button>
            );
          })}
        </div>
      </div>

      {showTip && (
        <div className="battle-tutorial pixel-panel" data-testid="battle-tip">
          <strong>Tip</strong> · {encounter.tip}
        </div>
      )}

      {showTutorial && (
        <div className="battle-tutorial pixel-panel" data-testid="battle-tutorial">
          <strong>Battle basics</strong> ·{' '}
          {touch ? (
            <>Tap one action per turn. </>
          ) : (
            <>
              Choose one action per turn with <kbd>↑</kbd>
              <kbd>↓</kbd> and <kbd>E</kbd>.{' '}
            </>
          )}
          <b>Attack</b> deals {player.attack}.{' '}
          <b>{player.skillName}</b> deals {player.skillDamage} but has only{' '}
          {player.skillCharges} uses. <b>Defend</b> halves the next hit.
        </div>
      )}

      {stage === 'victory' && (
        <div className="battle-result victory" data-testid="battle-victory">
          <div className="battle-result-title">Victory</div>
          {battle.spoils && (
            <div className="battle-spoils">
              {battle.spoils.xp > 0 && <div data-testid="battle-xp">+{battle.spoils.xp} XP</div>}
              {battle.spoils.levelAfter > battle.spoils.levelBefore && (
                <div className="battle-levelup" data-testid="battle-levelup">
                  Level {battle.spoils.levelAfter}! Max HP +{statsForLevel(battle.spoils.levelAfter).maxHp - statsForLevel(battle.spoils.levelBefore).maxHp}
                  {battle.spoils.learned.map((art) => (
                    <div key={art}>Adrian learns {art}.</div>
                  ))}
                </div>
              )}
              {battle.spoils.items.length > 0 && (
                <div data-testid="battle-found">Found: {battle.spoils.items.map((i) => (i === 'remedy' ? 'Remedy' : 'Tonic')).join(', ')}</div>
              )}
            </div>
          )}
          <button className="battle-cmd selected" onClick={() => gameStore.getState().advanceBattle()}>
            Continue <kbd>E</kbd>
          </button>
        </div>
      )}
      {stage === 'defeat' && (
        <div className="battle-result defeat" data-testid="battle-defeat">
          <div className="battle-result-title">Defeat</div>
          <p>The oath is not broken. Rise and face the test again.</p>
          <button
            className="battle-cmd selected"
            data-testid="retry-battle"
            onClick={() => gameStore.getState().retryBattle()}
          >
            Retry Battle <kbd>E</kbd>
          </button>
        </div>
      )}
    </div>
  );
}

/** Time bar: the fighter acts when it is full. */
function Gauge({ value, testId }: { value: number; testId: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="hp-row">
      <span className="hp-label">Time</span>
      <div className="hp-bar gauge" role="meter" aria-label="Time bar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} data-testid={testId}>
        <div className={`gauge-fill${pct >= 100 ? ' full' : ''}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function HpBar({ hp, max, enemy, testId }: { hp: number; max: number; enemy?: boolean; testId: string }) {
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  const low = pct <= 30;
  return (
    <div className="hp-row">
      <span className="hp-label">HP</span>
      <div className="hp-bar" role="meter" aria-valuenow={hp} aria-valuemin={0} aria-valuemax={max}>
        <div
          className={`hp-fill${enemy ? ' enemy' : ''}${low ? ' low' : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="hp-num" data-testid={testId}>
        {hp}/{max}
      </span>
    </div>
  );
}
