import { useCallback, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { durianCatalogues } from '../../data/durian';
import CataloguePreviewDialog, { openCataloguePreview } from './CataloguePreviewDialog';
import type { ExpandableCardItem } from './ExpandableCards';

const mobileLibrary = '(max-width: 620px)';
const getBooksPerPage = () => window.matchMedia(mobileLibrary).matches ? 1 : 3;
const subscribeToWidth = (notify: () => void) => {
    const query = window.matchMedia(mobileLibrary);
    query.addEventListener('change', notify);
    return () => query.removeEventListener('change', notify);
};

export default function DurianCatalogueLibrary() {
    const pageSize = useSyncExternalStore(subscribeToWidth, getBooksPerPage, () => 3);
    const [position, setPosition] = useState(0);
    const [active, setActive] = useState<ExpandableCardItem | null>(null);
    const start = Math.floor(position / pageSize) * pageSize;
    const end = Math.min(start + pageSize, durianCatalogues.length);
    const count = start + 1 === end ? `${end} of ${durianCatalogues.length}` : `${start + 1}–${end} of ${durianCatalogues.length}`;
    const closePreview = useCallback(() => setActive(null), []);

    return (
        <section id="durian-catalogues" className="du-library du-section store-wrap" aria-labelledby="du-library-title">
            <div className="du-library-head">
                <div>
                    <h2 id="du-library-title">Durian catalogue <em>library</em></h2>
                    <p>Open a catalogue to preview its finishes.</p>
                </div>
                <div className="du-library-controls" role="group" aria-label="Catalogue pages">
                    <p className="du-library-count" aria-live="polite">{count}</p>
                    <button type="button" aria-label="Previous catalogues" aria-controls="du-catalogue-shelf" disabled={start === 0} onClick={() => setPosition(start - pageSize)}><ArrowLeft size={20} /></button>
                    <button type="button" aria-label="Next catalogues" aria-controls="du-catalogue-shelf" disabled={end === durianCatalogues.length} onClick={() => setPosition(end)}><ArrowRight size={20} /></button>
                </div>
            </div>
            <div className="du-catalogue-shelf" id="du-catalogue-shelf">
                {durianCatalogues.slice(start, end).map(book => (
                    <article className="du-book" key={book.id}>
                        <img src={book.thumbnail} alt="" width="494" height="562" decoding="async" />
                        <div className="du-book-copy">
                            <h3>{book.title}</h3>
                            <p>{book.description}</p>
                            <a className="editorial-link du-book-link" href={book.ctaLink} onClick={event => openCataloguePreview(event, book, setActive)} aria-label={`Preview ${book.title} catalogue`}>Preview catalogue <ArrowRight size={18} /></a>
                        </div>
                    </article>
                ))}
            </div>
            {active && <CataloguePreviewDialog book={active} books={durianCatalogues} onClose={closePreview} onSwitch={setActive} />}
        </section>
    );
}
