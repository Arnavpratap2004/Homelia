import { lazy, Suspense, useEffect, useRef, type MouseEvent } from 'react';
import { X } from 'lucide-react';
import type { ExpandableCardItem } from './ExpandableCards';
import './CataloguePreviewDialog.css';

const CatalogueViewer = lazy(() => import('./CatalogueViewer'));

export function openCataloguePreview(event: MouseEvent<HTMLAnchorElement>, book: ExpandableCardItem, onOpen: (book: ExpandableCardItem) => void) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onOpen(book);
}

export default function CataloguePreviewDialog({ book, books, onClose, onSwitch }: {
    book: ExpandableCardItem;
    books: ExpandableCardItem[];
    onClose: () => void;
    onSwitch: (book: ExpandableCardItem) => void;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        const opener = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        dialog.showModal();
        document.body.style.overflow = 'hidden';
        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
            if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
        };
    }, []);

    return (
        <dialog ref={ref} className="catalogue-preview-dialog" aria-label={`${book.title} catalogue preview`} onCancel={event => {
            event.preventDefault();
            onClose();
        }}>
            <Suspense fallback={
                <div className="catalogue-preview-loading">
                    <p role="status">Opening {book.title}…</p>
                    <a href={book.ctaLink} download>Download PDF</a>
                    <button type="button" onClick={onClose} aria-label="Close preview"><X size={22} aria-hidden="true" /></button>
                </div>
            }>
                <CatalogueViewer card={book} cards={books} onClose={onClose} onSwitch={onSwitch} appearance="editorial" />
            </Suspense>
        </dialog>
    );
}
