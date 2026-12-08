import React, { useState, useEffect } from 'react';
import { supabase } from './db/supabaseClient';
import { getPricePerUnit as priceFor, inSeason } from './pricing';

// Admin page showing simple table of orders
function AdminOrders({ config }) {
    const { cards, season, settingsKey } = config;
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [grandTotalQty, setGrandTotalQty] = useState(0);
    const [isForcedOpen, setIsForcedOpen] = useState(false);
    const [updatingSettings, setUpdatingSettings] = useState(false);

    const getPricePerUnit = (totalQty) => priceFor(config.pricingTiers, totalQty);

    async function fetchOrders() {
        setLoading(true);
        const { data, error } = await inSeason(supabase.from('cny_card_orders').select('*'), season)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching orders:', error);
        } else {
            setOrders(data || []);
            const total = (data || []).reduce((acc, order) => {
                return acc + (order.card_type_a_qty || 0) + (order.card_type_b_qty || 0);
            }, 0);
            setGrandTotalQty(total);
        }
        setLoading(false);
    }

    async function fetchSettings() {
        try {
            const { data } = await supabase
                .from('cny_card_settings')
                .select('value')
                .eq('key', settingsKey)
                .maybeSingle();

            setIsForcedOpen(data ? data.value : false);
        } catch (err) {
            console.error('Error fetching settings:', err);
        }
    }

    useEffect(() => {
        fetchOrders();
        fetchSettings();

        // Set up real-time subscription for orders
        const channel = supabase
            .channel('admin-table-changes')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'cny_card_orders' },
                () => fetchOrders() // Simple refresh on any change
            )
            .subscribe();

        // Set up real-time subscription for settings
        const settingsChannel = supabase
            .channel('settings-changes')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'cny_card_settings' },
                () => fetchSettings()
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
            supabase.removeChannel(settingsChannel);
        };
    }, []);



    async function handleToggleForcedOpen() {
        setUpdatingSettings(true);
        const newValue = !isForcedOpen;

        const { error } = await supabase
            .from('cny_card_settings')
            .upsert({ key: settingsKey, value: newValue }, { onConflict: 'key' });

        if (error) {
            console.error('Error updating settings:', error);
            alert('更新失敗，請確認資料表 cny_card_settings 是否已建立。');
        } else {
            setIsForcedOpen(newValue);
        }
        setUpdatingSettings(false);
    }

    // Calculate current dynamic price
    const currentPrice = getPricePerUnit(grandTotalQty);

    if (loading && orders.length === 0) {
        return <div style={{ color: 'white', padding: '2rem', textAlign: 'center' }}>Loading orders...</div>;
    }

    return (
        <div className="admin-container" style={{ maxWidth: '1200px', margin: '0 auto', color: 'white' }}>
            <div className="glass-card admin-card">
                <div style={{ marginBottom: '2rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <h1 style={{ fontSize: '2rem', margin: 0 }}>📋 {config.year} 預訂管理後台</h1>
                        <a href="./" style={{ color: 'var(--accent-gold)', textDecoration: 'underline' }}>返回首頁</a>
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', padding: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }}>
                        <span style={{ fontSize: '0.9rem', color: '#94a3b8' }}>系統操作：</span>
                        <button
                            onClick={handleToggleForcedOpen}
                            disabled={updatingSettings}
                            style={{
                                background: isForcedOpen ? '#ef4444' : '#10b981',
                                color: 'white',
                                border: 'none',
                                padding: '8px 16px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: 'bold',
                                opacity: updatingSettings ? 0.7 : 1,
                                transition: 'all 0.2s',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                            }}
                        >
                            {isForcedOpen ? '🔴 關閉手動加開 (目前開啟中)' : '🟢 手動加開預訂'}
                        </button>
                    </div>
                </div>


                {isForcedOpen && (
                    <div style={{
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid #ef4444',
                        padding: '10px',
                        borderRadius: '8px',
                        marginBottom: '1rem',
                        textAlign: 'center',
                        color: '#f87171',
                        fontSize: '0.9rem'
                    }}>
                        ⚠️ 目前已手動開啟預訂功能，即便超過截止時間，前端仍可送出訂單。
                    </div>
                )}

                <div className="stats-panel" style={{
                    display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem',
                    background: 'rgba(0,0,0,0.3)', padding: '1.5rem', borderRadius: '12px'
                }}>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ color: '#ccc', fontSize: '0.9rem' }}>累積總張數</div>
                        <div style={{ fontSize: '2rem', color: 'var(--accent-gold)', fontWeight: 'bold' }}>{grandTotalQty.toLocaleString()}</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ color: '#ccc', fontSize: '0.9rem' }}>目前適用單價</div>
                        <div style={{ fontSize: '2rem', color: '#10b981', fontWeight: 'bold' }}>${currentPrice}</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ color: '#ccc', fontSize: '0.9rem' }}>預估總額</div>
                        <div style={{ fontSize: '2rem', color: 'var(--text-white)', fontWeight: 'bold' }}>${(grandTotalQty * currentPrice).toLocaleString()}</div>
                    </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                    <table className="admin-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ borderBottom: '2px solid var(--accent-gold)', color: 'var(--text-gold)' }}>
                                <th style={{ padding: '12px', textAlign: 'left' }}>日期</th>
                                <th style={{ padding: '12px', textAlign: 'left' }}>姓名</th>
                                <th style={{ padding: '12px', textAlign: 'left' }}>事業體</th>
                                <th style={{ padding: '12px', textAlign: 'center' }}>A {cards[0].name}</th>
                                <th style={{ padding: '12px', textAlign: 'center' }}>B {cards[1].name}</th>
                                <th style={{ padding: '12px', textAlign: 'center' }}>總張數</th>
                                <th style={{ padding: '12px', textAlign: 'right' }}>預估應付</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map(order => {
                                const orderTotal = (order.card_type_a_qty || 0) + (order.card_type_b_qty || 0);
                                const dynamicTotal = Math.ceil(orderTotal * currentPrice);

                                return (
                                    <tr key={order.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                        <td data-label="日期" style={{ padding: '12px', color: '#ccc', fontSize: '0.85rem' }}>
                                            {new Date(order.created_at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                        </td>
                                        <td data-label="姓名" style={{ padding: '12px', fontWeight: 'bold' }}>{order.name}</td>
                                        <td data-label="事業體" style={{ padding: '12px' }}>{order.department}</td>
                                        <td data-label="Design A" style={{ padding: '12px', textAlign: 'center', color: '#ccc' }}>{order.card_type_a_qty || '-'}</td>
                                        <td data-label="Design B" style={{ padding: '12px', textAlign: 'center', color: '#ccc' }}>{order.card_type_b_qty || '-'}</td>
                                        <td data-label="總張數" style={{ padding: '12px', textAlign: 'center', fontSize: '1.1rem' }}>{orderTotal}</td>
                                        <td data-label="預估應付" style={{ padding: '12px', textAlign: 'right', color: '#10b981', fontWeight: 'bold' }}>
                                            ${dynamicTotal.toLocaleString()}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

export default AdminOrders;

