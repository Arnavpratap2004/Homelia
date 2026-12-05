import { useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Check, CheckCircle2, Phone, Plus } from 'lucide-react';
import { sendInquiry } from '../api/inquiries';
import { brands } from '../data/products';
import './RequestQuote.css';

const images = '/editorial/quote';
const brandOptions = brands.map(({ id, name }) => ({ id, label: name.replace(/ Laminates$/, '') }));
const timelines = [
    { id: 'immediate', label: 'Within a week' },
    { id: '2-weeks', label: 'Within two weeks' },
    { id: '1-month', label: 'Within a month' },
    { id: 'planning', label: 'Just planning' },
];
const contactFields = { contactPerson: '', companyName: '', email: '', phone: '', city: '', gstin: '' };
const nonBlank = '.*\\S.*';
type BrandId = typeof brands[number]['id'];
type Step = 'project' | 'contact' | 'received';

function getProductSummary(products: string) {
    const text = products.trim();
    const parsed = /^([^\n]+?)\s*(?:·\s*([A-Z0-9]+(?:-[A-Z0-9]+)+)|\(([A-Z0-9]+(?:-[A-Z0-9]+)+)\))$/.exec(text);
    return { title: parsed?.[1] || text, sku: parsed?.[2] || parsed?.[3] };
}

