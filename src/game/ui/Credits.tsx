/**
 * Credits (Phase 10.5), from docs/ASSET_REGISTER.md: every asset is original and
 * made in code, so the credits are the studio, the AI tool, and the code libraries.
 */
import { MenuList } from './MenuList';

export const STUDIO = 'Project J Studio';

/** Every runtime dependency in package.json, by its display name (a unit test keeps this complete). */
export const LIBRARIES: Record<string, string> = {
  react: 'React',
  'react-dom': 'React DOM',
  three: 'three.js',
  '@react-three/fiber': 'React Three Fiber',
  '@react-three/drei': 'Drei',
  '@react-three/postprocessing': 'React Postprocessing (with postprocessing)',
  zustand: 'Zustand',
};

export const CREDITS: [role: string, who: string][] = [
  ['Created and directed by', STUDIO],
  ['Story, code, pixel art and music', `Made with Claude Code (Anthropic), under ${STUDIO}'s direction`],
  ['Art and sound', 'All original, drawn and synthesized in code. No third-party art, audio or fonts.'],
  ['Built with', [...Object.values(LIBRARIES), 'Vite', 'TypeScript'].join(' · ')],
];

export function Credits({ onBack }: { onBack: () => void }) {
  return (
    <div className="menu-panel pixel-panel credits" data-testid="credits" role="dialog" aria-label="Credits">
      <div className="menu-title">Paladin: Legacy of the White Rajah</div>
      <dl className="credits-list">
        {CREDITS.map(([role, who]) => (
          <div key={role}>
            <dt>{role}</dt>
            <dd>{who}</dd>
          </div>
        ))}
      </dl>
      <p className="credits-note">
        A work of fiction set in an imagined, alternate-history Sarawak. Its monarchy, Paladin order and events are invented and do not depict real history.
      </p>
      <p className="credits-thanks">Thank you for playing.</p>
      <MenuList label="Credits" onBack={onBack} items={[{ id: 'credits-back', label: 'Back', onSelect: onBack }]} />
    </div>
  );
}
