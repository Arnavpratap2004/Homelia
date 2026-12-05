import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Heart, Minus, Plus, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatPrice, products } from '../data/products';
import { editorialImage, highPriority, textureGroups, wishlistPath } from '../data/storefront';
import './Basket.css';
import './Cart.css';

function CartBreadcrumb() {
    return <nav className="basket-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Cart</span></nav>;
}

export default function Cart() {
    const { items, itemCount, updateQuantity, removeFromCart, subtotal } = useCart();
    const [announcement, setAnnouncement] = useState('');
    const heading = useRef<HTMLHeadingElement>(null);
    const itemsList = useRef<HTMLUListElement>(null);
    const nextFocus = useRef<number | null>(null);
    const gstAmount = subtotal * .18;

    useEffect(() => {
        if (nextFocus.current === null) return;
        const controls = itemsList.current?.querySelectorAll<HTMLButtonElement>('button.basket-remove');
        const next = controls?.[Math.min(nextFocus.current, controls.length - 1)] ?? heading.current;
        next?.focus();
        nextFocus.current = null;
    }, [items]);

    return (
        <div className="basket-page">
            <p className="sr-only" role="status">{announcement}</p>
            {!items.length ? (
                <div className="basket-empty">
                    <section className="basket-empty-opening" aria-labelledby="cart-title">
                        <div className="basket-empty-copy">
                            <CartBreadcrumb />
                            <div className="basket-empty-intro">
                                <h1 id="cart-title" tabIndex={-1} ref={heading}>Your cart is <span>empty.</span></h1>
                                <p>Explore woodgrains, solids and stone finishes for your project.</p>
                                <Link to="/catalog" className="basket-cta basket-cta--primary">Browse laminates <ArrowRight size={22} aria-hidden="true" /></Link>
                                <Link to={wishlistPath} className="basket-saved-link"><Heart size={22} aria-hidden="true" /><span>View saved finishes</span></Link>
                            </div>
                        </div>
                        <div className="basket-empty-photo"><img src={editorialImage('basket/cart-samples')} alt="Walnut, oak, burgundy and stone laminate samples on a sunlit table" width="958" height="589" {...highPriority} /></div>
                    </section>
                    <section className="basket-wrap basket-shop-finishes" aria-labelledby="cart-finishes">
                        <h2 id="cart-finishes">Shop by finish</h2>
                        <ul>{textureGroups.map(group => (
                            <li key={group.id}><Link to={`/catalog?texture=${group.id}`}>
                                <img src={editorialImage(`basket/${group.id}`)} alt="" width="96" height="79" />
                                <span>{group.label}</span><ArrowRight size={23} aria-hidden="true" />
                            </Link></li>
                        ))}</ul>
                    </section>
                </div>
            ) : (
                <div className="basket-wrap basket-filled">
                    <CartBreadcrumb />
                    <div className="basket-title">
                        <h1 tabIndex={-1} id="cart-title" ref={heading}>Your cart</h1>
                        <p>{items.length} {items.length === 1 ? 'finish' : 'finishes'} · {itemCount} {itemCount === 1 ? 'sheet' : 'sheets'}</p>
                    </div>
                    <div className="basket-filled-layout">
                        <section aria-labelledby="basket-items-heading">
                            <h2 id="basket-items-heading" className="sr-only">Cart items</h2>
                            <div className="basket-item-head" aria-hidden="true"><span>Laminate</span><span>Quantity</span><span>Line total</span></div>
                            <ul className="basket-items" ref={itemsList}>
                                {items.map((item, index) => {
                                    const known = products.find(product => product.sku === item.sku);
                                    const minimum = item.moq || known?.moq || 1;
                                    const image = item.image && !item.image.startsWith('/images/products/') ? item.image : known?.images[0];
                                    const changeQuantity = (step: number) => {
                                        const quantity = Math.max(minimum, item.quantity + step);
                                        updateQuantity(item.productId, quantity);
                                        setAnnouncement(`${item.name}: ${quantity} ${quantity === 1 ? 'sheet' : 'sheets'}.`);
                                    };
                                    return (
                                        <li className="basket-item" key={item.productId}>
                                            <div className="basket-item-product">
                                                <Link to={`/product/${item.productId}`} className="basket-item-image" style={{ backgroundColor: item.color || known?.colors[0] }} aria-label={`View ${item.name}`}>
                                                    {image && !image.startsWith('/images/products/') && <img src={image} alt="" loading="lazy" onError={event => { event.currentTarget.hidden = true; }} />}
                                                </Link>
                                                <div>
                                                    <h3><Link to={`/product/${item.productId}`}>{item.name}</Link></h3>
                                                    <p>{item.sku}</p>
                                                    <p>{formatPrice(item.price)} / sheet</p>
                                                </div>
                                            </div>
                                            <div className="basket-item-qty">
                                                <div className="basket-stepper" role="group" aria-label={`${item.name} quantity`}>
                                                    <button type="button" onClick={() => changeQuantity(-1)} aria-label={`Decrease ${item.name} quantity`} disabled={item.quantity <= minimum}><Minus size={16} aria-hidden="true" /></button>
                                                    <span>{item.quantity}</span>
                                                    <button type="button" onClick={() => changeQuantity(1)} aria-label={`Increase ${item.name} quantity`}><Plus size={16} aria-hidden="true" /></button>
                                                </div>
                                                <span>Minimum {minimum} {minimum === 1 ? 'sheet' : 'sheets'}</span>
                                            </div>
                                            <div className="basket-item-total">
                                                <span className="sr-only">Line total: </span><strong>{formatPrice(item.price * item.quantity)}</strong>
                                                <button type="button" className="basket-remove" onClick={() => {
                                                    nextFocus.current = index;
                                                    removeFromCart(item.productId);
                                                    setAnnouncement(`${item.name} removed from your cart.`);
                                                }} aria-label={`Remove ${item.name}`}><Trash2 size={18} aria-hidden="true" /></button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                            <div className="basket-filled-links">
                                <Link to="/catalog" className="basket-text-link"><ArrowLeft size={18} aria-hidden="true" /> Continue shopping</Link>
                                <Link to={wishlistPath} className="basket-text-link"><Heart size={18} aria-hidden="true" /> View saved finishes</Link>
                            </div>
                        </section>
                        <aside className="basket-order" aria-labelledby="basket-summary-heading">
                            <h2 id="basket-summary-heading">Order summary</h2>
                            <dl>
                                <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
                                <div><dt>GST (18%)</dt><dd>{formatPrice(gstAmount)}</dd></div>
                                <div><dt>Shipping</dt><dd>Calculated at checkout</dd></div>
                                <div className="basket-order-total"><dt>Total before shipping</dt><dd>{formatPrice(subtotal + gstAmount)}</dd></div>
                            </dl>
                            <Link to="/checkout" className="basket-cta basket-cta--primary">Proceed to checkout <ArrowRight size={20} aria-hidden="true" /></Link>
                            <p className="basket-order-note">No payment is taken online.</p>
                            <div className="basket-trade"><h3>Ordering in bulk?</h3><Link className="basket-text-link" to="/request-quote">Request a quote <ArrowRight size={18} aria-hidden="true" /></Link></div>
                        </aside>
                    </div>
                </div>
            )}
        </div>
    );
}
