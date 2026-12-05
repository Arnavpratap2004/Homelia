import { Link } from 'react-router-dom';
import PortalLogin from '../components/PortalLogin';

export default function BusinessLogin() {
    return (
        <PortalLogin
            role="B2B_CUSTOMER"
            home="/dashboard"
            loginPath="/business/login"
            layout="centered"
            heading="Business sign-in"
            intro="Use the work email registered to your business account."
            emailLabel="Work email"
            emailPlaceholder="you@company.com"
            submitLabel="Sign in to business account"
            switchLabel="Choose another account type"
            wrongRoleMessage="This isn’t a Homelia business account. Choose another account type and try again."
            recovery={<>For help getting back into your account, <Link to="/contact?topic=account#send-message">contact Homelia support</Link>. Please don’t include your password.</>}
            photo={{ src: '/editorial/quote/project-portrait.webp', width: 564, height: 736 }}
            footer={<p className="portal-login-note">New to Homelia? <Link to="/login?create=business">Create a business account</Link></p>}
        />
    );
}
