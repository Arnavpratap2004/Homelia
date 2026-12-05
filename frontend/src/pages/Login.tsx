import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, ArrowUpRight, BriefcaseBusiness, Eye, EyeOff, Loader2, Shield, Store, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { highPriority } from '../data/storefront';
import './Login.css';

const accounts = {
    RETAIL_CUSTOMER: { label: 'Personal', description: 'Save finishes and track your orders.', intro: 'Access your saved finishes and orders.', icon: User, testId: 'portal-retail' },
    B2B_CUSTOMER: { label: 'Business', description: 'Order laminates for your company or projects.', intro: 'Manage laminate orders for your company or projects.', icon: BriefcaseBusiness, testId: 'portal-b2b' },
};
const customerOptions = ['RETAIL_CUSTOMER'] as const;
// Business and dealer accounts sign in on their own pages
const portalLinks = [
    { id: 'B2B', to: '/business/login', label: 'Business account', description: accounts.B2B_CUSTOMER.description, icon: BriefcaseBusiness, testId: 'portal-b2b' },
    { id: 'DEALER', to: '/dealer/login', label: 'Dealer account', description: 'View dealer pricing and check inventory.', icon: Store, testId: 'portal-dealer' },
] as const;
type AccountType = keyof typeof accounts;

function destination(role: string, returnToCheckout: boolean) {
    if (returnToCheckout) return '/checkout';
    return role === 'ADMIN' ? '/admin' : role === 'DEALER' ? '/dealer' : '/dashboard';
}

