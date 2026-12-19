import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { productsApi } from '../api';
import ProductCard from '../components/ProductCard';
import GattaniFinishGrid from '../components/GattaniFinishGrid';
import { gattani, gattaniApplications, gattaniImage } from '../data/gattani';
import type { Product } from '../data/products';
import { catalogueRequestPath, editorialImage, highPriority, moods, storefrontProducts } from '../data/storefront';
import './Home.css';

const stats = [['3', 'Finish families'], ['Gattani', 'Featured brand'], ['1,000+', 'Projects']];
const projectLinks = [
    { name: 'Bulk orders', description: 'Get volume pricing for larger orders.', to: '/bulk-order' },
    { name: 'Request a quote', description: 'Share your finishes and quantities for a project price.', to: '/request-quote' },
    { name: 'Request a catalogue', description: 'Ask for the latest Gattani catalogue.', to: catalogueRequestPath },
];
const benefits = [
    ['Featured brand', gattani.name],
    ['Dealer pricing', 'For bulk orders'],
    ['Expert support', 'Material and project guidance'],
    ['GST invoicing', 'For business purchases'],
];
const stories = [
    { name: 'Rajesh Kumar', role: 'Interior Designer, Mumbai', quote: 'The quality is exceptional. Their curated collection made our selection process effortless, and the bulk pricing is unmatched.' },
    { name: 'Priya Sharma', role: 'Architect, Delhi', quote: 'Two years of consistent quality and service. The sample service is fantastic—clients love seeing the actual textures.' },
    { name: 'Amit Mehta', role: 'Contractor, Bangalore', quote: 'Quick delivery and genuine products. The quote system saves considerable time on large commercial projects.' },
];

function Scene({ name, priority = false }: { name: string; priority?: boolean }) {
    return (
        <picture className="home-scene">
            <source media="(max-width: 650px)" srcSet={editorialImage(`${name}-mobile`)} />
            <img src={editorialImage(name)} alt="" {...(priority ? highPriority : {})} loading={priority ? 'eager' : 'lazy'} decoding="async" />
        </picture>
    );
}

