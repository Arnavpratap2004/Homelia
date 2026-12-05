import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { editorialImage, highPriority } from '../../data/storefront';
import './AdminLogin.css';

// Send staff back to the admin page they were trying to open, if any
function adminDestination(state: unknown) {
    const from = (state as { from?: { pathname?: string } } | null)?.from?.pathname;
    return from && from.startsWith('/admin') && from !== '/admin/login' ? from : '/admin';
}

export default function AdminLogin() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login, logout, user, isLoading: authLoading } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showRecovery, setShowRecovery] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const destination = adminDestination(location.state);

    useEffect(() => {
        if (!authLoading && !submitting && user?.role === 'ADMIN') navigate(destination, { replace: true });
    }, [authLoading, submitting, user, navigate, destination]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;
        setError('');
        setSubmitting(true);
        try {
            const result = await login(email, password, 'ADMIN');
            if (!result.success || !result.user) {
                setError(result.error || 'Could not sign in. Please try again.');
            } else if (result.user.role !== 'ADMIN') {
                await logout();
                setError('This isn’t a Homelia staff account. Use the customer sign-in instead.');
            } else {
                navigate(destination, { replace: true });
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="admin-login">
            <div className="admin-login-photo">
                <img className="admin-login-image" src="/editorial/login/walnut-showroom.webp" width="804" height="825" alt="" {...highPriority} />
                <Link to="/" className="admin-login-logo" aria-label="Homelia home">
                    <img src={editorialImage('homelia-wordmark-light')} width="480" height="210" alt="Homelia" />
                </Link>
            </div>

            <main className="admin-login-panel">
                <Link to="/" className="admin-login-back">Back to Homelia <ArrowRight aria-hidden="true" /></Link>

                <div className="admin-login-content">
                    {authLoading || (user?.role === 'ADMIN' && !submitting) ? (
                        <p className="admin-login-loading" role="status"><Loader2 className="admin-login-spinner" aria-hidden="true" /> Checking your account…</p>
                    ) : (
                        <>
                            <h1>Admin sign-in</h1>
                            <p className="admin-login-intro">Use your staff account to access Homelia Admin.</p>

                            <form className="admin-login-form" onSubmit={handleSubmit} aria-busy={submitting}>
                                <div className="admin-login-field">
                                    <label htmlFor="admin-email">Work email</label>
                                    <input id="admin-email" type="email" name="email" autoComplete="username" placeholder="Enter your work email" value={email} onChange={event => setEmail(event.target.value)} required />
                                </div>

                                <div className="admin-login-field">
                                    <div className="admin-login-label-row">
                                        <label htmlFor="admin-password">Password</label>
                                        <button type="button" className="admin-login-forgot" aria-expanded={showRecovery} aria-controls="admin-recovery" onClick={() => setShowRecovery(!showRecovery)}>Forgot password?</button>
                                    </div>
                                    <div className="admin-login-password">
                                        <input id="admin-password" type={showPassword ? 'text' : 'password'} name="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={event => setPassword(event.target.value)} required />
                                        <button type="button" className="admin-login-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                                            {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                                        </button>
                                    </div>
                                    <p id="admin-recovery" className="admin-login-recovery" hidden={!showRecovery}>
                                        To reset a staff password, <Link to="/contact?topic=account#send-message">contact Homelia support</Link>. Please don’t include your password.
                                    </p>
                                </div>

                                {error && <p role="alert" className="admin-login-error"><AlertCircle aria-hidden="true" /> {error}</p>}

                                <button type="submit" className="admin-login-submit" disabled={submitting}>
                                    {submitting ? 'Signing in…' : 'Sign in to admin'}
                                    {submitting ? <Loader2 className="admin-login-spinner" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                                </button>
                            </form>

                            <Link to="/login" className="admin-login-switch">Choose a different account</Link>
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
