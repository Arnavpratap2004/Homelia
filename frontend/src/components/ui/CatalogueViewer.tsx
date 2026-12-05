import React, { useState, useEffect, useRef, useCallback, useMemo, useSyncExternalStore } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import {
  ChevronLeft, ChevronRight, ChevronDown, Check,
  Minus, Plus, Download, X, Maximize2, Maximize, PanelLeftClose, PanelLeft, Clock, ChevronsLeft
} from 'lucide-react';
import type { ExpandableCardItem } from './ExpandableCards';
import { editorialImage } from '../../data/storefront';
import './CatalogueViewer.css';
import './CatalogueReader.css';

// PDF.js worker (legacy build, for older Safari and Chrome) served from public/.
// Copy it again from node_modules/pdfjs-dist/legacy/build/ whenever react-pdf is updated.
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface CatalogueViewerProps {
  card: ExpandableCardItem;
  cards: ExpandableCardItem[];
  onClose: () => void;
  onSwitch: (card: ExpandableCardItem) => void;
  appearance?: 'editorial';
}

type LoadedPage = Parameters<NonNullable<React.ComponentProps<typeof Page>['onLoadSuccess']>>[0];
const desktopSidebar = '(min-width: 761px)';
const canShowThumbnails = () => window.matchMedia(desktopSidebar).matches;
const subscribeToWidth = (notify: () => void) => {
  const query = window.matchMedia(desktopSidebar);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

function PageThumbnail({ number, active, width, ratio, onSelect }: {
  number: number; active: boolean; width: number; ratio: number; onSelect: (page: number) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const button = ref.current;
    if (!button) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      root: button.closest('.cv-sidebar'), rootMargin: '160px 0px',
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, []);
  return (
    <button type="button" ref={ref} className={`cv-thumb${active ? ' active' : ''}`} aria-label={`Page ${number}`} aria-current={active ? 'page' : undefined} onClick={() => onSelect(number)}>
      <span className="cv-thumb-canvas" style={{ width, aspectRatio: ratio }} aria-hidden="true">
        {(visible || active) && <Page pageNumber={number} width={width} devicePixelRatio={1} renderTextLayer={false} renderAnnotationLayer={false} loading="" />}
      </span>
      <span className="cv-thumb-num" aria-hidden="true">{number}</span>
    </button>
  );
}

export default function CatalogueViewer({ card, cards, onClose, onSwitch, appearance }: CatalogueViewerProps) {
  const editorial = appearance === 'editorial';
  const desktop = useSyncExternalStore(subscribeToWidth, canShowThumbnails, () => true);
  const viewerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const contentNode = useRef<HTMLDivElement | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [showSidebar, setShowSidebar] = useState(true);
  const sidebarVisible = showSidebar && desktop;
  const [showDropdown, setShowDropdown] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [contentWidth, setContentWidth] = useState(700);
  const [contentHeight, setContentHeight] = useState(500);
  const [pageRatio, setPageRatio] = useState<number | null>(null);
  
  const [pageInput, setPageInput] = useState('1');
  const [zoomInput, setZoomInput] = useState('100');

  useEffect(() => setPageInput(currentPage.toString()), [currentPage]);
  useEffect(() => setZoomInput(Math.round(scale * 100).toString()), [scale]);

  const observerRef = useRef<ResizeObserver | null>(null);

  const contentRef = useCallback((node: HTMLDivElement | null) => {
    contentNode.current = node;
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    
    if (node) {
      observerRef.current = new ResizeObserver((entries) => {
        const w = entries[0].contentRect.width;
        const h = entries[0].contentRect.height;
        // Ignore minor changes (< 25px) like Windows scrollbars appearing/disappearing
        // This prevents the PDF from re-rendering and flashing when scale crosses 100%
        if (w > 0) setContentWidth(prev => Math.abs(w - prev) > 25 ? w : prev);
        if (h > 0) setContentHeight(prev => Math.abs(h - prev) > 25 ? h : prev);
      });
      observerRef.current.observe(node);
    }
  }, []);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef(0);

  const isComingSoon = card.ctaLink === '#';
  const pdfUrl = card.ctaLink;

  // ---- Reset when switching catalogues ----
  useEffect(() => {
    setCurrentPage(1);
    setScale(1);
    setPdfLoading(true);
    setNumPages(0);
    setPageRatio(null);
  }, [pdfUrl]);

  // ---- Click outside dropdown ----
  useEffect(() => {
    if (!showDropdown) return;
    const handleClick = (e: Event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('pointerdown', handleClick);
    document.addEventListener('focusin', handleClick);
    return () => {
      document.removeEventListener('pointerdown', handleClick);
      document.removeEventListener('focusin', handleClick);
    };
  }, [showDropdown]);

  // ---- Scroll active thumbnail into view ----
  useEffect(() => {
    if (!sidebarRef.current) return;
    const activeThumb = sidebarRef.current.querySelector('.cv-thumb.active');
    activeThumb?.scrollIntoView({ block: 'nearest' });
  }, [sidebarVisible, currentPage, numPages]);

  // ---- Navigation ----
  const goToPage = useCallback((page: number) => {
    if (page < 1 || page > numPages || page === currentPage) return;
    setCurrentPage(page);
    contentNode.current?.scrollTo(0, 0);
  }, [numPages, currentPage]);

  const prevPage = useCallback(() => goToPage(currentPage - 1), [goToPage, currentPage]);
  const nextPage = useCallback(() => goToPage(currentPage + 1), [goToPage, currentPage]);

  // ---- Zoom ----
  const zoomIn = useCallback(() => setScale(s => Math.min(s + 0.25, 3)), []);
  const zoomOut = useCallback(() => setScale(s => Math.max(s - 0.25, 0.5)), []);

  // ---- Fullscreen & Close ----
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      viewerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleClose = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    onClose();
  }, [onClose]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (showDropdown) {
          setShowDropdown(false);
          triggerRef.current?.focus();
        } else if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        } else handleClose();
        return;
      }
      if ((event.target instanceof HTMLElement && event.target.matches('input, textarea')) || showDropdown || !numPages) return;
      if (event.key === 'ArrowRight' || (event.key === 'ArrowDown' && scale <= 1)) { event.preventDefault(); nextPage(); }
      if (event.key === 'ArrowLeft' || (event.key === 'ArrowUp' && scale <= 1)) { event.preventDefault(); prevPage(); }
      if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomIn(); }
      if (event.key === '-') { event.preventDefault(); zoomOut(); }
      if (event.key.toLowerCase() === 'f' && !event.ctrlKey && !event.metaKey) toggleFullscreen();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleClose, nextPage, numPages, prevPage, scale, showDropdown, toggleFullscreen, zoomIn, zoomOut]);

  // ---- Touch swipe ----
  const onTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  }, []);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (scale <= 1 && Math.abs(diff) > 60) {
      if (diff > 0) nextPage();
      else prevPage();
    }
  }, [nextPage, prevPage, scale]);

  // ---- Pinch to Zoom (Trackpad) ----
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey && e.target instanceof Node && contentNode.current?.contains(e.target)) {
        e.preventDefault(); // Prevent default browser zoom
        // Use a slightly higher sensitivity for Windows trackpads which often report smaller deltaYs
        const zoomSensitivity = 0.01;
        const delta = -e.deltaY * zoomSensitivity;
        setScale(s => Math.min(Math.max(s + delta, 0.5), 3));
      }
    };

    document.addEventListener('wheel', handleWheel, { passive: false });
    return () => document.removeEventListener('wheel', handleWheel);
  }, []);

  // ---- PDF load success ----
  const onDocumentLoadSuccess = useCallback(({ numPages: n }: { numPages: number }) => {
    setNumPages(n);
    setPdfLoading(false);
  }, []);

  const onPageLoadSuccess = useCallback((page: LoadedPage) => {
    const viewport = page.getViewport({ scale: 1 });
    if (viewport.width && viewport.height) setPageRatio(viewport.width / viewport.height);
  }, []);

  // ---- Calculate optimal page width ----
  const pageWidth = useMemo(() => {
    const PADDING = 0; // The size observed above excludes CSS padding.
    if (!pageRatio) {
      const base = contentWidth - PADDING;
      return Math.max(base, 200);
    }
    
    const containerRatio = (contentWidth - PADDING) / (contentHeight - PADDING);
    let baseWidth;
    
    if (pageRatio > containerRatio) {
      // PDF is wider than container, constrain by width
      baseWidth = contentWidth - PADDING;
    } else {
      // PDF is taller than container, constrain by height
      baseWidth = (contentHeight - PADDING) * pageRatio;
    }
    
    return Math.max(baseWidth, 200);
  }, [contentWidth, contentHeight, pageRatio]);

  const thumbWidth = 70;

  // ---- Dots (max 15 shown) ----
  const maxDots = 15;
  const dotsToShow = useMemo(() => {
    if (numPages <= maxDots) return Array.from({ length: numPages }, (_, i) => i + 1);
    // Show dots around current page
    const half = Math.floor(maxDots / 2);
    let start = Math.max(1, currentPage - half);
    let end = start + maxDots - 1;
    if (end > numPages) { end = numPages; start = Math.max(1, end - maxDots + 1); }
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [numPages, currentPage]);

  const handleSwitch = useCallback((e: React.MouseEvent, c: ExpandableCardItem) => {
    e.stopPropagation();
    if (c.ctaLink === '#') return; // coming soon
    setShowDropdown(false);
    triggerRef.current?.focus();
    onSwitch(c);
  }, [onSwitch]);

  const sidebarContent = sidebarVisible && numPages > 0 && (
    <aside className="cv-sidebar" ref={sidebarRef} aria-label="Page thumbnails">
      {editorial && <div className="cv-sidebar-heading"><span>Pages</span><button type="button" aria-label="Hide page thumbnails" onClick={() => {
        setShowSidebar(false);
        sidebarToggleRef.current?.focus();
      }}><ChevronsLeft size={17} /></button></div>}
      {Array.from({ length: numPages }, (_, index) => index + 1).map(number => (
        <PageThumbnail key={number} number={number} active={number === currentPage} width={editorial ? 132 : thumbWidth} ratio={pageRatio ?? 1.55} onSelect={goToPage} />
      ))}
    </aside>
  );

  const mainPagesContent = useMemo(() => {
    if (editorial) {
      const width = Math.floor(pageWidth * scale);
      const pixelRatio = Math.min(window.devicePixelRatio, 1.5, 4096 / width * Math.min(1, pageRatio ?? 1));
      return currentPage <= numPages && <Page pageNumber={currentPage} width={width} devicePixelRatio={pixelRatio} onLoadSuccess={onPageLoadSuccess} renderTextLayer={false} renderAnnotationLayer={false} loading={<div className="cv-paper-loading" style={{ width, aspectRatio: pageRatio ?? 1.55 }} />} />;
    }
    return [currentPage - 1, currentPage, currentPage + 1]
      .filter((p) => p >= 1 && p <= numPages)
      .map((pg) => (
        <div
          key={pg}
          style={{
            position: pg === currentPage ? 'relative' : 'absolute',
            opacity: pg === currentPage ? 1 : 0,
            pointerEvents: pg === currentPage ? 'auto' : 'none',
            zIndex: pg === currentPage ? 1 : -1,
            visibility: pg === currentPage ? 'visible' : 'hidden',
          }}
        >
          <Page
            pageNumber={pg}
            width={pageWidth}
            onLoadSuccess={pg === currentPage ? onPageLoadSuccess : undefined}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            loading=""
          />
        </div>
      ));
  }, [currentPage, editorial, numPages, pageRatio, pageWidth, onPageLoadSuccess, scale]);

  return (
    <div className={`cv-container${editorial ? ' cv-editorial' : ''}`} ref={viewerRef}>
      {/* Progress bar */}
      {!editorial && numPages > 0 && (
        <div className="cv-progress" style={{ width: `${(currentPage / numPages) * 100}%` }} />
      )}

      {/* ======== HEADER ======== */}
      <header className="cv-header">
        <div className="cv-header-left" ref={dropdownRef}>
          {editorial ? <img className="cv-wordmark" src={editorialImage('homelia-wordmark')} alt="Homelia" width="160" height="70" /> : <div className="cv-brand-icon">H</div>}
          <button type="button" ref={triggerRef} className="cv-cat-trigger" aria-label={`Switch catalogue: ${card.title}`} aria-expanded={showDropdown} onClick={() => setShowDropdown(!showDropdown)}>
            <div className="cv-cat-name-row">
              <h2 className="cv-cat-name">{card.title}</h2>
              <ChevronDown size={14} className={`cv-cat-arrow ${showDropdown ? 'open' : ''}`} />
            </div>
            {!editorial && <div className="cv-cat-label">CATALOGUE PREVIEW</div>}
          </button>

          {showDropdown && (
            <div className="cv-dropdown">
              <div className="cv-dropdown-header">
                <span>{editorial ? 'Switch catalogue' : 'All Catalogues'}</span>
                {!editorial && <span className="cv-dropdown-count">{cards.length}</span>}
              </div>
              <div className="cv-dropdown-list">
                {cards.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`cv-dropdown-item ${c.id === card.id ? 'active' : ''}`}
                    aria-current={c.id === card.id ? 'true' : undefined}
                    onClick={(e) => handleSwitch(e, c)}
                  >
                    {editorial && <img className="cv-catalogue-cover" src={c.previewCover || c.thumbnail} alt="" width="44" height="46" />}
                    <div>
                      <span className={`cv-dropdown-item-name ${c.ctaLink === '#' ? 'dim' : ''}`}>
                        {c.title}
                      </span>
                    </div>
                    {c.ctaLink === '#' ? (
                      <span className="cv-dropdown-badge">Coming Soon</span>
                    ) : c.id === card.id ? (
                      <Check size={14} className="cv-dropdown-check" />
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="cv-controls">
        <div className="cv-sep" />

        <div className="cv-nav-group">
          <button className="cv-btn" onClick={prevPage} disabled={currentPage <= 1 || pdfLoading} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          <span className="cv-page-info">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Page number"
              value={pdfLoading ? '–' : pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
              onBlur={() => setPageInput(currentPage.toString())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const val = parseInt(pageInput);
                  if (!isNaN(val) && val >= 1 && val <= numPages) goToPage(val);
                  else setPageInput(currentPage.toString());
                  e.currentTarget.blur();
                }
              }}
              disabled={pdfLoading}
              className="cv-inline-input"
              style={{ width: `${Math.max(1, pageInput.length)}ch` }}
            />
            <span className="cv-slash">{editorial ? 'of' : '/'}</span>
            <span>{pdfLoading ? '–' : numPages}</span>
          </span>
          <button className="cv-btn" onClick={nextPage} disabled={currentPage >= numPages || pdfLoading} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="cv-sep" />

        <div className="cv-zoom-group">
          <button className="cv-btn" onClick={zoomOut} disabled={scale <= 0.5 || pdfLoading} aria-label="Zoom out">
            <Minus size={14} />
          </button>
          <span className="cv-zoom-label">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Zoom percent"
              value={zoomInput}
              onChange={(e) => setZoomInput(e.target.value.replace(/[^0-9]/g, ''))}
              onBlur={() => setZoomInput(Math.round(scale * 100).toString())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const val = parseInt(zoomInput);
                  if (!isNaN(val)) {
                    setScale(Math.min(Math.max(val / 100, 0.5), 3));
                  } else {
                    setZoomInput(Math.round(scale * 100).toString());
                  }
                  e.currentTarget.blur();
                }
              }}
              disabled={pdfLoading}
              className="cv-inline-input"
              style={{ width: `${Math.max(2, zoomInput.length)}ch` }}
            />
            <span className="cv-percent">%</span>
          </span>
          <button className="cv-btn" onClick={zoomIn} disabled={scale >= 3 || pdfLoading} aria-label="Zoom in">
            <Plus size={14} />
          </button>
        </div>

        {editorial && <div className="cv-view-group">
          <button type="button" className="cv-btn" aria-label="Fit page" title="Fit page" disabled={pdfLoading} onClick={() => {
            setScale(1);
            contentNode.current?.scrollTo(0, 0);
          }}><Maximize size={17} /></button>
          {document.fullscreenEnabled && <button type="button" className="cv-btn" aria-label="Fullscreen" title="Fullscreen" onClick={toggleFullscreen}><Maximize2 size={17} /></button>}
        </div>}
        </div>
        <div className="cv-header-right">
          <button
            ref={sidebarToggleRef}
            className={`cv-sidebar-toggle ${showSidebar ? 'active' : ''}`}
            onClick={() => setShowSidebar(!showSidebar)}
            aria-label="Toggle page thumbnails"
            aria-pressed={sidebarVisible}
          >
            {showSidebar ? <PanelLeftClose size={16} /> : <PanelLeft size={16} />}
          </button>

          <div className="cv-sep" />

          {!isComingSoon && (
            <a href={pdfUrl} download className="cv-download-btn" aria-label="Download PDF">
              <Download size={14} />
              <span>{editorial ? 'Download PDF' : 'DOWNLOAD PDF'}</span>
            </a>
          )}

          <button className="cv-close-btn" onClick={handleClose} aria-label="Close viewer">
            <X size={18} />
          </button>
        </div>
      </header>

      {/* ======== MAIN AREA ======== */}
      <div className="cv-main">
        {isComingSoon ? (
          <div className="cv-coming-soon">
            <Clock size={56} className="cv-coming-soon-icon" />
            <h3>Coming Soon</h3>
            <p>This catalogue will be available shortly.</p>
          </div>
        ) : (
          <Document
            file={pdfUrl}
            suspense={false}
            onLoadSuccess={onDocumentLoadSuccess}
            loading={<div className="cv-loading-container" role="status" aria-label="Loading catalogue"><div className="cv-loading-skeleton" /></div>}
            className="cv-document-wrapper"
            error={
              <div className="cv-coming-soon">
                <X size={56} className="cv-coming-soon-icon" />
                <h3>Unable to Load</h3>
                <p>Could not load this PDF. Please try downloading it instead.</p>
              </div>
            }
          >
            {/* Sidebar Thumbnails */}
            {sidebarContent}

            {/* Page Display */}
            <div
              className="cv-content-area"
              ref={contentRef}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              {pdfLoading ? (
                <div className="cv-loading-container">
                  <div className="cv-loading-skeleton" />
                </div>
              ) : (
                <div className="cv-page-wrapper" style={editorial ? undefined : { position: 'relative', transform: `scale(${scale})`, transformOrigin: 'center center' }}>
                  {mainPagesContent}
                </div>
              )}
            </div>
          </Document>
        )}
      </div>

      {/* ======== FOOTER ======== */}
      {!editorial && <footer className="cv-footer">
        <span className="cv-footer-label">{card.title} · Homelia</span>
        <span className="cv-footer-desc">{card.description}</span>

        {numPages > 0 && (
          <div className="cv-dots">
            {dotsToShow[0] > 1 && <span className="cv-dots-ellipsis">…</span>}
            {dotsToShow.map((pg) => (
              <div
                key={pg}
                className={`cv-dot ${pg === currentPage ? 'active' : ''}`}
                onClick={() => goToPage(pg)}
              />
            ))}
            {dotsToShow[dotsToShow.length - 1] < numPages && <span className="cv-dots-ellipsis">…</span>}
          </div>
        )}

        <span className="cv-footer-tip">
          <kbd>←</kbd> <kbd>→</kbd> navigate · <kbd>F</kbd> fullscreen · <kbd>ESC</kbd> close
        </span>

        <button className="cv-fullscreen-btn" onClick={toggleFullscreen} title="Fullscreen">
          <Maximize2 size={14} />
        </button>
      </footer>}
    </div>
  );
}
