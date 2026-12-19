import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { gattaniFinishes, gattaniFinishPath, gattaniImage } from '../data/gattani';
import './GattaniFinishGrid.css';

export default function GattaniFinishGrid({ finishes = gattaniFinishes }: { finishes?: ReadonlyArray<(typeof gattaniFinishes)[number]> }) {
    return (
        <ul className="gattani-finish-grid">
            {finishes.map(finish => (
                <li key={finish.id}>
                    <Link to={gattaniFinishPath(finish)} className="gattani-finish-card">
                        <span className="gattani-finish-photo">
                            <img src={gattaniImage(finish.id)} alt={finish.alt} width={finish.size[0]} height={finish.size[1]} loading="lazy" decoding="async" />
                        </span>
                        <span className="gattani-finish-label">{finish.name} <ArrowRight size={24} strokeWidth={1.25} aria-hidden="true" /></span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
