import { displayMm } from '../../shared/console/format';
import { formatAngle } from './angle';
import type { PcdHole } from './math';

interface HoleTableProps {
  holes: readonly PcdHole[];
  selected: number;
  onSelect: (index: number) => void;
}

export function HoleTable({ holes, selected, onSelect }: HoleTableProps) {
  return (
    <section className="pcd-holes-area" aria-labelledby="pcd-holes-title">
      <h2 id="pcd-holes-title" className="ctr-hidden">
        Súradnice dier
      </h2>
      <table className="pcd-holes">
        <thead>
          <tr>
            <th scope="col">Diera</th>
            <th scope="col">Uhol (°)</th>
            <th scope="col">X (mm)</th>
            <th scope="col">Y (mm)</th>
          </tr>
        </thead>
        <tbody>
          {holes.map((hole, i) => (
            // The button's click bubbles here, so the keyboard works too.
            <tr key={hole.number} data-active={i === selected || undefined} onClick={() => onSelect(i)}>
              <th scope="row">
                <button
                  type="button"
                  aria-label={`Vybrať dieru ${hole.number}`}
                  aria-pressed={i === selected}
                >
                  {hole.number}
                </button>
              </th>
              <td>{formatAngle(hole.angleDeg)}</td>
              <td>{displayMm(hole.xMm)}</td>
              <td>{displayMm(hole.yMm)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
