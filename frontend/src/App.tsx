import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, matchPath, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SavedProvider } from './context/SavedContext';
import ProtectedRoute from './components/ProtectedRoute';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ProductDetail from './pages/ProductDetail';
import RequestQuote from './pages/RequestQuote';
import SampleOrder from './pages/SampleOrder';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Login from './pages/Login';
import Logout from './pages/Logout';
import Dashboard from './pages/Dashboard';
import Contact from './pages/Contact';
import FAQ from './pages/FAQ';
import BulkOrder from './pages/BulkOrder';
import NotFound from './pages/NotFound';
// Role-specific dashboards
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminLogin from './pages/admin/AdminLogin';
import DealerDashboard from './pages/dealer/DealerDashboard';
import DealerLogin from './pages/dealer/DealerLogin';
import BusinessLogin from './pages/BusinessLogin';
import ScrollToTop from './components/ScrollToTop';
import RouteMeta from './components/RouteMeta';

const BrandPage = lazy(() => import('./pages/BrandPage'));
const DurianPage = lazy(() => import('./pages/DurianPage'));
const RockstarPage = lazy(() => import('./pages/RockstarPage'));

// Layout wrapper that conditionally shows Header/Footer
function AppLayout({ children }: { children: React.ReactNode }) {
    const location = useLocation();

    // Check if current route is a dashboard (admin, dealer, or B2B customer)
    const isAdminRoute = location.pathname.startsWith('/admin');
    const isDealerRoute = location.pathname.startsWith('/dealer');
    const isB2BDashboard = location.pathname === '/dashboard' || location.pathname === '/business/login';
    const isStandaloneDashboard = isAdminRoute || isDealerRoute || isB2BDashboard;
    const isLoginRoute = matchPath('/login', location.pathname);

    if (isStandaloneDashboard) {
        // Render without Header/Footer for all dashboard pages
        return <>{children}</>;
    }

    // Render with Header/Footer for all other routes
    return (
        <div className={isLoginRoute ? 'app app--login' : 'app'}>
            <Header />
            <main className="main-content" id="main-content" tabIndex={-1}>
                {children}
            </main>
            <Footer />
        </div>
    );
}

function App() {
    return (
        <Router>
            <ScrollToTop />
            <RouteMeta />
            <AuthProvider>
                <SavedProvider>
                  <CartProvider>
                    <AppLayout>
                        <Routes>
                            {/* Public Routes */}
                            <Route path="/" element={<Home />} />

                            <Route path="/catalog" element={<Catalog />} />
                            <Route path="/product/:id" element={<ProductDetail />} />

                            <Route path="/brands/durian" element={
                                <Suspense fallback={<p className="route-loading" role="status">Loading Durian Laminates…</p>}><DurianPage /></Suspense>
                            } />
                            <Route path="/brands/rockstar" element={
                                <Suspense fallback={<p className="route-loading" role="status">Loading Rockstar Laminates…</p>}><RockstarPage /></Suspense>
                            } />
                            <Route path="/brands/:brandId" element={
                                <Suspense fallback={<p className="route-loading" role="status">Loading brand catalogues…</p>}><BrandPage /></Suspense>
                            } />

                            <Route path="/request-quote" element={<RequestQuote />} />
                            <Route path="/sample-order" element={<SampleOrder />} />
                            <Route path="/cart" element={<Cart />} />
                            <Route path="/checkout" element={<Checkout />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/logout" element={<Logout />} />
                            <Route path="/contact" element={<Contact />} />
                            <Route path="/faq" element={<FAQ />} />
                            <Route path="/bulk-order" element={<BulkOrder />} />

                            {/* Admin Routes - Standalone layout */}
                            <Route path="/admin/login" element={<AdminLogin />} />
                            <Route
                                path="/admin/*"
                                element={
                                    <ProtectedRoute allowedRoles={['ADMIN']} redirectTo="/admin/login">
                                        <AdminDashboard />
                                    </ProtectedRoute>
                                }
                            />

                            {/* Dealer Routes - Standalone layout */}
                            <Route path="/dealer/login" element={<DealerLogin />} />
                            <Route
                                path="/dealer/*"
                                element={
                                    <ProtectedRoute allowedRoles={['DEALER']} redirectTo="/dealer/login">
                                        <DealerDashboard />
                                    </ProtectedRoute>
                                }
                            />

                            {/* Business and personal customer dashboard */}
                            <Route path="/business/login" element={<BusinessLogin />} />
                            <Route
                                path="/dashboard"
                                element={
                                    <ProtectedRoute allowedRoles={['B2B_CUSTOMER', 'DEALER', 'ADMIN', 'RETAIL_CUSTOMER']}>
                                        <Dashboard />
                                    </ProtectedRoute>
                                }
                            />
                            <Route path="*" element={<NotFound />} />
                        </Routes>
                    </AppLayout>
                  </CartProvider>
                </SavedProvider>
            </AuthProvider>
        </Router>
    );
}

export default App;
