/* ==========================================================================
   Amasan Article Reading Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    const requestedSlug = params.get('slug');
    const token = getAuthToken();

    const articleContent = document.getElementById('articleContent');
    const progressBar = document.getElementById('readingProgress');
    const commentsList = document.getElementById('commentsList');
    const commentCount = document.getElementById('commentCount');
    const commentHint = document.getElementById('commentHint');
    const commentForm = document.getElementById('commentForm');
    const commentInput = document.getElementById('commentInput');
    const commentMsg = document.getElementById('commentMsg');
    const relatedGrid = document.getElementById('relatedGrid');

    let currentArticleId = 1;
    let activeReaction = null;

    // Reading progress bar
    window.addEventListener('scroll', () => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
        progressBar.style.width = `${pct}%`;
    }, { passive: true });

    // Login hint inside comment composer
    if (!token) {
        commentHint.innerHTML = `<i class="fas fa-lock"></i> <a href="login.html" style="color: var(--accent-light); font-weight: 600;">Log in</a> to join the discussion.`;
    } else {
        const user = getCurrentUser();
        commentHint.innerHTML = `Commenting as <strong>${escapeHtml(user?.username || 'Member')}</strong>`;
    }

    function renderArticle(article) {
        currentArticleId = article.id || 1;
        const category = article.category || article.category_name || 'Technology';
        const catClass = getCategoryClass(category);
        const author = article.author || 'Amasan Writer';
        const initials = getInitials(author);
        const readTime = estimateReadTime(article.content || article.excerpt);
        const palette = getArtPalette(article.id || 0);
        const artClass = article.artClass || palette.artClass;
        const artIcon = article.artIcon || palette.artIcon;
        const coverStyle = article.cover_image
            ? `background-image: url('${escapeHtml(resolveAssetUrl(article.cover_image))}');`
            : '';

        document.title = `${article.title} — Amasan`;

        articleContent.innerHTML = `
            <header class="article-header">
                <div class="article-header-meta">
                    <span class="badge ${catClass}">${escapeHtml(category)}</span>
                    <span>${formatDate(article.published_at || article.created_at)}</span>
                    <span>&middot;</span>
                    <span><i class="far fa-clock"></i> ${readTime}</span>
                </div>
                <h1>${escapeHtml(article.title)}</h1>
                ${article.excerpt ? `<p class="article-excerpt">${escapeHtml(article.excerpt)}</p>` : ''}
                <div class="article-byline">
                    <div class="byline-author">
                        <div class="byline-avatar">${escapeHtml(initials)}</div>
                        <div>
                            <div style="font-weight: 700; color: var(--text-primary);">${escapeHtml(author)}</div>
                            <div class="text-muted" style="font-size: 0.82rem;">Independent Writer on Amasan</div>
                        </div>
                    </div>
                    <button class="btn btn-outline btn-sm btn-pill" type="button" id="followAuthorBtn">
                        <i class="fas fa-plus"></i> Follow
                    </button>
                </div>
            </header>

            <div class="cover-art article-cover-banner ${article.cover_image ? '' : artClass}" style="${coverStyle}">
                ${article.cover_image ? '' : `<i class="fas ${artIcon} cover-icon" style="font-size: 5rem;" aria-hidden="true"></i>`}
            </div>

            <div class="article-body">
                ${article.content || `<p>${escapeHtml(article.excerpt || '')}</p>`}
            </div>
        `;

        const followBtn = document.getElementById('followAuthorBtn');
        if (followBtn) {
            followBtn.addEventListener('click', () => {
                const following = followBtn.classList.toggle('btn-primary');
                followBtn.classList.toggle('btn-outline', !following);
                followBtn.innerHTML = following
                    ? '<i class="fas fa-check"></i> Following'
                    : '<i class="fas fa-plus"></i> Follow';
                showToast(following ? `Following ${author}` : `Unfollowed ${author}`, 'info');
            });
        }
    }

    function renderRelated(currentSlug) {
        const picks = SAMPLE_ARTICLES.filter(a => a.slug !== currentSlug).slice(0, 3);
        relatedGrid.innerHTML = picks.map((article, idx) => {
            const palette = getArtPalette(idx + 1);
            const catClass = getCategoryClass(article.category);
            return `
                <a href="article.html?slug=${encodeURIComponent(article.slug)}" class="article-card">
                    <div class="cover-art article-card-cover ${article.artClass || palette.artClass}" style="height: 150px;">
                        <i class="fas ${article.artIcon || palette.artIcon} cover-icon" aria-hidden="true"></i>
                        <span class="badge ${catClass}">${escapeHtml(article.category)}</span>
                    </div>
                    <div class="article-card-body">
                        <div class="article-card-meta-top">
                            <span>${formatDate(article.published_at)}</span>
                            <span>${estimateReadTime(article.content)}</span>
                        </div>
                        <h3>${escapeHtml(article.title)}</h3>
                        <div class="article-author-row">
                            <span class="author-inline" style="font-size: 0.8rem;">${escapeHtml(article.author)}</span>
                            <span class="read-arrow">Read <i class="fas fa-arrow-right"></i></span>
                        </div>
                    </div>
                </a>
            `;
        }).join('');
    }

    // Load article from API or fall back to sample article
    async function loadArticle() {
        let article = null;

        if (requestedSlug) {
            try {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 3000);
                const res = await fetch(`${API_BASE}/articles/${encodeURIComponent(requestedSlug)}`, { signal: controller.signal });
                clearTimeout(timer);
                if (res.ok) {
                    article = await res.json();
                }
            } catch {
                // Fall back to curated sample article
            }
        }

        if (!article) {
            article = SAMPLE_ARTICLES.find(a => a.slug === requestedSlug) || SAMPLE_ARTICLES[0];
        }

        renderArticle(article);
        renderRelated(article.slug);
        fetchComments();
    }

    // Fetch & render comments safely
    async function fetchComments() {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);
            const res = await fetch(`${API_BASE}/articles/${currentArticleId}/comments`, { signal: controller.signal });
            clearTimeout(timer);

            if (!res.ok) throw new Error('Unable to load comments');
            const comments = await res.json();
            commentCount.textContent = comments.length;

            if (comments.length === 0) {
                commentsList.innerHTML = `
                    <div class="empty-state" style="padding: 2.5rem 1.5rem;">
                        <i class="far fa-comment-dots"></i>
                        <h3>Start the conversation</h3>
                        <p style="margin-bottom: 0;">No comments yet. Be the first to share your thoughts.</p>
                    </div>
                `;
                return;
            }

            commentsList.innerHTML = comments.map(c => `
                <div class="comment-card">
                    <div class="comment-meta">
                        <span class="user-avatar" style="width: 30px; height: 30px; font-size: 0.72rem;">${escapeHtml(getInitials(c.username))}</span>
                        <strong>${escapeHtml(c.username)}</strong>
                        <time>${formatRelativeDate(c.created_at)}</time>
                    </div>
                    <div class="comment-content">${escapeHtml(c.content)}</div>
                </div>
            `).join('');
        } catch {
            commentCount.textContent = '0';
            commentsList.innerHTML = `
                <div class="empty-state" style="padding: 2.25rem 1.5rem;">
                    <i class="far fa-comments"></i>
                    <h3>Comments load from the live API</h3>
                    <p style="margin-bottom: 0;">Start your backend server to view and post real community comments.</p>
                </div>
            `;
        }
    }

    // Submit comment
    commentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const content = commentInput.value.trim();
        commentMsg.innerHTML = '';

        if (!token) {
            showToast('Please log in to post a comment.', 'error');
            commentMsg.innerHTML = `<span style="color: var(--rose-text);"><i class="fas fa-lock"></i> Please <a href="login.html" style="text-decoration: underline;">log in</a> to comment.</span>`;
            return;
        }
        if (!content) return;

        try {
            const res = await fetch(`${API_BASE}/articles/${currentArticleId}/comments`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ content })
            });

            if (res.ok) {
                commentInput.value = '';
                showToast('Comment posted!', 'success');
                fetchComments();
            } else {
                const data = await res.json().catch(() => ({}));
                showToast(data.message || 'Could not post comment.', 'error');
            }
        } catch {
            showToast('Could not connect to server.', 'error');
        }
    });

    // Reaction buttons ('like', 'insightful', 'funny')
    const reactionButtons = {
        like: { el: document.getElementById('likeBtn'), activeClass: 'active-like', icon: 'fa-heart' },
        insightful: { el: document.getElementById('insightfulBtn'), activeClass: 'active-insightful', icon: 'fa-lightbulb' },
        funny: { el: document.getElementById('funnyBtn'), activeClass: 'active-funny', icon: 'fa-face-smile' }
    };

    function updateReactionVisuals() {
        Object.entries(reactionButtons).forEach(([type, cfg]) => {
            const isActive = activeReaction === type;
            cfg.el.classList.toggle(cfg.activeClass, isActive);
            const icon = cfg.el.querySelector('i');
            icon.className = isActive ? `fas ${cfg.icon}` : `far ${cfg.icon}`;
        });
    }

    Object.entries(reactionButtons).forEach(([type, cfg]) => {
        cfg.el.addEventListener('click', async () => {
            if (!token) {
                showToast('Log in to react to this story.', 'info');
                return;
            }
            const next = activeReaction === type ? null : type;
            activeReaction = next;
            updateReactionVisuals();

            try {
                const res = await fetch(`${API_BASE}/articles/${currentArticleId}/react`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ type })
                });
                if (res.ok) {
                    showToast(next ? `Marked as ${type}` : 'Reaction removed', 'success');
                }
            } catch {
                showToast('Unable to sync reaction with server.', 'error');
            }
        });
    });

    // Bookmark button
    const bookmarkBtn = document.getElementById('bookmarkBtn');
    bookmarkBtn.addEventListener('click', async () => {
        if (!token) {
            showToast('Log in to bookmark stories.', 'info');
            return;
        }
        const saved = bookmarkBtn.classList.toggle('active-bookmark');
        const icon = bookmarkBtn.querySelector('i');
        const label = bookmarkBtn.querySelector('span');
        icon.className = saved ? 'fas fa-bookmark' : 'far fa-bookmark';
        label.textContent = saved ? 'Saved' : 'Save';

        try {
            const res = await fetch(`${API_BASE}/articles/${currentArticleId}/bookmark`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                showToast(saved ? 'Saved to your bookmarks.' : 'Removed from bookmarks.', 'success');
            }
        } catch {
            showToast('Unable to sync bookmark with server.', 'error');
        }
    });

    // Share button
    document.getElementById('shareBtn').addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            showToast('Story link copied to clipboard!', 'success');
        } catch {
            showToast('Copy the URL from your browser address bar.', 'info');
        }
    });

    await loadArticle();
});
