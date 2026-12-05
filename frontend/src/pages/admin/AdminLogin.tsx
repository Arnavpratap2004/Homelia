import { Link } from 'react-router-dom';
import PortalLogin from '../../components/PortalLogin';

export default function AdminLogin() {
    return (
        <PortalLogin
            role="ADMIN"
            home="/admin"
            heading="Admin sign-in"
            intro="Use your staff account to access Homelia Admin."
            emailLabel="Work email"
            emailPlaceholder="Enter your work email"
            submitLabel="Sign in to admin"
            wrongRoleMessage="This isn’t a Homelia staff account. Use the customer sign-in instead."
            recovery={<>To reset a staff password, <Link to="/contact?topic=account#send-message">contact Homelia support</Link>. Please don’t include your password.</>}
            photo={{ src: '/editorial/login/walnut-showroom.webp', width: 804, height: 825 }}
        />
    );
}
