import { Link } from 'react-router-dom';
import PortalLogin from '../../components/PortalLogin';

export default function DealerLogin() {
    return (
        <PortalLogin
            role="DEALER"
            home="/dealer"
            heading="Dealer sign-in"
            intro="Use your dealer account to view trade pricing, stock and orders."
            emailLabel="Email address"
            emailPlaceholder="Enter your dealer email"
            submitLabel="Sign in to dealer portal"
            wrongRoleMessage="This isn’t a Homelia dealer account. Use the customer sign-in instead."
            recovery={<>To reset a dealer password, <Link to="/contact?topic=account#send-message">contact Homelia support</Link>. Please don’t include your password.</>}
            photo={{ src: '/editorial/bulk/trade-studio.webp', width: 923, height: 730 }}
            footer={<p className="portal-login-note">New dealer? <Link to="/contact?topic=dealer">Request a dealer account</Link></p>}
        />
    );
}
