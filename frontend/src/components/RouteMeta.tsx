import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { headTags, pageMeta } from '../data/seo';

/**
 * Keeps the title, description, canonical link and structured data in <head> in step with the
 * current page. The build writes the same tags into each page's HTML (see vite.config.ts), so
 * crawlers that don't run JavaScript see them too.
 */
export default function RouteMeta() {
    const { pathname, search } = useLocation();

    useEffect(() => {
        const head = document.head;
        const markers = [...head.childNodes].filter((node): node is Comment => node.nodeType === Node.COMMENT_NODE);
        const start = markers.find(node => node.data.trim() === 'page-meta');
        const end = markers.find(node => node.data.trim() === '/page-meta');
        if (!start || !end) return;

        while (start.nextSibling && start.nextSibling !== end) start.nextSibling.remove();
        const fragment = document.createRange().createContextualFragment(headTags(pageMeta(pathname, search)));
        head.insertBefore(fragment, end);
    }, [pathname, search]);

    return null;
}
