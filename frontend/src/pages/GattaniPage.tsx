import { ArrowUpRight } from 'lucide-react';
import { useLayoutEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import GattaniFinishGrid from '../components/GattaniFinishGrid';
import { gattani, gattaniApplications, gattaniImage, gattaniQuotePath } from '../data/gattani';
import { catalogueRequestPath, highPriority } from '../data/storefront';
import './GattaniPage.css';

export default function GattaniPage() {
    const { hash } = useLocation();
    // The lazy route may mount after the global scroll handler first looks for a deep link.
    useLayoutEffect(() => {
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }, [hash]);

    return (
        <div className="gattani-page">
            <section className="gattani-hero" aria-labelledby="gattani-title">
                <div className="gattani-hero-copy">
                    <nav aria-label="Breadcrumb" className="gattani-breadcrumb">
                        <Link to="/#featured-brand">Brands</Link><span aria-hidden="true">/</span><span aria-current="page">Gattani</span>
                    </nav>
                    <div className="gattani-rule" />
                    <h1 id="gattani-title">Gattani<br />Laminates</h1>
                    <p>{gattani.tagline}</p>
                    <div className="gattani-actions">
                        <Link to={catalogueRequestPath} className="gattani-button">Request Catalogue</Link>
                        <Link to={gattaniQuotePath} className="gattani-text-link">Get a Quote <ArrowUpRight size={17} aria-hidden="true" /></Link>
                    </div>
                </div>
                <picture className="gattani-hero-photo">
                    <source media="(max-width: 720px)" srcSet={gattaniImage('kitchen-hero-mobile')} width="790" height="492" />
                    <img src={gattaniImage('kitchen-hero')} width="1086" height="492" {...highPriority} decoding="async" alt="Sunlit kitchen with walnut cabinetry, olive tall units and a stone island" />
                </picture>
            </section>

            <section className="gattani-section gattani-library" id="gattani-finishes" aria-labelledby="gattani-finishes-title">
                <div className="gattani-section-head">
                    <div><p className="gattani-kicker">01 / The Material Library</p><h2 id="gattani-finishes-title">Explore finishes</h2></div>
                    <p className="gattani-note">Illustrative finishes</p>
                </div>
                <GattaniFinishGrid />
            </section>

            <section className="gattani-section gattani-applications" id="gattani-applications" aria-labelledby="gattani-applications-title">
                <div className="gattani-section-head">
                    <div><p className="gattani-kicker">02 / By Application</p><h2 id="gattani-applications-title">See it in a space.</h2><div className="gattani-rule" /></div>
                </div>
                <div className="gattani-application-grid">
                    {gattaniApplications.map(item => (
                        <figure key={item.id} id={`gattani-${item.id}`}>
                            <img src={gattaniImage(item.id)} width={item.width} height="348" alt={item.alt} loading="lazy" decoding="async" />
                            <figcaption>{item.name}</figcaption>
                        </figure>
                    ))}
                </div>
                <p className="gattani-note">Illustrative interiors</p>
            </section>

            <section className="gattani-section gattani-catalogue" id="gattani-catalogue" aria-labelledby="gattani-catalogue-title">
                <div className="gattani-section-head">
                    <div><p className="gattani-kicker">03 / Catalogue Library</p><h2 id="gattani-catalogue-title">Find your finish.</h2><div className="gattani-rule" /></div>
                </div>
                <div className="gattani-catalogue-card">
                    <img src={gattaniImage('catalogue')} width="545" height="305" alt="Cream, walnut and olive laminate samples stacked in sunlight" loading="lazy" decoding="async" />
                    <div className="gattani-catalogue-copy">
                        <h3>Plywood &amp; Laminates</h3>
                        <p>Ask for the latest Gattani manufacturer catalogue.</p>
                        <Link to={catalogueRequestPath} className="gattani-text-link">Request latest laminate catalogue <ArrowUpRight size={19} aria-hidden="true" /></Link>
                        <Link to="/catalog" className="gattani-catalogue-browse">Browse laminates <ArrowUpRight size={16} aria-hidden="true" /></Link>
                    </div>
                </div>
            </section>

            <section className="gattani-project" aria-labelledby="gattani-project-title">
                <div className="gattani-project-inner">
                    <h2 id="gattani-project-title">Planning a project?</h2>
                    <Link className="gattani-button" to={gattaniQuotePath}>Request a Gattani Quote</Link>
                </div>
            </section>
        </div>
    );
}