function LoginFlow({ returnToCheckout, createBusiness }: { returnToCheckout: boolean; createBusiness: boolean }) {
    const navigate = useNavigate();
    const { login, logout, register, user, isLoading: authLoading } = useAuth();
    const [account, setAccount] = useState<AccountType | null>(returnToCheckout ? 'RETAIL_CUSTOMER' : createBusiness ? 'B2B_CUSTOMER' : null);
    const [creating, setCreating] = useState(createBusiness);
    const [showPassword, setShowPassword] = useState(false);
    const [showRecovery, setShowRecovery] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [companyName, setCompanyName] = useState('');
    const heading = useRef<HTMLHeadingElement>(null);
    const focusHeading = useRef(false);

    useEffect(() => {
        if (!authLoading && !submitting && user) {
            navigate(destination(user.role, returnToCheckout), { replace: true });
        }
    }, [authLoading, submitting, user, navigate, returnToCheckout]);

    useEffect(() => {
        if (focusHeading.current) {
            heading.current?.focus();
            focusHeading.current = false;
        }
    }, [account, creating]);

    function changeAccount(next: AccountType | null) {
        focusHeading.current = true;
        setAccount(next);
        setCreating(false);
        setEmail('');
        setPassword('');
        setShowPassword(false);
        setShowRecovery(false);
        setError('');
    }

    function changeMode(next: boolean) {
        focusHeading.current = true;
        setCreating(next);
        setPassword('');
        setShowPassword(false);
        setShowRecovery(false);
        setError('');
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!account || submitting) return;
        setError('');
        setSubmitting(true);
        try {
            if (creating) {
                const result = await register({
                    email, password, name, phone,
                    companyName: companyName.trim() || undefined,
                    role: account === 'B2B_CUSTOMER' ? 'B2B_CUSTOMER' : undefined,
                });
                if (result.success) navigate(destination(account, returnToCheckout), { replace: true });
                else setError(result.error || 'Could not create your account. Please try again.');
            } else {
                const result = await login(email, password, account);
                if (!result.success || !result.user) {
                    setError(result.error || 'Could not sign in. Please try again.');
                } else if (result.user.role !== account) {
                    await logout();
                    setError('This account doesn’t match the selected account type. Choose the correct type and try again.');
                } else {
                    navigate(destination(result.user.role, returnToCheckout), { replace: true });
                }
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
        } finally {
            setSubmitting(false);
        }
    }

    const info = account ? accounts[account] : null;
    const canRegister = account === 'RETAIL_CUSTOMER' || account === 'B2B_CUSTOMER';
    const track = info?.label.toLowerCase();

    return (
        <div className="login-page">
            <div className={`login-panel${info && !creating ? ' login-panel--signin' : ''}`}>
                <div className="login-content">
                    {authLoading || (user && !submitting) ? (
                        <p className="login-loading" role="status"><Loader2 className="login-spinner" size={24} aria-hidden="true" /> Loading your account…</p>
                    ) : !info ? (
                        <>
                            <h1 ref={heading} tabIndex={-1}>Sign in to Homelia</h1>
                            <p className="login-intro">Choose the account you use with us.</p>
                            <ul className="login-choices">
                                {customerOptions.map(role => {
                                    const { label, description, icon: Icon, testId } = accounts[role];
                                    return (
                                        <li key={role}>
                                            <button type="button" className="login-choice" data-testid={testId} aria-labelledby={`login-title-${role}`} aria-describedby={`login-desc-${role}`} onClick={() => changeAccount(role)}>
                                                <span className="login-choice-icon"><Icon aria-hidden="true" /></span>
                                                <span className="login-choice-copy">
                                                    <strong id={`login-title-${role}`}>{label} account</strong>
                                                    <span id={`login-desc-${role}`}>{description}</span>
                                                </span>
                                                <ArrowRight className="login-choice-arrow" aria-hidden="true" />
                                            </button>
                                        </li>
                                    );
                                })}
                                {portalLinks.map(({ id, to, label, description, icon: Icon, testId }) => (
                                    <li key={id}>
                                        <Link to={to} className="login-choice" data-testid={testId} aria-labelledby={`login-title-${id}`} aria-describedby={`login-desc-${id}`}>
                                            <span className="login-choice-icon"><Icon aria-hidden="true" /></span>
                                            <span className="login-choice-copy">
                                                <strong id={`login-title-${id}`}>{label}</strong>
                                                <span id={`login-desc-${id}`}>{description}</span>
                                            </span>
                                            <ArrowRight className="login-choice-arrow" aria-hidden="true" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            <div className="login-staff">
                                <Shield aria-hidden="true" />
                                <span>Homelia staff?</span>
                                <Link to="/admin/login" className="login-text-link" data-testid="portal-admin"><span>Admin sign-in</span><ArrowUpRight size={20} aria-hidden="true" /></Link>
                            </div>
                        </>
                    ) : (
                        <>
                            <button type="button" className="login-text-link login-change" onClick={() => changeAccount(null)} disabled={submitting}><ArrowLeft size={22} aria-hidden="true" /><span>Change account type</span></button>
                            <h1 ref={heading} tabIndex={-1}>{creating ? `Create a ${track} account` : `${info.label} sign-in`}</h1>
                            <p className="login-intro">{creating ? (account === 'B2B_CUSTOMER' ? 'Set up an account for your company or projects.' : 'Save finishes and keep track of your laminate orders.') : info.intro}</p>
                            <form className={`auth-form login-form${creating ? ' login-register' : ''}`} onSubmit={handleSubmit} aria-busy={submitting}>
                                {creating && (
                                    <div className="login-field-row">
                                        <label className="login-field">Full name<input name="name" autoComplete="name" placeholder="Your name" value={name} onChange={event => setName(event.target.value)} required /></label>
                                        <label className="login-field">Phone<input type="tel" name="phone" autoComplete="tel" placeholder="9876543210" value={phone} onChange={event => setPhone(event.target.value)} required /></label>
                                    </div>
                                )}
                                <label className="login-field">Email address<input type="email" name="email" autoComplete={creating ? 'email' : 'username'} placeholder="you@example.com" data-testid="login-email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
                                {creating && <label className="login-field">Company name (optional)<input name="companyName" autoComplete="organization" placeholder="Your company" value={companyName} onChange={event => setCompanyName(event.target.value)} /></label>}
                                <div className="login-field">
                                    <div className="login-field-heading">
                                        <label htmlFor="login-password">Password</label>
                                        {!creating && <button type="button" className="login-text-link login-forgot" aria-expanded={showRecovery} aria-controls="login-recovery" onClick={() => setShowRecovery(!showRecovery)}><span>Forgot password?</span></button>}
                                    </div>
                                    <div className="login-password">
                                        <input id="login-password" type={showPassword ? 'text' : 'password'} name="password" autoComplete={creating ? 'new-password' : 'current-password'} placeholder={creating ? 'At least 8 characters' : 'Enter your password'} minLength={creating ? 8 : undefined} data-testid="login-password" value={password} onChange={event => setPassword(event.target.value)} required />
                                        <button type="button" className="login-password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</button>
                                    </div>
                                    {!creating && <p id="login-recovery" className="login-recovery" hidden={!showRecovery}>For help getting back into your account, <Link to="/contact?topic=account#send-message">contact Homelia support</Link>. Please don’t include your password.</p>}
                                </div>
                                {error && <p role="alert" className="auth-error login-error"><AlertCircle size={19} aria-hidden="true" /> {error}</p>}
                                <button type="submit" className="login-submit" disabled={submitting}>
                                    {submitting ? (creating ? 'Creating account…' : 'Signing in…') : (creating ? 'Create account' : 'Sign in')}
                                    {submitting ? <Loader2 className="login-spinner" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                                </button>
                            </form>
                            {canRegister && (
                                <div className="login-switch">
                                    <span>{creating ? 'Already have an account?' : 'New to Homelia?'}</span>
                                    {creating && account === 'B2B_CUSTOMER'
                                        ? <Link to="/business/login" className="login-text-link"><span>Sign in to your business account</span></Link>
                                        : <button type="button" className="login-text-link" disabled={submitting} onClick={() => changeMode(!creating)}><span>{creating ? 'Back to sign-in' : `Create a ${track} account`}</span></button>}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
            <div className="login-photo" aria-hidden="true"><img src="/editorial/login/walnut-showroom.webp" width="804" height="825" alt="" {...highPriority} /></div>
        </div>
    );
}

export default function Login() {
    const [params] = useSearchParams();
    const returnToCheckout = params.get('next') === 'checkout';
    const createBusiness = !returnToCheckout && params.get('create') === 'business';
    return <LoginFlow key={returnToCheckout ? 'checkout' : createBusiness ? 'business' : 'account'} returnToCheckout={returnToCheckout} createBusiness={createBusiness} />;
}
