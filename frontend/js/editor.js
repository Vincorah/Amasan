/* ==========================================================================
   Amasan Editor Review Queue Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const token = getAuthToken();
    const pendingArticlesList = document.getElementById('pendingArticlesList');
    const pendingCountBadge = document.getElementById('pendingCountBadge');
    const refreshQueueBtn = document.getElementById('refreshQueueBtn');

    const previewModal = document.getElementById('previewModal');
    const previewTitle = document.getElementById('previewTitle');
    const previewMeta = document.getElementById('previewMeta');
    const previewBody = document.getElementById('previewBody');
    const previewFooter = document.getElementById('previewFooter');
    const closePreviewBtn = document.getElementById('closePreviewBtn');

    function closePreview() {
        previewModal.classList.remove('open');
        previewModal.setAttribute('aria-hidden', 'true');
    }

    closePreviewBtn.addEventListener('click', closePreview);
    previewModal.addEventListener('click', (e) => {
        if (e.target === previewModal) closePreview();
    });

    async function fetchPending() {
        pendingArticlesList.innerHTML = `
            <tr>
                <td colspan="5" class="text-center text-muted" style="padding: 3rem;">
                    <i class="fas fa-spinner fa-spin fa-lg"></i>
                </td>
            </tr>
        `;

        if (!token) {
            pendingCountBadge.textContent = 'Locked';
            pendingArticlesList.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center" style="padding: 3.5rem 2rem;">
                        <i class="fas fa-lock fa-2x" style="color: var(--amber-text); margin-bottom: 0.9rem; display: block;"></i>
                        <div style="font-weight: 700; font-size: 1.05rem; margin-bottom: 0.35rem;">Editor Sign-In Required</div>
                        <p class="text-secondary" style="font-size: 0.9rem; margin-bottom: 1.25rem;">Log in with an Editor or Admin account to review pending articles.</p>
                        <a href="login.html" class="btn btn-primary btn-sm">Log In</a>
                    </td>
                </tr>
            `;
            return;
        }

        try {
            const response = await fetch(`${API_BASE}/moderation/pending`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                pendingCountBadge.textContent = 'Restricted';
                pendingArticlesList.innerHTML = `
                    <tr>
                        <td colspan="5" class="text-center" style="padding: 3.5rem 2rem;">
                            <i class="fas fa-shield-halved fa-2x" style="color: var(--rose-text); margin-bottom: 0.9rem; display: block;"></i>
                            <div style="font-weight: 700; font-size: 1.05rem; margin-bottom: 0.35rem;">Access Restricted</div>
                            <p class="text-secondary" style="font-size: 0.9rem; margin-bottom: 1.25rem;">You need Editor or Admin privileges to moderate submissions.</p>
                            <a href="dashboard.html" class="btn btn-outline btn-sm">Back to Writer Studio</a>
                        </td>
                    </tr>
                `;
                return;
            }

            const articles = await response.json();
            pendingCountBadge.textContent = `${articles.length} Pending`;

            if (articles.length === 0) {
                pendingArticlesList.innerHTML = `
                    <tr>
                        <td colspan="5" class="text-center" style="padding: 3.5rem 2rem;">
                            <i class="fas fa-check-circle fa-2x" style="color: var(--accent-light); margin-bottom: 0.9rem; display: block;"></i>
                            <div style="font-weight: 700; font-size: 1.05rem; margin-bottom: 0.35rem;">All caught up!</div>
                            <p class="text-secondary" style="font-size: 0.9rem;">There are no pending articles waiting for review right now.</p>
                        </td>
                    </tr>
                `;
                return;
            }

            pendingArticlesList.innerHTML = articles.map(a => `
                <tr>
                    <td style="font-weight: 600; color: var(--text-primary); max-width: 300px;">
                        <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(a.title)}</div>
                    </td>
                    <td>
                        <div class="table-cell-author">
                            <span class="user-avatar" style="width: 26px; height: 26px; font-size: 0.7rem;">${escapeHtml(getInitials(a.author))}</span>
                            <span class="text-secondary">${escapeHtml(a.author)}</span>
                        </div>
                    </td>
                    <td class="text-secondary" title="${formatDate(a.created_at)}">${formatRelativeDate(a.created_at)}</td>
                    <td><span class="badge badge-pending">Pending Review</span></td>
                    <td>
                        <div class="table-actions">
                            <button class="btn btn-ghost btn-sm" type="button" data-action="preview" data-slug="${escapeHtml(a.slug)}" data-id="${Number(a.id)}" data-title="${escapeHtml(a.title)}" data-author="${escapeHtml(a.author)}">
                                <i class="far fa-eye"></i> Preview
                            </button>
                            <button class="btn btn-success-outline btn-sm" type="button" data-action="status" data-id="${Number(a.id)}" data-status="published">
                                <i class="fas fa-check"></i> Approve
                            </button>
                            <button class="btn btn-danger-outline btn-sm" type="button" data-action="status" data-id="${Number(a.id)}" data-status="rejected">
                                <i class="fas fa-times"></i> Reject
                            </button>
                        </div>
                    </td>
                </tr>
            `).join('');
        } catch {
            pendingCountBadge.textContent = 'Offline';
            pendingArticlesList.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center" style="padding: 3.5rem 2rem;">
                        <i class="fas fa-plug-circle-xmark fa-2x" style="color: var(--rose-text); margin-bottom: 0.9rem; display: block;"></i>
                        <div style="font-weight: 700; font-size: 1.05rem; margin-bottom: 0.35rem;">Failed to connect to server</div>
                        <p class="text-secondary" style="font-size: 0.9rem;">Make sure the backend API is running on port 5000.</p>
                    </td>
                </tr>
            `;
        }
    }

    window.openPreview = async (slug, id, fallbackTitle, fallbackAuthor) => {
        previewTitle.textContent = fallbackTitle;
        previewMeta.textContent = `By ${fallbackAuthor} — Loading content...`;
        previewBody.innerHTML = '<div class="text-center text-muted" style="padding: 2rem;"><i class="fas fa-spinner fa-spin fa-lg"></i></div>';
        previewFooter.innerHTML = `
            <button class="btn btn-outline" type="button" id="modalCloseAction">Close</button>
            <button class="btn btn-danger-outline" type="button" onclick="updateStatus(${id}, 'rejected')"><i class="fas fa-times"></i> Reject</button>
            <button class="btn btn-primary" type="button" onclick="updateStatus(${id}, 'published')"><i class="fas fa-check"></i> Approve &amp; Publish</button>
        `;
        document.getElementById('modalCloseAction').addEventListener('click', closePreview);

        previewModal.classList.add('open');
        previewModal.setAttribute('aria-hidden', 'false');

        try {
            const res = await fetch(`${API_BASE}/articles/${encodeURIComponent(slug)}`);
            if (res.ok) {
                const article = await res.json();
                previewTitle.textContent = article.title || fallbackTitle;
                previewMeta.textContent = `By ${article.author || fallbackAuthor} · ${formatDate(article.created_at)} · ${estimateReadTime(article.content)}`;
                previewBody.innerHTML = article.content || `<p>${escapeHtml(article.excerpt || 'No content available.')}</p>`;
            } else {
                previewBody.innerHTML = '<p class="text-muted">Unable to load article preview.</p>';
            }
        } catch {
            previewBody.innerHTML = '<p class="text-muted">Unable to connect to server for preview.</p>';
        }
    };

    window.updateStatus = async (id, status) => {
        const isApprove = status === 'published';
        const confirmed = await showConfirm({
            title: isApprove ? 'Approve & Publish Article?' : 'Reject Submission?',
            message: isApprove
                ? 'This article will immediately go live on the Amasan feed for all readers.'
                : 'This article will be marked as rejected and removed from the pending queue.',
            confirmText: isApprove ? 'Approve & Publish' : 'Reject Article',
            variant: isApprove ? 'primary' : 'danger'
        });

        if (!confirmed) return;

        try {
            const response = await fetch(`${API_BASE}/moderation/articles/${id}/status`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ status })
            });

            if (response.ok) {
                closePreview();
                showToast(isApprove ? 'Article approved and published!' : 'Article rejected.', isApprove ? 'success' : 'info');
                fetchPending();
            } else {
                const data = await response.json().catch(() => ({}));
                showToast(data.message || 'Error updating status.', 'error');
            }
        } catch {
            showToast('Server communication error.', 'error');
        }
    };

    pendingArticlesList.addEventListener('click', (e) => {
        const previewBtn = e.target.closest('[data-action="preview"]');
        if (previewBtn) {
            window.openPreview(
                previewBtn.dataset.slug,
                Number(previewBtn.dataset.id),
                previewBtn.dataset.title,
                previewBtn.dataset.author
            );
            return;
        }
        const statusBtn = e.target.closest('[data-action="status"]');
        if (statusBtn) {
            window.updateStatus(Number(statusBtn.dataset.id), statusBtn.dataset.status);
        }
    });

    refreshQueueBtn.addEventListener('click', fetchPending);
    fetchPending();
});
