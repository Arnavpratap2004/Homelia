import { useState, type FormEvent } from 'react';
import { Link, matchPath, useLocation } from 'react-router-dom';
import { ArrowRight, CreditCard, FileText, Mail, MapPin, Phone, Shield, Star, Truck } from 'lucide-react';
import { sendInquiry } from '../../api/inquiries';
import { gattani, gattaniApplications } from '../../data/gattani';
import { BUSINESS } from '../../data/seo';
import { catalogueRequestPath, editorialImage } from '../../data/storefront';
import './Footer.css';

const trust = [[Shield, 'Genuine products'], [Truck, 'Pan-India delivery'], [CreditCard, 'Pay after ordering'], [FileText, 'GST invoicing']] as const;
const explore = [['All laminates', '/catalog'], [gattani.name, gattani.path], ['Order samples', '/sample-order'], ['Bulk orders', '/bulk-order']];
const support = [['Buying guide', '/faq?category=products'], ['FAQs', '/faq'], ['Track order', '/dashboard'], ['Shipping', '/faq?category=orders'], ['Request a catalogue', catalogueRequestPath], ['Contact us', '/contact']];

function Footer() {
    const { pathname } = useLocation();
    const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
    const subscribe = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (status === 'sending') return;
        const form = event.currentTarget;
        const email = String(new FormData(form).get('email') || '').trim();
        if (!email) return;
        setStatus('sending');
        try {
            await sendInquiry({ email, subject: 'Homelia product updates request', message: 'Please send me Homelia product and collection updates.' });
            form.reset();
            setStatus('sent');
        } catch {
            setStatus('error');
        }
    };

    if (matchPath(gattani.path, pathname)) {
        return (
            <footer className="store-footer-gattani">
                <Link to="/" className="store-gattani-wordmark">Homelia</Link>
                <nav aria-label="Footer navigation">
                    <Link to="/catalog">Laminates</Link>
                    <Link to="/#featured-brand">Brands</Link>
                    <Link to="/bulk-order">Bulk Orders</Link>
                    <Link to="/contact">Contact</Link>
                </nav>
            </footer>
        );
    }

    return (
        <footer className="store-footer">
            <div className="store-trust">
                <ul className="store-wrap">{trust.map(([Icon, label]) => <li key={label}><Icon strokeWidth={1.35} /><span>{label}</span></li>)}</ul>
            </div>
            <div className="store-footer-body store-wrap">
                <div className="store-footer-grid">
                    <div className="store-footer-brand">
                        <Link to="/" className="store-footer-logo">
                            <img src={editorialImage('homelia-emblem')} alt="" width="37" height="35" loading="lazy" />
                            <span>Homelia</span>
                        </Link>
                        <address>
                            <a href="tel:+919835268202"><Phone size={20} /> +91 98352 68202</a>
                            <a href="mailto:prabhatkumarbxr@gmail.com"><Mail size={20} /> prabhatkumarbxr@gmail.com</a>
                            <a href={BUSINESS.mapUrl} target="_blank" rel="noopener noreferrer"><MapPin size={21} /> Near RPS More, Patna, Bihar 801503</a>
                            <a href={BUSINESS.reviewUrl} target="_blank" rel="noopener noreferrer"><Star size={20} /> Review us on Google</a>
                        </address>
                    </div>
                    <nav aria-labelledby="footer-explore"><h2 id="footer-explore">Explore</h2><ul>{explore.map(([label, to]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul></nav>
                    <nav aria-labelledby="footer-applications"><h2 id="footer-applications">Applications</h2><ul>{gattaniApplications.map(application => <li key={application.id}><Link to={`${gattani.path}#gattani-${application.id}`}>{application.name}</Link></li>)}</ul></nav>
                    <nav aria-labelledby="footer-support"><h2 id="footer-support">Support</h2><ul>{support.map(([label, to]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul></nav>
                    <div className="store-newsletter">
                        <h2>Stay updated</h2>
                        <form onSubmit={subscribe} aria-describedby="footer-updates-info">
                            <label htmlFor="footer-email" className="sr-only">Email address</label>
                            <input id="footer-email" name="email" type="email" autoComplete="email" placeholder="Email address" required />
                            <button type="submit" disabled={status === 'sending'} aria-label="Request email updates"><ArrowRight size={21} /></button>
                        </form>
                        <p id="footer-updates-info">Request emails about new finishes and collections.</p>
                        <p role="status">{status === 'sending' ? 'Sending request…' : status === 'sent' ? 'Thanks! Your request was sent.' : status === 'error' ? 'Could not send your request. Please try again.' : ''}</p>
                        <div className="store-footer-shortcuts">
                            <a href="tel:+919835268202" aria-label="Call Homelia"><Phone size={17} /></a>
                            <a href="mailto:prabhatkumarbxr@gmail.com" aria-label="Email Homelia"><Mail size={17} /></a>
                            <Link to="/contact" aria-label="Contact Homelia"><MapPin size={18} /></Link>
                        </div>
                    </div>
                </div>
                <div className="store-footer-bottom">
                    <p>© {new Date().getFullYear()} Homelia</p>
                    <div><Link to="/faq">Help &amp; FAQs</Link><Link to="/contact">Contact</Link></div>
                </div>
            </div>
        </footer>
    );
}

export default Footer;
