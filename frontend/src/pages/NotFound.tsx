import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const NotFound = () => (
    <section className="store-not-found store-wrap">
        <p className="store-not-found-code">404</p>
        <h1>Page not found</h1>
        <p>The page you're looking for has moved or doesn't exist.</p>
        <Link to="/catalog" className="editorial-link">Browse laminates <ArrowRight size={18} /></Link>
    </section>
);

export default NotFound;
