import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowDown, ArrowRight, ArrowUpRight, CheckCircle2, Clock, Mail, MapPin, Phone, Star } from 'lucide-react';
import { sendInquiry } from '../api/inquiries';
import { gattaniCataloguePath } from '../data/gattani';
import { BUSINESS } from '../data/seo';
import './Contact.css';

const phone = '+91 98352 68202';
const email = 'prabhatkumarbxr@gmail.com';
const directions = BUSINESS.mapUrl;
const shortcuts = [
    ['Request a quote', '/request-quote'], ['Order samples', '/sample-order'],
    ['Browse catalogue', '/catalog'], ['FAQs', '/faq'],
];
const topics = ['Sales Inquiry', 'Catalogue Request', 'Sample Request', 'Bulk Quote Request', 'Order Support', 'Dealer Registration', 'Account Support', 'Other'];
const topicPrefills = new Map([['catalogue', 'Catalogue Request'], ['sample', 'Sample Request'], ['dealer', 'Dealer Registration'], ['account', 'Account Support']]);

function ContactForm({ defaultSubject, defaultMessage }: { defaultSubject: string; defaultMessage: string }) {
    const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
    const form = useRef<HTMLFormElement>(null);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (status === 'sending') return;
        const data = new FormData(event.currentTarget);
        const name = String(data.get('name') || '').trim();
        const phone = String(data.get('phone') || '').trim();
        const email = String(data.get('email') || '').trim();
        const topic = String(data.get('subject') || '');
        const message = String(data.get('message') || '').trim();
        if (!name || !phone || !message) { setStatus('error'); return; }
        setStatus('sending');
        try {
            await sendInquiry({ name, phone, email, topic, message, replyto: email, subject: `New Contact: ${topic || 'General Inquiry'} - ${name}` });
            setStatus('sent');
        } catch {
            setStatus('error');
        }
    }

    return (
        <section className="reach-form" aria-labelledby="reach-form-title" id="send-message">
            <h2 id="reach-form-title">Send a message</h2>
            {status === 'sent' ? (
                <div className="reach-success" role="status">
                    <CheckCircle2 size={32} aria-hidden="true" />
                    <h3>Message sent</h3>
                    <p>Thanks for getting in touch. Our team will follow up using the contact details you shared.</p>
                    <button type="button" className="reach-button" onClick={() => {
                        setStatus('idle');
                        requestAnimationFrame(() => form.current?.querySelector('input')?.focus());
                    }}>Send another message <ArrowRight size={18} /></button>
                </div>
            ) : (
                <form ref={form} onSubmit={handleSubmit} aria-busy={status === 'sending'}>
                    <p className="reach-required">* Required</p>
                    <div className="reach-form-row">
                        <label>Full name *<input name="name" autoComplete="name" placeholder="Your name" pattern=".*\S.*" required /></label>
                        <label>Phone *<input name="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" pattern=".*\S.*" required /></label>
                    </div>
                    <label>Email address *<input name="email" type="email" autoComplete="email" placeholder="your@email.com" required /></label>
                    <label>Subject<select name="subject" defaultValue={defaultSubject}>
                        <option value="">Select a topic</option>
                        {topics.map(topic => <option key={topic}>{topic}</option>)}
                    </select></label>
                    <label><span id="reach-message-label">Message *</span><textarea aria-labelledby="reach-message-label" name="message" placeholder="How can we help?" rows={5} defaultValue={defaultMessage} required /></label>
                    {status === 'error' && <p className="reach-error" role="alert"><AlertCircle size={19} /> We couldn’t send your message. Check your details and try again, or call us.</p>}
                    <button type="submit" className="reach-button" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send message'} <ArrowRight size={18} /></button>
                </form>
            )}
        </section>
    );
}

export default function Contact() {
    const [params] = useSearchParams();
    const topic = params.get('topic');
    const catalogue = topic === 'catalogue';
    const sample = topic === 'sample';
    const defaultSubject = topicPrefills.get(topic ?? '') ?? '';
    const defaultMessage = catalogue ? 'Please send me the latest Gattani Laminates catalogue.' : '';

    return (
        <div className="reach-page">
            <div className="reach-opening">
                <div className="reach-intro">
                    <nav className="reach-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Contact</span></nav>
                    <h1>{catalogue ? <>Request a <em>catalogue</em></> : sample ? <>Request a <em>sample</em></> : <>Get in <em>touch.</em></>}</h1>
                    <p>{catalogue ? 'Ask for the latest Gattani Laminates catalogue.' : sample ? 'Tell us which Gattani finishes you’d like to see and where to send them.' : 'Ask us about a finish, a sample or an order.'}</p>
                    {catalogue && <div className="reach-catalogues"><Link to={gattaniCataloguePath}>Gattani catalogue library</Link></div>}
                    <address>
                        <a href="tel:+919835268202"><Phone size={21} aria-hidden="true" /><span>{phone}</span></a>
                        <a href={`mailto:${email}`}><Mail size={21} aria-hidden="true" /><span>{email}</span></a>
                    </address>
                    <a href="#visit-patna" className="reach-visit-link">Visit us in Patna <ArrowDown size={17} aria-hidden="true" /></a>
                </div>
                <ContactForm key={`${defaultSubject}:${defaultMessage}`} defaultSubject={defaultSubject} defaultMessage={defaultMessage} />
                <img className="reach-intro-photo" src="/editorial/contact/finish-studio.webp" width="647" height="421" alt="Walnut, oak and burgundy laminate samples displayed in warm daylight" decoding="async" />
            </div>

            <section className="reach-visit store-wrap" aria-labelledby="visit-patna">
                <div className="reach-visit-copy">
                    <h2 id="visit-patna" tabIndex={-1}>Visit us in <em>Patna</em></h2>
                    <div className="reach-visit-detail"><MapPin aria-hidden="true" /><address>Near RPS More<br />Patna, Bihar 801503</address></div>
                    <div className="reach-visit-detail"><Clock aria-hidden="true" /><dl aria-label="Showroom hours"><div><dt>Monday–Saturday</dt><dd>9:00 AM–7:00 PM</dd></div><div><dt>Sunday</dt><dd>Closed</dd></div></dl></div>
                    <div className="reach-visit-actions">
                        <a className="reach-button" href={directions} target="_blank" rel="noopener noreferrer">Get directions <ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
                        <a className="reach-button reach-button-outline" href={BUSINESS.reviewUrl} target="_blank" rel="noopener noreferrer">Review us on Google <Star size={18} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
                    </div>
                </div>
                <img src="/editorial/contact/patna-samples.webp" width="852" height="414" alt="Showroom shelves lined with laminate finishes" decoding="async" loading="lazy" />
            </section>

            <nav className="reach-shortcuts store-wrap" aria-label="Contact quick links">
                <ul>{shortcuts.map(([title, path]) => <li key={path}><Link to={path}>{title} <ArrowRight size={19} aria-hidden="true" /></Link></li>)}</ul>
            </nav>
        </div>
    );
}
