import { useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { sendInquiry } from '../api/inquiries';
import { brands, categories } from '../data/products';
import { BUSINESS } from '../data/seo';
import './BulkOrder.css';

const salesPhone = '+91 98352 68202';
const salesTel = 'tel:+919835268202';
const salesEmail = 'prabhatkumarbxr@gmail.com';
const tradeBenefits = [
    ['Volume pricing', 'Rates tailored to your sheet quantity.'],
    ['Pan-India delivery', 'Free shipping on orders above ₹50,000.'],
    ['Dedicated support', 'A personal account manager.'],
    ['GST invoices', 'Itemised billing for your business.'],
];
const brandOptions = [
    { value: '', label: 'No preference' },
    ...brands.map(brand => ({ value: brand.id, label: brand.name.replace(' Laminates', '') })),
];
const categoryOptions = categories.map(category => ({
    value: category.id,
    label: category.name.replace(' Laminates', '').replace('Retardant', 'retardant').replace('Bacterial', 'bacterial'),
}));
const frequencies = [
    { value: 'one-time', label: 'One-time order' }, { value: 'monthly', label: 'Monthly' },
    { value: 'quarterly', label: 'Quarterly' }, { value: 'project-based', label: 'Project-based' },
];
const businessTypes = [
    { value: 'interior-designer', label: 'Interior designer' }, { value: 'architect', label: 'Architect' },
    { value: 'contractor', label: 'Contractor / builder' }, { value: 'dealer', label: 'Dealer / distributor' },
    { value: 'furniture-manufacturer', label: 'Furniture manufacturer' }, { value: 'modular-kitchen', label: 'Modular kitchen company' },
    { value: 'corporate', label: 'Corporate / office fit-outs' }, { value: 'other', label: 'Other' },
];
const regions = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
    'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
    'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
    'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
    'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
].map(label => ({ value: label, label }));
const volumes = [
    { value: '100-500', label: '100–500 sheets' }, { value: '500-1000', label: '500–1,000 sheets' },
    { value: '1000-5000', label: '1,000–5,000 sheets' }, { value: '5000+', label: '5,000+ sheets' },
];
const referrals = [
    { value: 'google', label: 'Google search' }, { value: 'referral', label: 'Referral' },
    { value: 'social-media', label: 'Social media' }, { value: 'trade-fair', label: 'Trade fair / exhibition' },
    { value: 'existing-customer', label: 'Existing customer' }, { value: 'other', label: 'Other' },
];
const initialDetails = {
    preferredBrand: '', productCategories: [] as string[], estimatedVolume: '', frequency: 'one-time', specialRequirements: '',
    companyName: '', businessType: '', contactPerson: '', designation: '', email: '', phone: '', city: '', state: '',
    gstin: '', address: '', pincode: '', annualVolume: '', howDidYouHear: '',
};
type TextField = Exclude<keyof typeof initialDetails, 'productCategories'>;
type Option = { value: string; label: string };
type Stage = 'order' | 'business' | 'sent';
const images = '/editorial/bulk';

