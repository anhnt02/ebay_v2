import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getMyOrders, cancelOrder } from '../api/orderApi';
import { useToast } from '../components/Toast';
import { formatCurrency } from '../utils/formatUtils';
import { normalizeProductImageUrl } from '../utils/imageUtils';
import './MyOrdersPage.css';

const PAGE_SIZE = 50;

const TABS = [
  { label: 'Orders', key: 'ALL' },
  { label: 'Pending Payment', key: 'PENDING_PAYMENT' },
  { label: 'Paid', key: 'PAID' },
  { label: 'Processing', key: 'PROCESSING' },
  { label: 'Shipped', key: 'SHIPPED' },
  { label: 'Delivered', key: 'DELIVERED' },
  { label: 'Cancelled items', key: 'CANCELLED' },
];

const MyOrdersPage = () => {
  const { showSuccess, showError } = useToast();
  
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTab, setActiveTab] = useState('ALL');
  
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await getMyOrders(null, 1, PAGE_SIZE);
      setOrders(data.items || []);
    } catch (err) {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const getPlaceholderImage = () => {
    return 'https://via.placeholder.com/150?text=No+Image';
  };

  // e.g., "Mar 04, 2022"
  const formatDateLikeEbay = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  };
  
  // e.g., "Mon, Mar 14"
  const formatDayAndMonth = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const getEstimatedDeliveryRange = (orderDateStr) => {
    const orderDate = new Date(orderDateStr);
    const minDate = new Date(orderDate);
    minDate.setDate(minDate.getDate() + 3);
    const maxDate = new Date(orderDate);
    maxDate.setDate(maxDate.getDate() + 7);
    
    return `Estimated delivery ${formatDayAndMonth(minDate)} - ${formatDayAndMonth(maxDate)}`;
  };

  const filteredOrders = useMemo(() => {
    if (activeTab === 'ALL') return orders;
    return orders.filter(o => o.status === activeTab);
  }, [orders, activeTab]);

  const handleCancel = async (orderId) => {
    const ok = window.confirm('Are you sure you want to cancel this order?');
    if (!ok) return;

    try {
      setActionLoadingId(orderId);
      await cancelOrder(orderId);
      showSuccess(`Order #${orderId} cancelled successfully`);
      fetchOrders();
    } catch(err) {
      showError(err.message || 'Failed to cancel the order');
    } finally {
      setActionLoadingId(null);
    }
  };

  const getLatestPayment = (order) => {
    if (!order.payments || !order.payments.length) return null;
    return order.payments[order.payments.length - 1];
  };

  return (
    <div className="ebay-my-orders-page">
       <div className="ebay-orders-header-row">
         <h1>Purchase history</h1>
       </div>

       <div className="ebay-orders-tabs">
         {TABS.map(tab => (
           <button 
             key={tab.key}
             className={`ebay-orders-tab ${activeTab === tab.key ? 'active' : ''}`}
             onClick={() => setActiveTab(tab.key)}
           >
             {tab.label}
           </button>
         ))}
       </div>

       {loading ? (
         <div className="my-orders-loading">Loading your orders...</div>
       ) : error ? (
         <div className="my-orders-error">Failed to load orders. Please try again.</div>
       ) : filteredOrders.length === 0 ? (
         <div className="my-orders-empty">
            <h3>No orders found</h3>
            <p>You have no orders matching this filter.</p>
            <Link to="/" className="btn-shop-now">Shop Now</Link>
         </div>
       ) : (
         <div className="ebay-orders-list">
           {filteredOrders.map(order => {
             const latestPayment = getLatestPayment(order);
             const canCancel = order.status === 'PENDING_PAYMENT';
             const isPayPalPending = order.status === 'PENDING_PAYMENT' && latestPayment?.method === 'PAYPAL';
             
             // Try to get seller name from first item
             const sellerName = order.items && order.items.length > 0 ? order.items[0].sellerName : 'Unknown Seller';

             return (
               <div className="ebay-order-card" key={order.id}>
                 <div className="ebay-order-card-header">
                    <div className="header-col">
                       <span className="header-label">ORDER DATE</span>
                       <span className="header-value">{formatDateLikeEbay(order.orderDate)}</span>
                    </div>
                    <div className="header-col">
                       <span className="header-label">ORDER NUMBER</span>
                       <span className="header-value">{order.id}</span>
                    </div>
                    <div className="header-col">
                       <span className="header-label">SOLD BY</span>
                       <span className="header-value seller-link">{sellerName}</span>
                    </div>
                    <div className="header-col text-right">
                       <span className="header-label">ORDER TOTAL</span>
                       <span className="header-value bold-price">{formatCurrency(order.totalPrice)}</span>
                    </div>
                 </div>

                 <div className="ebay-order-card-body">
                   <div className="ebay-order-items-wrapper">
                     {order.items?.map(item => (
                       <div className="ebay-order-item-row" key={item.id}>
                         <div className="ebay-item-image-col">
                           <div className="ebay-item-image-box">
                             <img src={normalizeProductImageUrl(item.thumbnailUrl) || getPlaceholderImage()} alt={item.productTitle} />
                           </div>
                         </div>
                         
                         <div className="ebay-item-details-col">
                           <Link to={`/products/${item.productId}`} className="ebay-item-title">{item.productTitle}</Link>
                           
                           {/* INLINE TRACKING BOX */}
                           <div className="ebay-inline-tracking-wrapper">
                             {order.status === 'DELIVERED' && (
                                <div className="ebay-inline-tracking-box delivered">
                                  <div className="icon-wrapper">
                                     <svg viewBox="0 0 24 24" fill="#128a09" width="24" height="24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"></path></svg>
                                  </div>
                                  <div className="text-wrapper">
                                    <div className="tracking-status-title">Delivered on {formatDayAndMonth(order.orderDate)}</div>
                                    {order.trackingNumber && <div className="tracking-number">Tracking number: <Link to={`/orders/${order.id}/tracking`}>{order.trackingNumber}</Link></div>}
                                    <div className="tracking-subtext">This item has been delivered.</div>
                                  </div>
                                </div>
                             )}
                             {order.status === 'SHIPPED' && (
                                <div className="ebay-inline-tracking-box shipped">
                                  <div className="icon-wrapper info-icon">
                                     <svg viewBox="0 0 24 24" fill="#3665f3" width="24" height="24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"></path></svg>
                                  </div>
                                  <div className="text-wrapper">
                                    <div className="tracking-status-title">{getEstimatedDeliveryRange(order.orderDate)}</div>
                                    {order.trackingNumber && <div className="tracking-number">Tracking number: <Link to={`/orders/${order.id}/tracking`}>{order.trackingNumber}</Link></div>}
                                    <div className="tracking-subtext">The seller has shipped your item.</div>
                                  </div>
                                </div>
                             )}
                             {order.status === 'PROCESSING' && (
                                <div className="ebay-inline-tracking-box processing">
                                  <div className="icon-wrapper info-icon">
                                     <svg viewBox="0 0 24 24" fill="#3665f3" width="24" height="24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"></path></svg>
                                  </div>
                                  <div className="text-wrapper">
                                    <div className="tracking-status-title">{getEstimatedDeliveryRange(order.orderDate)}</div>
                                    <div className="tracking-subtext">Seller is preparing your order.</div>
                                  </div>
                                </div>
                             )}
                             {order.status === 'PENDING_PAYMENT' && (
                                <div className="ebay-inline-tracking-box pending">
                                  <div className="icon-wrapper info-icon">
                                     <svg viewBox="0 0 24 24" fill="#e53238" width="24" height="24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"></path></svg>
                                  </div>
                                  <div className="text-wrapper">
                                    <div className="tracking-status-title">Awaiting Payment</div>
                                    <div className="tracking-subtext">Please pay for this item to complete your order.</div>
                                  </div>
                                </div>
                             )}
                           </div>
                         </div>
                       </div>
                     ))}
                   </div>
                   
                   <div className="ebay-order-actions-col">
                     <Link to={`/orders/${order.id}`} className="ebay-btn ebay-btn-primary">View order details</Link>

                     {isPayPalPending && (
                        <Link to={`/orders/${order.id}`} className="ebay-btn ebay-btn-primary mt-2">Pay Now</Link>
                     )}
                     
                     {(order.status === 'SHIPPED' || order.status === 'DELIVERED') && (
                       <Link to={`/orders/${order.id}/tracking`} className="ebay-btn ebay-btn-secondary mt-2">Track Package</Link>
                     )}

                     {canCancel ? (
                        <button 
                           className="ebay-btn ebay-btn-secondary ebay-btn-cancel mt-2" 
                           onClick={(e) => {
                               e.preventDefault();
                               handleCancel(order.id);
                           }}
                           disabled={actionLoadingId === order.id}
                        >
                           {actionLoadingId === order.id ? 'Cancelling...' : 'Cancel order'}
                        </button>
                     ) : (
                        <button className="ebay-btn ebay-btn-secondary mt-2">Return this item</button>
                     )}
                     
                     <button className="ebay-btn ebay-btn-secondary mt-2">View similar items</button>
                     
                     <div className="ebay-more-actions mt-2">
                        <span>More actions</span>
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"></path></svg>
                     </div>
                   </div>
                 </div>
               </div>
             )
           })}
         </div>
       )}
    </div>
  );
};

export default MyOrdersPage;