function Home() {
    const [featured, setFeatured] = useState<Product[]>([]);
    const [storyIndex, setStoryIndex] = useState(1);
    const story = stories[storyIndex];

    useEffect(() => {
        let cancelled = false;
        productsApi.list({ brand: gattani.apiBrand, featured: true, limit: 3 }).then(response => {
            if (!cancelled && response.success) setFeatured(storefrontProducts(response.data).slice(0, 3));
        }).catch(() => { /* Keep the illustrative finishes available offline. */ });
        return () => { cancelled = true; };
    }, []);

    return (
        <div className="home-editorial">
            <div className="home-opening">
                <section className="home-hero" aria-labelledby="home-hero-title">
                    <Scene name="walnut-interior" priority />
                    <div className="home-hero-inner store-wrap">
                        <div className="home-hero-copy">
                            <p className="home-eyebrow">Decorative laminates</p>
                            <h1 id="home-hero-title">Crafted for<br /><em>quiet living.</em></h1>
                            <p className="home-hero-subheading">Premium laminates, Sunmica, plywood and complete interior solutions in Patna. Authorised distributor of Durian and Rockstar Laminates.</p>
                            <div className="home-actions">
                                <Link to="/catalog" className="home-primary">Explore laminates <ArrowRight size={18} /></Link>
                                <Link to={catalogueRequestPath} className="editorial-link">Request catalogue</Link>
                            </div>
                        </div>
                        <Link to="/catalog?texture=woodgrains" className="home-hotspot">
                            <img src={editorialImage('walnut-swatch')} alt="" width="52" height="52" />
                            <span>Walnut woodgrain</span><ArrowRight size={19} />
                        </Link>
                    </div>
                </section>

                <section className="home-stats store-wrap" aria-label="Homelia at a glance">
                    {stats.map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
                </section>
            </div>

            <section className="home-split home-samples" aria-labelledby="home-samples-title">
                <img src={editorialImage('laminate-samples')} alt="A hand lifting a walnut laminate sheet to reveal oak and stone finishes" loading="lazy" decoding="async" />
                <div className="home-split-copy">
                    <h2 id="home-samples-title">The art of <em>considered</em> design.</h2>
                    <p>See how a grain catches the light. Feel the difference between a soft matte and an open-pore finish.</p>
                    <Link to="/sample-order" className="editorial-link">Request a sample <ArrowRight size={21} /></Link>
                </div>
            </section>

            <section className="home-moods store-wrap" aria-labelledby="home-moods-title">
                <div className="home-section-head">
                    <h2 id="home-moods-title">Explore by mood</h2>
                    <Link to="/catalog" className="editorial-link">View all laminates <ArrowRight size={19} /></Link>
                </div>
                <div className="home-mood-grid">
                    {moods.map(mood => (
                        <Link to={`/catalog?mood=${mood.id}`} key={mood.id} className="home-mood-card">
                            <div className="home-mood-image"><img src={editorialImage(`mood-${mood.id}`)} alt={mood.alt} loading="lazy" decoding="async" /></div>
                            <div className="home-mood-label">
                                <h3>{mood.title}</h3>
                                <div className="home-swatches" aria-hidden="true">
                                    {[1, 2, 3].map(swatch => <img key={swatch} src={editorialImage(`swatch-${mood.id}-${swatch}`)} alt="" loading="lazy" width="34" height="34" />)}
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            <section className="home-gattani" id="featured-brand" aria-labelledby="home-gattani-title">
                <div className="home-gattani-art"><img src={gattaniImage('feature')} width="1227" height="483" alt="" loading="lazy" decoding="async" /></div>
                <div className="home-gattani-inner store-wrap">
                    <div className="home-gattani-copy">
                        <p className="home-gattani-kicker">Featured Brand</p>
                        <h2 id="home-gattani-title">{gattani.name}</h2>
                        <p className="home-gattani-lead">Woodgrains, matte and gloss finishes.</p>
                        <div className="home-gattani-actions">
                            <Link to={gattani.path} className="home-primary">Explore Gattani</Link>
                            <Link to={catalogueRequestPath} className="editorial-link">Request catalogue</Link>
                        </div>
                    </div>
                </div>
                <p className="home-gattani-note">Illustrative finishes</p>
            </section>

            <section className="home-featured store-wrap" aria-labelledby="home-featured-title">
                <div className="home-section-head">
                    <h2 id="home-featured-title">Featured collection</h2>
                    <Link to="/catalog" className="editorial-link">View all laminates <ArrowRight size={19} /></Link>
                </div>
                {featured.length ? <div className="home-featured-grid">
                    {featured.map(product => <ProductCard key={product.id} product={product} />)}
                </div> : <><p className="home-finish-note">Illustrative finishes</p><GattaniFinishGrid /></>}
            </section>

            <section className="home-application-band" aria-labelledby="home-applications-title">
                <div className="home-applications store-wrap">
                    <img src={editorialImage('white-oak-cabinetry')} alt="White oak laminate cabinetry lit by a full-height window" loading="lazy" decoding="async" />
                    <div>
                        <h2 id="home-applications-title">Shop by application</h2>
                        <ul className="home-application-list">
                            {gattaniApplications.map(application => (
                                <li key={application.id}><Link to={`${gattani.path}#gattani-${application.id}`}>
                                    <span>{application.name}</span><ArrowRight size={22} />
                                </Link></li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>

            <section className="home-split home-project" aria-labelledby="home-project-title">
                <img src={editorialImage('project-planning')} alt="Laminate samples alongside architectural drawings and a ruler" loading="lazy" decoding="async" />
                <div className="home-split-copy">
                    <h2 id="home-project-title">For your project</h2>
                    <ul className="home-project-links">
                        {projectLinks.map(item => (
                            <li key={item.to}><Link to={item.to}>
                                <span><strong>{item.name}</strong><span>{item.description}</span></span><ArrowRight size={26} />
                            </Link></li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="home-local store-wrap" aria-labelledby="home-local-title">
                <div className="home-local-copy">
                    <p className="home-eyebrow">Showroom in Patna</p>
                    <h2 id="home-local-title">Laminates &amp; sunmica in <em>Patna</em></h2>
                    <p>Choose laminates for your home interior in person. Our showroom near RPS More carries Gattani laminates, from woodgrains and soft mattes to gloss finishes, for kitchens, wardrobes, furniture and wall panels.</p>
                    <p>Homeowners, interior designers, carpenters and contractors across Patna and Bihar buy from us at dealer rates, with GST invoices and delivery anywhere in India.</p>
                    <div className="home-actions">
                        <Link to="/contact#visit-patna" className="home-primary">Visit the showroom <ArrowRight size={18} /></Link>
                        <a href="tel:+919835268202" className="editorial-link">Call +91 98352 68202</a>
                    </div>
                </div>
                <dl className="home-local-facts">
                    <div><dt>Address</dt><dd>Near RPS More, Patna, Bihar 801503</dd></div>
                    <div><dt>Open</dt><dd>Monday–Saturday, 9:00 AM–7:00 PM</dd></div>
                    <div><dt>Popular in Patna homes</dt><dd>
                        {[["Woodgrain", "woodgrain"], ["Marble & stone", "marble"], ["High gloss", "high gloss"], ["Kitchen", "kitchen"], ["Wardrobe", "wardrobe"]].map(([label, q], index) => (
                            <span key={q}>{index > 0 && " · "}<Link to={`/catalog?q=${encodeURIComponent(q)}`}>{label}</Link></span>
                        ))}
                    </dd></div>
                </dl>
            </section>

            <section className="home-dark" aria-labelledby="home-benefits-title">
                <div className="home-benefits store-wrap">
                    <h2 id="home-benefits-title">Why Homelia</h2>
                    <dl>{benefits.map(([title, description]) => <div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl>
                </div>
            </section>

            <section className="home-stories store-wrap" aria-labelledby="home-stories-title">
                <div>
                    <h2 id="home-stories-title">Client stories</h2>
                    <figure className="home-story" aria-live="polite">
                        <blockquote>“{story.quote}”</blockquote>
                        <figcaption><strong>{story.name}</strong><span>{story.role}</span></figcaption>
                    </figure>
                    <div className="home-story-controls" role="group" aria-label="Choose a client story">
                        {stories.map(({ name }, index) => <button type="button" key={name} aria-pressed={storyIndex === index} onClick={() => setStoryIndex(index)}>{name}</button>)}
                    </div>
                </div>
                <img src={editorialImage('material-study')} alt="A stack of walnut, stone, burgundy, and oak laminate samples" loading="lazy" decoding="async" />
            </section>

            <section className="home-closing" aria-labelledby="home-closing-title">
                <Scene name="walnut-reading-nook" />
                <div className="home-closing-inner store-wrap">
                    <h2 id="home-closing-title">Begin your<br /><em>project.</em></h2>
                    <p className="home-scene-description">Tell us which finishes you like and<br className="hero-break" /> how many sheets you need.</p>
                    <div className="home-actions">
                        <Link to="/request-quote" className="home-primary">Request a quote <ArrowRight size={21} /></Link>
                        <Link to="/contact" className="editorial-link">Contact us</Link>
                    </div>
                </div>
            </section>
        </div>
    );
}

export default Home;