function QuoteFlow({ initialBrand, product }: { initialBrand: string; product: string }) {
    const [details, setDetails] = useState(() => ({
        ...contactFields,
        brands: brandOptions.map(brand => brand.id).filter(id => initialBrand === 'both' || initialBrand === id),
        products: product, quantity: '', timeline: '', message: '',
    }));
    const [step, setStep] = useState<Step>('project');
    const [notesOpen, setNotesOpen] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [reference, setReference] = useState('');
    const stepHeading = useRef<HTMLHeadingElement>(null);
    const focusOnChange = useRef(false);
    const finish = getProductSummary(details.products);
    const brandSummary = brandOptions.filter(brand => details.brands.includes(brand.id)).map(brand => brand.label).join(' & ');
    const estimatedSheets = Number(details.quantity);
    const quantity = details.quantity ? `${new Intl.NumberFormat('en-IN').format(estimatedSheets)} ${estimatedSheets === 1 ? 'sheet' : 'sheets'}` : '';
    const timeline = timelines.find(item => item.id === details.timeline)?.label;

    useLayoutEffect(() => {
        if (!focusOnChange.current) return;
        focusOnChange.current = false;
        stepHeading.current?.focus({ preventScroll: true });
        if (window.matchMedia('(max-width: 760px)').matches) stepHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
        else window.scrollTo({ top: 0, behavior: 'instant' });
    }, [step]);

    function goTo(next: Step) {
        focusOnChange.current = true;
        setError('');
        setStep(next);
    }

    function update(name: Exclude<keyof typeof details, 'brands'>, value: string) {
        setDetails(current => ({ ...current, [name]: value }));
    }

    function toggleBrand(id: BrandId, checked: boolean) {
        setDetails(current => ({ ...current, brands: checked ? [...current.brands, id] : current.brands.filter(value => value !== id) }));
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (step === 'project') { goTo('contact'); return; }
        if (step !== 'contact' || sending) return;
        setSending(true);
        setError('');
        const code = `RFQ-${Date.now().toString().slice(-8)}`;
        try {
            await sendInquiry({
                subject: `Quote request – ${details.companyName.trim()}`,
                reference_id: code,
                company_name: details.companyName.trim(), contact_person: details.contactPerson.trim(),
                email: details.email.trim(), replyto: details.email.trim(), phone: details.phone.trim(),
                gstin: details.gstin.trim().toUpperCase() || 'Not provided', city: details.city.trim(),
                preferred_brand: details.brands.length === 2 ? 'both' : details.brands[0] || 'No preference',
                products_of_interest: details.products.trim() || 'Not specified', estimated_quantity: details.quantity || 'To be discussed',
                timeline: details.timeline || 'Not specified', additional_notes: details.message.trim() || 'None',
            });
            setReference(code);
            goTo('received');
        } catch {
            setError('We couldn’t send your quote request. Your details are still here. Try again or call our Patna team.');
        } finally {
            setSending(false);
        }
    }

    function input(name: keyof typeof contactFields, label: string, props: InputHTMLAttributes<HTMLInputElement>) {
        return <label className="rq-field"><span>{label}</span><input {...props} name={name} value={details[name]} onChange={event => update(name, event.target.value)} /></label>;
    }

    return (
        <div className="rq-page store-wrap">
            <nav className="rq-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Request a quote</span></nav>
            {step === 'received' ? (
                <div className="rq-receipt">
                    <section className="rq-confirmation" aria-labelledby="rq-received-title">
                        <CheckCircle2 className="rq-success-mark" size={44} strokeWidth={1.35} aria-hidden="true" />
                        <h1 id="rq-received-title" ref={stepHeading} tabIndex={-1}>Quote request received.</h1>
                        <p>Our Patna team will review your requirements and aims to reply by email within 24 hours.</p>
                        <div className="rq-receipt-summary" aria-label="Submitted project details">
                            <h2>{finish.title || 'Your laminate project'}</h2>
                            <p>{[brandSummary || 'No brand preference', finish.sku].filter(Boolean).join(' · ')}</p>
                            <p>{[quantity || 'Quantity to be discussed', timeline || 'Timeline to be discussed'].join(' · ')}</p>
                        </div>
                        <p className="rq-reference">Enquiry reference: <strong>{reference}</strong></p>
                        <Link to="/catalog" className="rq-primary">Explore more laminates <ArrowRight size={20} /></Link>
                    </section>
                    <img className="rq-samples" src={`${images}/project-samples.webp`} width="689" height="438" alt="Layers of oak, ivory, walnut and burgundy laminate in sunlight" decoding="async" />
                </div>
            ) : (
                <div className={`rq-layout rq-${step}`}>
                    <aside className="rq-sidebar">
                        {step === 'project' ? (
                            <div className="rq-cover">
                                <img src={`${images}/project-portrait.webp`} width="564" height="736" alt="" decoding="async" />
                                <div className="rq-cover-copy">
                                    <h1>Request a <em>project quote.</em></h1>
                                    <p>Tell us what you need. Our team aims to reply within 24 hours.</p>
                                </div>
                            </div>
                        ) : (
                            <>
                                <img className="rq-samples rq-side-photo" src={`${images}/project-samples.webp`} width="689" height="438" alt="Layers of oak, ivory, walnut and burgundy laminate in sunlight" decoding="async" />
                                <section className="rq-summary" aria-labelledby="rq-summary-title">
                                    <header><h2 id="rq-summary-title">Your project</h2><button type="button" aria-label="Edit project details" disabled={sending} onClick={() => goTo('project')}>Edit</button></header>
                                    {finish.title && <p className="rq-finish">{finish.title}</p>}
                                    {finish.sku && <p className="rq-code">{finish.sku}</p>}
                                    <dl>
                                        <div><dt>Brand</dt><dd>{brandSummary || 'No preference'}</dd></div>
                                        <div><dt>Quantity</dt><dd>{quantity || 'To be discussed'}</dd></div>
                                        <div><dt>Timeline</dt><dd>{timeline || 'To be discussed'}</dd></div>
                                    </dl>
                                </section>
                            </>
                        )}
                        <a className="rq-phone" href="tel:+919835268202"><Phone size={23} strokeWidth={1.55} aria-hidden="true" /><span>Talk to our Patna team</span><strong>+91 98352 68202</strong></a>
                    </aside>

                    <section className="rq-workspace" aria-labelledby="rq-step-title">
                        <ol className="rq-progress" aria-label="Quote progress">
                            <li aria-current={step === 'project' ? 'step' : undefined}>
                                {step === 'project' ? <span><b>1</b>Project details</span> : <button type="button" disabled={sending} onClick={() => goTo('project')}><b><Check size={16} aria-hidden="true" /></b>Project details<span className="sr-only">, completed</span></button>}
                            </li>
                            <li aria-current={step === 'contact' ? 'step' : undefined}><span><b>2</b>Contact details</span></li>
                        </ol>
                        {step === 'project'
                            ? <h2 id="rq-step-title" ref={stepHeading} tabIndex={-1}>What are you looking for?</h2>
                            : <h1 id="rq-step-title" ref={stepHeading} tabIndex={-1}>Where should we send your quote?</h1>}

                        <form className="rq-form" onSubmit={submit} aria-busy={sending}>
                            {step === 'project' ? (
                                <div className="rq-fields" key="project">
                                    <fieldset className="rq-brands" aria-describedby="rq-brand-help">
                                        <legend>Preferred brands</legend>
                                        <p id="rq-brand-help" className="rq-help">Select either or both</p>
                                        <div className="rq-choices">
                                            {brandOptions.map(brand => (
                                                <label key={brand.id} className="rq-choice"><input type="checkbox" name="brand" value={brand.id} checked={details.brands.includes(brand.id)} onChange={event => toggleBrand(brand.id, event.target.checked)} />{brand.label}</label>
                                            ))}
                                        </div>
                                    </fieldset>
                                    <div className="rq-pair">
                                        <div className="rq-field"><label htmlFor="rq-sheet-count">Estimated quantity</label><div className="rq-quantity"><input id="rq-sheet-count" name="quantity" type="number" min="1" step="1" inputMode="numeric" placeholder="e.g., 60" value={details.quantity} onChange={event => update('quantity', event.target.value)} aria-describedby="rq-quantity-unit" /><span id="rq-quantity-unit">sheets</span></div></div>
                                        <label className="rq-field"><span>When do you need it?</span><select name="timeline" value={details.timeline} onChange={event => update('timeline', event.target.value)}><option value="">Select a timeline</option>{timelines.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
                                    </div>
                                    <div className="rq-field">
                                        <label htmlFor="rq-products">Products or finishes</label>
                                        <textarea id="rq-products" name="products" rows={3} maxLength={2000} placeholder="e.g., American Walnut Classic · DUR-WG-001" value={details.products} onChange={event => update('products', event.target.value)} aria-describedby="rq-products-help" />
                                        <p className="rq-help" id="rq-products-help">A product code or a description is enough.</p>
                                    </div>
                                    <details className="rq-notes" open={notesOpen} onToggle={event => setNotesOpen(event.currentTarget.open)}>
                                        <summary><Plus size={18} aria-hidden="true" /> Add project notes</summary>
                                        <div className="rq-field"><label htmlFor="rq-project-notes" className="sr-only">Project notes</label><textarea id="rq-project-notes" name="message" rows={3} maxLength={2000} value={details.message} onChange={event => update('message', event.target.value)} placeholder="Tell us about installation, finishes or delivery requirements." /></div>
                                    </details>
                                    <div className="rq-actions"><button type="submit" className="rq-primary">Continue to contact details <ArrowRight size={20} /></button></div>
                                </div>
                            ) : (
                                <div className="rq-fields" key="contact">
                                    <div className="rq-contact-note"><p>Our Patna team aims to reply within 24 hours.</p><p className="rq-help">* Required</p></div>
                                    <div className="rq-pair rq-contact-fields">
                                        {input('contactPerson', 'Contact name *', { placeholder: 'Full name', autoComplete: 'name', pattern: nonBlank, required: true })}
                                        {input('companyName', 'Company name *', { placeholder: 'Company or firm', autoComplete: 'organization', pattern: nonBlank, required: true })}
                                        {input('email', 'Email address *', { type: 'email', placeholder: 'you@company.com', autoComplete: 'email', required: true })}
                                        {input('phone', 'Phone number *', { type: 'tel', placeholder: '+91 98765 43210', autoComplete: 'tel', pattern: nonBlank, required: true })}
                                        {input('city', 'City *', { placeholder: 'Delivery city', autoComplete: 'address-level2', pattern: nonBlank, required: true })}
                                        {input('gstin', 'GSTIN (optional)', { placeholder: '15-character GSTIN', maxLength: 15, pattern: '[A-Za-z0-9]{15}', title: 'Enter a 15-character GSTIN or leave this blank.' })}
                                    </div>
                                    {error && <p className="rq-error" role="alert"><AlertCircle size={19} aria-hidden="true" />{error}</p>}
                                    <div className="rq-actions rq-submit">
                                        <button type="button" className="rq-back" disabled={sending} onClick={() => goTo('project')}><ArrowLeft size={19} /> Back</button>
                                        <button type="submit" className="rq-primary" disabled={sending}>{sending ? 'Sending request…' : 'Send quote request'} <ArrowRight size={20} /></button>
                                    </div>
                                </div>
                            )}
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
}

export default function RequestQuote() {
    const [params] = useSearchParams();
    const initialBrand = params.get('brand') || '';
    const product = params.get('product') || '';
    return <QuoteFlow key={JSON.stringify([initialBrand, product])} initialBrand={initialBrand} product={product} />;
}
