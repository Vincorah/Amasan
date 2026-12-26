/* ==========================================================================
   Amasan Admin-Only Finance Controller
   Balances and earnings are NEVER shown to readers, writers, or editors.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const token = getAuthToken();
    const user = getCurrentUser();

    const adminGate = document.getElementById('adminGate');
    const adminGateMsg = document.getElementById('adminGateMsg');
    const adminLoginBtn = document.getElementById('adminLoginBtn');
    const adminFinanceContent = document.getElementById('adminFinanceContent');

    const availableEl = document.getElementById('availableBalance');
    const totalEarnedEl = document.getElementById('totalEarned');
    const pendingEl = document.getElementById('pendingWithdrawal');
    const totalWithdrawnEl = document.getElementById('totalWithdrawn');
    const historyHead = document.getElementById('historyHead');
    const historyBody = document.getElementById('historyBody');
    const userSelect = document.getElementById('earningUserSelect');
    const monthInput = document.getElementById('earningMonth');
    const recordForm = document.getElementById('recordEarningForm');
    const recordBtn = document.getElementById('recordEarningBtn');
    const recordMsg = document.getElementById('recordEarningMsg');

    let activeTab = 'users';
    let userBalances = [];
    let historyData = { earnings: [], withdrawals: [] };

    if (monthInput) {
        const now = new Date();
        monthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }

    function showRestricted(message, hideLogin = false) {
        if (adminFinanceContent) adminFinanceContent.style.display = 'none';
        if (adminGate) adminGate.style.display = 'block';
        if (adminGateMsg && message) adminGateMsg.textContent = message;
        if (adminLoginBtn) adminLoginBtn.style.display = hideLogin ? 'none' : 'inline-flex';
    }

    function showAdminPanel() {
        if (adminGate) adminGate.style.display = 'none';
        if (adminFinanceContent) adminFinanceContent.style.display = 'block';
    }

    // Immediate client-side gate (real enforcement is strictly on the backend API)
    if (!token || !user) {
        showRestricted('Please log in with an administrator account to access confidential earnings and balance records.');
        return;
    }

    if (user.role !== 'admin') {
        showRestricted('Your current role does not have permission to view earnings or balance data. Only administrators can access this page.', true);
        return;
    }

    function formatCurrency(val) {
        return `$${Number(val || 0).toFixed(2)}`;
    }

    function statusBadge(status) {
        const s = String(status || '').toLowerCase();
        if (s === 'cleared' || s === 'approved') return `<span class="badge badge-accent">${escapeHtml(status)}</span>`;
        if (s === 'pending') return `<span class="badge badge-pending">${escapeHtml(status)}</span>`;
        return `<span class="badge badge-danger">${escapeHtml(status)}</span>`;
    }

    function renderUserDropdown() {
        if (!userSelect) return;
        const current = userSelect.value;
        userSelect.innerHTML = '<option value="">Select user...</option>' + userBalances.map(u => `
            <option value="${Number(u.id)}">${escapeHtml(u.username)} (${escapeHtml(u.role)})</option>
        `).join('');
        if (current) userSelect.value = current;
    }

    function renderHistory() {
        if (activeTab === 'users') {
            historyHead.innerHTML = `
                <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Total Earned</th>
                    <th>Pending</th>
                    <th>Withdrawn</th>
                    <th>Available Balance</th>
                </tr>
            `;
            if (userBalances.length === 0) {
                historyBody.innerHTML = `
                    <tr><td colspan="6" class="text-center text-muted" style="padding: 2.5rem;">No users found.</td></tr>
                `;
                return;
            }
            historyBody.innerHTML = userBalances.map(u => `
                <tr>
                    <td>
                        <div class="table-cell-author">
                            <span class="user-avatar" style="width: 28px; height: 28px; font-size: 0.72rem;">${escapeHtml(getInitials(u.username))}</span>
                            <div>
                                <div style="font-weight: 700; color: var(--text-primary);">${escapeHtml(u.username)}</div>
                                <div class="text-muted" style="font-size: 0.78rem;">${escapeHtml(u.email)}</div>
                            </div>
                        </div>
                    </td>
                    <td><span class="badge badge-neutral">${escapeHtml(u.role)}</span></td>
                    <td>${formatCurrency(u.totalEarned)}</td>
                    <td style="color: var(--amber-text);">${formatCurrency(u.pendingWithdrawal)}</td>
                    <td class="text-secondary">${formatCurrency(u.totalWithdrawn)}</td>
                    <td style="font-weight: 800; color: var(--accent-light);">${formatCurrency(u.availableBalance)}</td>
                </tr>
            `).join('');
        } else if (activeTab === 'earnings') {
            historyHead.innerHTML = `
                <tr>
                    <th>User</th>
                    <th>Period</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Recorded</th>
                </tr>
            `;
            const rows = historyData.earnings || [];
            if (rows.length === 0) {
                historyBody.innerHTML = `
                    <tr><td colspan="5" class="text-center text-muted" style="padding: 2.5rem;">No earnings recorded yet.</td></tr>
                `;
                return;
            }
            historyBody.innerHTML = rows.map(e => `
                <tr>
                    <td style="font-weight: 600;">${escapeHtml(e.username)}</td>
                    <td>${escapeHtml(e.month)}</td>
                    <td style="font-weight: 700; color: var(--accent-light);">+${formatCurrency(e.amount)}</td>
                    <td>${statusBadge(e.status)}</td>
                    <td class="text-secondary">${formatDate(e.created_at)}</td>
                </tr>
            `).join('');
        } else {
            historyHead.innerHTML = `
                <tr>
                    <th>User</th>
                    <th>Reference</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                </tr>
            `;
            const rows = historyData.withdrawals || [];
            if (rows.length === 0) {
                historyBody.innerHTML = `
                    <tr><td colspan="5" class="text-center text-muted" style="padding: 2.5rem;">No withdrawal records yet.</td></tr>
                `;
                return;
            }
            historyBody.innerHTML = rows.map(w => `
                <tr>
                    <td style="font-weight: 600;">${escapeHtml(w.username)}</td>
                    <td class="text-secondary">${escapeHtml(w.paystack_ref || `WD-${w.id}`)}</td>
                    <td style="font-weight: 700;">${formatCurrency(w.amount)}</td>
                    <td>${statusBadge(w.status)}</td>
                    <td>
                        ${w.status === 'pending'
                            ? `<div class="table-actions">
                                   <button class="btn btn-success-outline btn-sm" type="button" data-wd-id="${Number(w.id)}" data-wd-status="approved">Approve</button>
                                   <button class="btn btn-danger-outline btn-sm" type="button" data-wd-id="${Number(w.id)}" data-wd-status="rejected">Reject</button>
                               </div>`
                            : `<span class="text-muted" style="font-size: 0.82rem;">${formatDate(w.created_at)}</span>`
                        }
                    </td>
                </tr>
            `).join('');
        }
    }

    async function fetchAdminFinance() {
        try {
            const headers = { 'Authorization': `Bearer ${token}` };
            const [earningsRes, usersRes] = await Promise.all([
                fetch(`${API_BASE}/finance/earnings`, { headers }),
                fetch(`${API_BASE}/finance/admin/users`, { headers })
            ]);

            if (earningsRes.status === 401 || earningsRes.status === 403 || usersRes.status === 401 || usersRes.status === 403) {
                showRestricted('Access denied by server. Only authenticated administrators may view earnings and balances.', true);
                return;
            }

            if (!earningsRes.ok || !usersRes.ok) {
                showRestricted('Unable to verify administrator finance records right now. Please try again later.', true);
                return;
            }

            const earningsPayload = await earningsRes.json();
            const usersPayload = await usersRes.json();

            const summary = earningsPayload.summary || {};
            historyData = earningsPayload.history || { earnings: [], withdrawals: [] };
            userBalances = Array.isArray(usersPayload) ? usersPayload : [];

            availableEl.textContent = formatCurrency(summary.availableBalance);
            totalEarnedEl.textContent = formatCurrency(summary.totalEarned);
            pendingEl.textContent = formatCurrency(summary.pendingWithdrawal);
            totalWithdrawnEl.textContent = formatCurrency(summary.totalWithdrawn);

            renderUserDropdown();
            renderHistory();
            showAdminPanel();
        } catch {
            showRestricted('Could not reach the backend server to verify admin access. Please ensure the API is running on port 5000.', true);
        }
    }

    document.querySelectorAll('[data-history-tab]').forEach(tab => {
        tab.addEventListener('click', () => {
            activeTab = tab.dataset.historyTab;
            document.querySelectorAll('[data-history-tab]').forEach(t => t.classList.toggle('active', t === tab));
            renderHistory();
        });
    });

    historyBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-wd-id]');
        if (!btn) return;
        const id = Number(btn.dataset.wdId);
        const status = btn.dataset.wdStatus;

        try {
            const res = await fetch(`${API_BASE}/finance/admin/withdrawals/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ status })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                showToast(data.message || 'Withdrawal updated.', 'success');
                fetchAdminFinance();
            } else {
                showToast(data.message || 'Could not update withdrawal.', 'error');
            }
        } catch {
            showToast('Server unreachable.', 'error');
        }
    });

    if (recordForm) {
        recordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            recordMsg.innerHTML = '';
            recordBtn.disabled = true;

            try {
                const res = await fetch(`${API_BASE}/finance/admin/earnings`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        user_id: parseInt(userSelect.value, 10),
                        amount: parseFloat(document.getElementById('earningAmount').value),
                        month: monthInput.value,
                        status: document.getElementById('earningStatus').value
                    })
                });
                const data = await res.json().catch(() => ({}));
                if (res.ok) {
                    recordMsg.innerHTML = `<span style="color: var(--accent-light);"><i class="fas fa-check-circle"></i> ${escapeHtml(data.message)}</span>`;
                    showToast('Earning recorded.', 'success');
                    document.getElementById('earningAmount').value = '';
                    fetchAdminFinance();
                } else {
                    recordMsg.innerHTML = `<span style="color: var(--rose-text);"><i class="fas fa-circle-exclamation"></i> ${escapeHtml(data.message || 'Could not record earning.')}</span>`;
                }
            } catch {
                recordMsg.innerHTML = '<span style="color: var(--rose-text);"><i class="fas fa-plug-circle-xmark"></i> Server unreachable.</span>';
            } finally {
                recordBtn.disabled = false;
            }
        });
    }

    fetchAdminFinance();
});
