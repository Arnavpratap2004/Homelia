import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { editorialImage, highPriority } from '../data/storefront';
import './PortalLogin.css';

interface PortalLoginProps {
    role: 'ADMIN' | 'DEALER' | 'B2B_CUSTOMER';
    /** Dashboard root, e.g. "/admin". */
    home: string;
    /** Path of this sign-in page. Defaults to `${home}/login`. */
    loginPath?: string;
    /** "split" puts the back link top right; "centered" centres the heading and puts the back link top left. */
    layout?: 'split' | 'centered';
    switchLabel?: string;
    heading: string;
    intro: string;
    emailLabel: string;
    emailPlaceholder: string;
    submitLabel: string;
    wrongRoleMessage: string;
    recovery: ReactNode;
    photo: { src: string; width: number; height: number };
    footer?: ReactNode;
}

// Send people back to the dashboard page they were trying to open, if any
function returnPath(state: unknown, home: string, loginPath: string) {
    const from = (state as { from?: { pathname?: string } } | null)?.from?.pathname;
    return from && from.startsWith(home) && from !== loginPath ? from : home;
}

export default function PortalLogin({ role, home, loginPath = `${home}/login`, layout = 'split', switchLabel = 'Choose a different account', heading, intro, emailLabel, emailPlaceholder, submitLabel, wrongRoleMessage, recovery, photo, footer }: PortalLoginProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const { login, logout, user, isLoading: authLoading } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showRecovery, setShowRecovery] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const destination = returnPath(location.state, home, loginPath);
    const id = role === 'B2B_CUSTOMER' ? 'business' : role.toLowerCase();
    const centered = layout === 'centered';

    useEffect(() => {
        if (!authLoading && !submitting && user?.role === role) navigate(destination, { replace: true });
    }, [authLoading, submitting, user, role, navigate, destination]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;
        setError('');
        setSubmitting(true);
        try {
            const result = await login(email, password, role);
            if (!result.success || !result.user) {
                setError(result.error || 'Could not sign in. Please try again.');
            } else if (result.user.role !== role) {
                await logout();
                setError(wrongRoleMessage);
            } else {
                navigate(destination, { replace: true });
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
        } finally {
            setSubmitting(false);
        }
    }

    const forgotButton = <button type="button" className="portal-login-forgot" aria-expanded={showRecovery} aria-controls={`${id}-recovery`} onClick={() => setShowRecovery(!showRecovery)}>Forgot password?</button>;

    return (
        <div className={`portal-login portal-login--${id}${centered ? ' portal-login--centered' : ''}`}>
            <div className="portal-login-photo">
                <img className="portal-login-image" src={photo.src} width={photo.width} height={photo.height} alt="" {...highPriority} />
                <Link to="/" className="portal-login-logo" aria-label="Homelia home">
                    <img src={editorialImage('homelia-wordmark-light')} width="480" height="210" alt="Homelia" />
                </Link>
            </div>

            <main className="portal-login-panel">
                {centered
                    ? <Link to="/" className="portal-login-back"><ArrowLeft aria-hidden="true" /> Back to Homelia</Link>
                    : <Link to="/" className="portal-login-back">Back to Homelia <ArrowRight aria-hidden="true" /></Link>}

                <div className="portal-login-content">
                    {authLoading || (user?.role === role && !submitting) ? (
                        <p className="portal-login-loading" role="status"><Loader2 className="portal-login-spinner" aria-hidden="true" /> Checking your account…</p>
                    ) : (
                        <>
                            <h1>{heading}</h1>
                            <p className="portal-login-intro">{intro}</p>

                            <form className="portal-login-form" onSubmit={handleSubmit} aria-busy={submitting}>
                                <div className="portal-login-field">
                                    <label htmlFor={`${id}-email`}>{emailLabel}</label>
                                    <input id={`${id}-email`} type="email" name="email" autoComplete="username" placeholder={emailPlaceholder} value={email} onChange={event => setEmail(event.target.value)} required />
                                </div>

                                <div className="portal-login-field">
                                    <div className="portal-login-label-row">
                                        <label htmlFor={`${id}-password`}>Password</label>
                                        {!centered && forgotButton}
                                    </div>
                                    <div className="portal-login-password">
                                        <input id={`${id}-password`} type={showPassword ? 'text' : 'password'} name="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={event => setPassword(event.target.value)} required />
                                        <button type="button" className="portal-login-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                                            {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                                        </button>
                                    </div>
                                    {centered && <div className="portal-login-forgot-row">{forgotButton}</div>}
                                    <p id={`${id}-recovery`} className="portal-login-recovery" hidden={!showRecovery}>{recovery}</p>
                                </div>

                                {error && <p role="alert" className="portal-login-error"><AlertCircle aria-hidden="true" /> {error}</p>}

                                <button type="submit" className="portal-login-submit" disabled={submitting}>
                                    {submitting ? 'Signing in…' : submitLabel}
                                    {submitting ? <Loader2 className="portal-login-spinner" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                                </button>
                            </form>

                            {footer}
                            <Link to="/login" className="portal-login-switch">{switchLabel}</Link>
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