function BulkOrder() {
    const [details, setDetails] = useState(initialDetails);
    const [stage, setStage] = useState<Stage>('order');
    const [sending, setSending] = useState(false);
    const [reference, setReference] = useState('');
    const [error, setError] = useState('');
    const heading = useRef<HTMLHeadingElement>(null);
    const moveFocus = useRef(false);
    const brand = brandOptions.find(option => option.value === details.preferredBrand)?.label || 'No preference';
    const category = categoryOptions.filter(option => details.productCategories.includes(option.value)).map(option => option.label).join(', ');
    const frequency = frequencies.find(option => option.value === details.frequency)?.label || '';
    const quantity = details.estimatedVolume ? `${new Intl.NumberFormat('en-IN').format(Number(details.estimatedVolume))} ${Number(details.estimatedVolume) === 1 ? 'sheet' : 'sheets'}` : 'To be discussed';

    useLayoutEffect(() => {
        if (!moveFocus.current) return;
        moveFocus.current = false;
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }, [stage]);

    function showStage(next: Stage) {
        moveFocus.current = true;
        setError('');
        setStage(next);
    }

    function update(name: TextField, value: string) {
        setDetails(previous => ({ ...previous, [name]: value }));
    }

    function setCategory(value: string, checked: boolean) {
        setDetails(previous => ({
            ...previous,
            productCategories: checked ? [...previous.productCategories, value] : previous.productCategories.filter(item => item !== value),
        }));
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (stage === 'order') { showStage('business'); return; }
        if (stage !== 'business' || sending) return;
        setSending(true);
        setError('');
        const code = `BULK-${Date.now().toString().slice(-8)}`;
        try {
            await sendInquiry({
                subject: `Bulk order enquiry – ${details.companyName.trim()}`,
                reference_id: code,
                company_name: details.companyName.trim(), business_type: details.businessType,
                contact_person: details.contactPerson.trim(), designation: details.designation.trim(),
                email: details.email.trim(), phone: details.phone.trim(), replyto: details.email.trim(),
                city: details.city.trim(), state: details.state,
                gstin: details.gstin.trim(), address: details.address.trim(), pincode: details.pincode.trim(),
                annual_volume: details.annualVolume, how_did_you_hear: details.howDidYouHear,
                preferred_brand: details.preferredBrand || 'No preference', product_categories: details.productCategories.join(', ') || 'Not specified',
                estimated_volume: details.estimatedVolume || 'To be discussed', order_frequency: details.frequency,
                special_requirements: details.specialRequirements.trim(),
            });
            setReference(code);
            showStage('sent');
        } catch {
            setError('We couldn’t send your enquiry. Your details are still here. Try again or call our sales team.');
        } finally {
            setSending(false);
        }
    }

    function input(name: TextField, label: string, props: InputHTMLAttributes<HTMLInputElement> = {}) {
        return (
            <label className="bo-field">
                <span>{label}{props.required && ' *'}</span>
                <input {...props} name={name} value={details[name]} onChange={event => update(name, event.target.value)} />
            </label>
        );
    }

    function select(name: TextField, label: string, options: Option[], placeholder?: string, required = false) {
        return (
            <label className="bo-field">
                <span>{label}{required && ' *'}</span>
                <select name={name} value={details[name]} onChange={event => update(name, event.target.value)} required={required}>
                    {placeholder && <option value="">{placeholder}</option>}
                    {options.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
                </select>
            </label>
        );
    }

    return (
        <div className="bo-page">
            <div className="bo-opening">
                <section className="bo-hero" aria-labelledby="bulk-title">
                    <div className="bo-hero-copy">
                        <nav className="bo-crumb" aria-label="Breadcrumb">
                            <Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Bulk orders</span>
                        </nav>
                        <h1 id="bulk-title">Bulk orders &amp; <em>trade partnerships</em></h1>
                        <p>Volume pricing on Durian and Rockstar laminates for architects, designers, contractors and dealers.</p>
                        <div className="bo-actions">
                            <a href="#bulk-enquiry" className="bo-button">Start bulk enquiry <ArrowRight size={19} /></a>
                            <a href="#bulk-sales" className="bo-text-link">Talk to sales</a>
                        </div>
                    </div>
                    <div className="bo-hero-media"><img src={`${images}/trade-studio.webp`} width="923" height="730" alt="Two trade professionals comparing a walnut laminate sheet with project drawings" decoding="async" /></div>
                </section>
                <section className="bo-benefits" aria-label="Trade benefits">
                    <ul className="store-wrap">
                        {tradeBenefits.map(([title, description]) => <li key={title}><h2>{title}</h2><p>{description}</p></li>)}
                    </ul>
                </section>
            </div>

            <section className="bo-enquiry" aria-labelledby="bulk-enquiry">
                <div className="bo-main">
                    <h2 id="bulk-enquiry" ref={heading} tabIndex={-1}>{stage === 'sent' ? 'Bulk enquiry sent' : 'Bulk order enquiry'}</h2>
                    {stage === 'sent' ? (
                        <div className="bo-confirmed" role="status">
                            <CheckCircle2 size={33} strokeWidth={1.45} aria-hidden="true" />
                            <p>Thank you for sending your project details. Our trade team aims to follow up within 24–48 business hours.</p>
                            <p>Your enquiry reference: <strong>{reference}</strong></p>
                            <Link to="/catalog" className="bo-button">Browse laminates <ArrowRight size={19} /></Link>
                        </div>
                    ) : (
                        <>
                            <ol className="bo-progress" aria-label="Enquiry progress">
                                <li aria-current={stage === 'order' ? 'step' : undefined}>
                                    {stage === 'order' ? <span><b>1</b>Order details</span> : (
                                        <button type="button" disabled={sending} onClick={() => showStage('order')}><b><Check size={17} aria-hidden="true" /></b>Order details<span className="sr-only">, completed</span></button>
                                    )}
                                </li>
                                <li aria-current={stage === 'business' ? 'step' : undefined}><span><b>2</b>Business &amp; contact</span></li>
                            </ol>
                            <form className="bo-form" onSubmit={handleSubmit} aria-busy={sending}>
                                {stage === 'order' ? (
                                    <div className="bo-fields" key="order">
                                        <fieldset>
                                            <legend>Preferred brand</legend>
                                            <div className="bo-options bo-brand-options">
                                                {brandOptions.map(({ value, label }) => (
                                                    <label className="bo-option" key={value}>
                                                        <input type="radio" name="preferredBrand" value={value} checked={details.preferredBrand === value} onChange={() => update('preferredBrand', value)} />
                                                        <span className="bo-choice-icon" aria-hidden="true"><Check size={14} /></span>{label}
                                                    </label>
                                                ))}
                                            </div>
                                        </fieldset>
                                        <fieldset>
                                            <legend>Product categories</legend>
                                            <div className="bo-options">
                                                {categoryOptions.map(({ value, label }) => (
                                                    <label className="bo-option" key={value}>
                                                        <input type="checkbox" name="productCategories" value={value} checked={details.productCategories.includes(value)} onChange={event => setCategory(value, event.target.checked)} />
                                                        <span className="bo-choice-icon" aria-hidden="true"><Check size={13} /></span>{label}
                                                    </label>
                                                ))}
                                            </div>
                                        </fieldset>
                                        <div className="bo-field-grid">
                                            <div className="bo-field">
                                                <label htmlFor="bulk-quantity">Estimated sheets per order</label>
                                                <div className="bo-quantity">
                                                    <input id="bulk-quantity" type="number" min="1" step="1" inputMode="numeric" name="estimatedVolume" placeholder="e.g., 200" value={details.estimatedVolume} onChange={event => update('estimatedVolume', event.target.value)} />
                                                    <span aria-hidden="true">sheets</span>
                                                </div>
                                            </div>
                                            {select('frequency', 'Order frequency', frequencies)}
                                        </div>
                                        <label className="bo-field">
                                            <span>Project notes</span>
                                            <textarea name="specialRequirements" rows={3} placeholder="Finish codes, sizes, delivery needs or payment terms" value={details.specialRequirements} onChange={event => update('specialRequirements', event.target.value)} />
                                        </label>
                                        <div className="bo-actions"><button type="submit" className="bo-button">Continue to business details <ArrowRight size={19} /></button></div>
                                    </div>
                                ) : (
                                    <div className="bo-fields bo-business" key="business">
                                        <p className="bo-required">* Required</p>
                                        <div className="bo-field-grid">
                                            {input('companyName', 'Company / firm name', { placeholder: 'Your company name', autoComplete: 'organization', required: true })}
                                            {select('businessType', 'Business type', businessTypes, 'Select business type', true)}
                                            {input('contactPerson', 'Full name', { placeholder: 'Your full name', autoComplete: 'name', required: true })}
                                            {input('designation', 'Designation', { placeholder: 'e.g., Owner, Purchase Manager', autoComplete: 'organization-title' })}
                                            {input('email', 'Email', { type: 'email', placeholder: 'your@email.com', autoComplete: 'email', required: true })}
                                            {input('phone', 'Phone', { type: 'tel', placeholder: '+91 98765 43210', autoComplete: 'tel', required: true })}
                                        </div>
                                        <fieldset>
                                            <legend>Business address</legend>
                                            <div className="bo-field-grid">
                                                {input('city', 'City', { placeholder: 'e.g., Mumbai', autoComplete: 'address-level2', required: true })}
                                                {select('state', 'State', regions, 'Select state or union territory', true)}
                                            </div>
                                        </fieldset>
                                        <details className="bo-extra">
                                            <summary><span>Additional business details<small>GSTIN, street address, PIN code, annual volume and referral source</small></span><ChevronDown size={18} aria-hidden="true" /></summary>
                                            <div className="bo-field-grid">
                                                {input('gstin', 'GSTIN', { placeholder: 'e.g., 27AABCU9603R1ZM' })}
                                                {input('address', 'Street address', { placeholder: 'Building and street', autoComplete: 'street-address' })}
                                                {input('pincode', 'PIN code', { placeholder: 'e.g., 800001', autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 6 })}
                                                {select('annualVolume', 'Annual volume', volumes, 'Select annual volume')}
                                                {select('howDidYouHear', 'How did you hear about us?', referrals, 'Select a source')}
                                            </div>
                                        </details>
                                        {error && <p className="bo-error" role="alert"><AlertCircle size={19} /> {error}</p>}
                                        <div className="bo-actions bo-submit">
                                            <button type="button" className="bo-text-link" onClick={() => showStage('order')} disabled={sending}><ArrowLeft size={19} /> Back</button>
                                            <button type="submit" className="bo-button" disabled={sending}>{sending ? 'Sending enquiry…' : 'Send bulk enquiry'} {!sending && <ArrowRight size={19} />}</button>
                                        </div>
                                    </div>
                                )}
                            </form>
                        </>
                    )}
                </div>

                <aside className="bo-sidebar" aria-labelledby="bulk-side-title">
                    <img src={`${images}/laminate-samples.webp`} width="490" height="375" alt="Layered walnut, oak, burgundy and stone laminate samples" loading="lazy" decoding="async" />
                    <div className="bo-side-copy">
                        <h3 id="bulk-side-title">{stage === 'order' ? 'Trade support' : 'Your enquiry'}</h3>
                        {stage === 'order' ? (
                            <ul className="bo-support-list"><li>Pricing based on order volume</li><li>Ask about flexible payment terms</li><li>Priority stock availability</li></ul>
                        ) : (
                            <>
                                <dl className="bo-summary">
                                    <div><dt>Brand</dt><dd>{brand}</dd></div>
                                    <div><dt>Category</dt><dd>{category || 'Not specified'}</dd></div>
                                    <div><dt>Quantity</dt><dd>{quantity}</dd></div>
                                    <div><dt>Frequency</dt><dd>{frequency}</dd></div>
                                </dl>
                                {stage === 'business' && <button type="button" className="bo-text-link" onClick={() => showStage('order')} disabled={sending}>Edit order details</button>}
                            </>
                        )}
                        <div className="bo-sales">
                            <h3 id="bulk-sales" tabIndex={-1}><em>Talk to sales</em></h3>
                            <address>
                                <a href={salesTel}><Phone size={19} /> {salesPhone}</a>
                                <a href={`mailto:${salesEmail}`}><Mail size={19} /> {salesEmail}</a>
                                <a href={BUSINESS.mapUrl} target="_blank" rel="noopener noreferrer"><MapPin size={20} /> Near RPS More, Patna, Bihar</a>
                            </address>
                        </div>
                    </div>
                </aside>
            </section>

            <section className="bo-dealer" aria-labelledby="bulk-dealer-title">
                <div className="bo-dealer-copy">
                    <h2 id="bulk-dealer-title">Become a dealer.</h2>
                    <p>Talk to our trade team about territories, margins and stocking Durian and Rockstar laminates.</p>
                    <Link to="/contact?topic=dealer" className="bo-button">Explore dealer partnerships <ArrowRight size={19} /></Link>
                </div>
                <img src={`${images}/dealer-showroom.webp`} width="854" height="481" alt="A laminate showroom with woodgrain and stone finish displays" loading="lazy" decoding="async" />
            </section>
        </div>
    );
}

export default BulkOrder;
