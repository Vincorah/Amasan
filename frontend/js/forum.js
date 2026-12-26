/* ==========================================================================
   Amasan Community Discussion Forum Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const token = getAuthToken();
    const user = getCurrentUser();

    const SAMPLE_FORUM_POSTS = [
        {
            id: 101,
            category: 'Writing',
            title: 'What helps you finish a long-form draft when motivation dips?',
            content: 'Whenever I hit the 1,500-word mark I tend to over-edit the opening instead of pushing to the conclusion. Would love to hear practical routines other writers rely on!',
            author: 'Nadia Okafor',
            author_role: 'writer',
            image_url: null,
            created_at: '2026-12-19T14:20:00Z',
            reply_count: 2,
            like_count: 14,
            user_liked: false,
            sample_replies: [
                { author: 'David Mensah', created_at: '2026-12-19T15:10:00Z', content: 'I leave [TK] placeholders for anything tricky and only polish on the second pass.' },
                { author: 'Claire Laurent', created_at: '2026-12-19T16:45:00Z', content: 'Switching to a plain outline for 10 minutes usually unlocks the ending.' }
            ]
        },
        {
            id: 102,
            category: 'Showcase',
            title: 'Minimal mobile reading layout checks down to 280px',
            content: 'Testing Amasan on ultra-narrow viewports makes a huge difference for readers on compact phones. Share screenshots or tips for keeping card layouts crisp!',
            author: 'Claire Laurent',
            author_role: 'editor',
            image_url: null,
            created_at: '2026-12-18T09:05:00Z',
            reply_count: 1,
            like_count: 9,
            user_liked: false,
            sample_replies: [
                { author: 'Kenji Takahashi', created_at: '2026-12-18T11:30:00Z', content: 'Replacing fixed minmax(320px, 1fr) grids with 1fr under 480px immediately kills horizontal overflow!' }
            ]
        },
        {
            id: 103,
            category: 'Technology',
            title: 'Best image compression settings before uploading post photos?',
            content: 'WebP at around 80% quality usually cuts file sizes in half while keeping screenshots sharp. What tools does everyone prefer?',
            author: 'Kenji Takahashi',
            author_role: 'writer',
            image_url: null,
            created_at: '2026-12-16T18:15:00Z',
            reply_count: 0,
            like_count: 6,
            user_liked: false,
            sample_replies: []
        }
    ];

    const forumFeed = document.getElementById('forumFeed');
    const forumNotice = document.getElementById('forumNotice');
    const categoryPills = document.getElementById('forumCategoryPills');
    const searchInput = document.getElementById('forumSearchInput');

    const toggleComposerBtn = document.getElementById('toggleComposerBtn');
    const closeComposerBtn = document.getElementById('closeComposerBtn');
    const composerSection = document.getElementById('forumComposerSection');
    const postForm = document.getElementById('forumPostForm');
    const postTitle = document.getElementById('postTitle');
    const postCategory = document.getElementById('postCategory');
    const postContent = document.getElementById('postContent');
    const postFormMsg = document.getElementById('postFormMsg');
    const submitPostBtn = document.getElementById('submitPostBtn');
    const composerAuthHint = document.getElementById('composerAuthHint');

    // Image upload controls
    const dropzone = document.getElementById('forumDropzone');
    const imageInput = document.getElementById('forumImageInput');
    const placeholderEl = document.getElementById('forumDropzonePlaceholder');
    const previewWrap = document.getElementById('forumImagePreview');
    const previewImg = document.getElementById('forumPreviewImg');
    const imageStatus = document.getElementById('forumImageStatus');
    const removeImageBtn = document.getElementById('removeForumImageBtn');

    // Thread modal controls
    const threadModal = document.getElementById('threadModal');
    const closeThreadBtn = document.getElementById('closeThreadBtn');
    const threadModalCategory = document.getElementById('threadModalCategory');
    const threadModalTitle = document.getElementById('threadModalTitle');
    const threadModalMeta = document.getElementById('threadModalMeta');
    const threadModalImageWrap = document.getElementById('threadModalImageWrap');
    const threadModalImage = document.getElementById('threadModalImage');
    const threadModalBody = document.getElementById('threadModalBody');
    const threadReplyCount = document.getElementById('threadReplyCount');
    const threadRepliesList = document.getElementById('threadRepliesList');
    const replyForm = document.getElementById('replyForm');
    const replyInput = document.getElementById('replyInput');
    const replyAuthHint = document.getElementById('replyAuthHint');

    let posts = [];
    let isOfflineMode = false;
    let activeCategory = 'All';
    let searchQuery = '';
    let selectedImageFile = null;
    let activePostId = null;

    if (token && user) {
        composerAuthHint.innerHTML = `Posting as <strong>${escapeHtml(user.username)}</strong>`;
        replyAuthHint.innerHTML = `Replying as <strong>${escapeHtml(user.username)}</strong>`;
    } else {
        composerAuthHint.innerHTML = `<i class="fas fa-lock"></i> <a href="login.html" style="color: var(--accent-light); font-weight: 600;">Log in</a> to publish posts &amp; upload images.`;
        replyAuthHint.innerHTML = `<i class="fas fa-lock"></i> <a href="login.html" style="color: var(--accent-light); font-weight: 600;">Log in</a> to reply.`;
    }

    function openComposer(show) {
        composerSection.style.display = show ? 'block' : 'none';
        if (show) composerSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    toggleComposerBtn.addEventListener('click', () => {
        const isOpen = composerSection.style.display !== 'none';
        openComposer(!isOpen);
    });
    closeComposerBtn.addEventListener('click', () => openComposer(false));

    // Image picker + drag & drop
    function clearSelectedImage() {
        selectedImageFile = null;
        imageInput.value = '';
        previewImg.src = '';
        previewWrap.style.display = 'none';
        placeholderEl.style.display = 'flex';
        imageStatus.textContent = 'Ready';
    }

    async function handleFileSelection(file) {
        if (!file) return;
        if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) {
            showToast('Please select a JPEG, PNG, GIF, or WebP image.', 'error');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            showToast('Image must be 5 MB or smaller.', 'error');
            return;
        }
        selectedImageFile = file;
        try {
            previewImg.src = await fileToDataUrl(file);
            imageStatus.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
            placeholderEl.style.display = 'none';
            previewWrap.style.display = 'flex';
        } catch {
            showToast('Could not preview selected image.', 'error');
            clearSelectedImage();
        }
    }

    dropzone.addEventListener('click', (e) => {
        if (e.target.closest('#removeForumImageBtn')) return;
        imageInput.click();
    });
    dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            imageInput.click();
        }
    });
    imageInput.addEventListener('change', () => {
        if (imageInput.files && imageInput.files[0]) {
            handleFileSelection(imageInput.files[0]);
        }
    });
    removeImageBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearSelectedImage();
    });

    ['dragenter', 'dragover'].forEach(evt => {
        dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropzone.classList.add('dragover');
        });
    });
    ['dragleave', 'drop'].forEach(evt => {
        dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropzone.classList.remove('dragover');
        });
    });
    dropzone.addEventListener('drop', (e) => {
        const file = e.dataTransfer?.files?.[0];
        if (file) handleFileSelection(file);
    });

    function renderPosts() {
        const q = searchQuery.trim().toLowerCase();
        const filtered = posts.filter(p => {
            const matchCat = activeCategory === 'All' || String(p.category).toLowerCase() === activeCategory.toLowerCase();
            const matchQ = !q ||
                p.title.toLowerCase().includes(q) ||
                p.content.toLowerCase().includes(q) ||
                p.author.toLowerCase().includes(q);
            return matchCat && matchQ;
        });

        if (filtered.length === 0) {
            forumFeed.innerHTML = `
                <div class="empty-state">
                    <i class="far fa-comments"></i>
                    <h3>No discussions found</h3>
                    <p>Start a new topic or try a different search filter.</p>
                    <button class="btn btn-primary btn-sm" type="button" id="emptyNewPostBtn">Start a Discussion</button>
                </div>
            `;
            const btn = document.getElementById('emptyNewPostBtn');
            if (btn) btn.addEventListener('click', () => openComposer(true));
            return;
        }

        forumFeed.innerHTML = filtered.map(p => {
            const canDelete = !isOfflineMode && user && (user.id === p.user_id || user.role === 'admin');
            const imgUrl = p.image_url ? resolveAssetUrl(p.image_url) : '';
            return `
                <article class="forum-card fade-up" data-post-id="${Number(p.id)}">
                    <div class="forum-card-meta">
                        <div class="author-inline" style="min-width: 0;">
                            <span class="user-avatar" style="width: 30px; height: 30px; font-size: 0.72rem;">${escapeHtml(getInitials(p.author))}</span>
                            <div style="min-width: 0;">
                                <div class="forum-author-name">${escapeHtml(p.author)}</div>
                                <div class="text-muted" style="font-size: 0.76rem;">${formatRelativeDate(p.created_at)}</div>
                            </div>
                        </div>
                        <span class="badge badge-neutral">${escapeHtml(p.category)}</span>
                    </div>

                    <h3 class="forum-card-title" data-action="open-thread" data-id="${Number(p.id)}">${escapeHtml(p.title)}</h3>
                    <p class="forum-card-excerpt">${escapeHtml(p.content)}</p>

                    ${imgUrl ? `
                        <button type="button" class="forum-card-image-btn" data-action="open-thread" data-id="${Number(p.id)}" aria-label="View attached image">
                            <img src="${escapeHtml(imgUrl)}" alt="Attachment for ${escapeHtml(p.title)}" loading="lazy">
                        </button>
                    ` : ''}

                    <div class="forum-card-actions">
                        <button type="button" class="react-btn ${p.user_liked ? 'active-like' : ''}" data-action="like" data-id="${Number(p.id)}">
                            <i class="${p.user_liked ? 'fas' : 'far'} fa-heart"></i>
                            <span>${Number(p.like_count || 0)}</span>
                        </button>
                        <button type="button" class="react-btn" data-action="open-thread" data-id="${Number(p.id)}">
                            <i class="far fa-comment"></i>
                            <span>${Number(p.reply_count || 0)} ${Number(p.reply_count) === 1 ? 'Reply' : 'Replies'}</span>
                        </button>
                        ${canDelete ? `
                            <button type="button" class="react-btn forum-delete-btn" data-action="delete" data-id="${Number(p.id)}" aria-label="Delete post">
                                <i class="far fa-trash-can"></i>
                            </button>
                        ` : ''}
                    </div>
                </article>
            `;
        }).join('');
    }

    async function fetchPosts() {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);
            const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
            const res = await fetch(`${API_BASE}/forum/posts`, { headers, signal: controller.signal });
            clearTimeout(timer);

            if (res.ok) {
                const data = await res.json();
                isOfflineMode = false;
                forumNotice.style.display = 'none';
                posts = Array.isArray(data) ? data : [];
                renderPosts();
                return;
            }
        } catch {
            // Fall through to offline preview posts
        }

        isOfflineMode = true;
        forumNotice.style.display = 'flex';
        posts = SAMPLE_FORUM_POSTS;
        renderPosts();
    }

    // Create new post (uploads image first if attached)
    postForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        postFormMsg.innerHTML = '';

        if (!token) {
            showToast('Please log in to publish a discussion.', 'info');
            postFormMsg.innerHTML = '<span style="color: var(--amber-text);"><i class="fas fa-lock"></i> Please <a href="login.html" style="text-decoration: underline;">log in</a> to post.</span>';
            return;
        }

        submitPostBtn.disabled = true;
        submitPostBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Publishing...';

        try {
            let uploadedUrl = null;
            if (selectedImageFile) {
                postFormMsg.innerHTML = '<span class="text-secondary"><i class="fas fa-spinner fa-spin"></i> Uploading image...</span>';
                const uploadRes = await uploadImageFile(selectedImageFile);
                uploadedUrl = uploadRes.url;
            }

            const res = await fetch(`${API_BASE}/forum/posts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    title: postTitle.value.trim(),
                    category: postCategory.value,
                    content: postContent.value.trim(),
                    image_url: uploadedUrl
                })
            });

            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                postTitle.value = '';
                postContent.value = '';
                postCategory.value = 'General';
                clearSelectedImage();
                openComposer(false);
                showToast('Discussion published!', 'success');
                await fetchPosts();
            } else {
                postFormMsg.innerHTML = `<span style="color: var(--rose-text);"><i class="fas fa-circle-exclamation"></i> ${escapeHtml(data.message || 'Could not create post.')}</span>`;
            }
        } catch (err) {
            postFormMsg.innerHTML = `<span style="color: var(--rose-text);"><i class="fas fa-circle-exclamation"></i> ${escapeHtml(err.message || 'Server unreachable.')}</span>`;
        } finally {
            submitPostBtn.disabled = false;
            submitPostBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Publish Post';
        }
    });

    // Thread modal helpers
    function renderReplies(replies) {
        threadReplyCount.textContent = replies.length;
        if (replies.length === 0) {
            threadRepliesList.innerHTML = '<p class="text-muted" style="font-size: 0.9rem;">No replies yet. Start the conversation below!</p>';
            return;
        }
        threadRepliesList.innerHTML = replies.map(r => `
            <div class="comment-card">
                <div class="comment-meta">
                    <span class="user-avatar" style="width: 26px; height: 26px; font-size: 0.68rem;">${escapeHtml(getInitials(r.author))}</span>
                    <strong>${escapeHtml(r.author)}</strong>
                    <time>${formatRelativeDate(r.created_at)}</time>
                </div>
                <div class="comment-content">${escapeHtml(r.content)}</div>
            </div>
        `).join('');
    }

    async function openThread(postId) {
        activePostId = postId;
        const local = posts.find(p => Number(p.id) === Number(postId));
        if (local) {
            threadModalCategory.textContent = local.category;
            threadModalTitle.textContent = local.title;
            threadModalMeta.textContent = `By ${local.author} · ${formatRelativeDate(local.created_at)}`;
            threadModalBody.textContent = local.content;
            if (local.image_url) {
                threadModalImage.src = resolveAssetUrl(local.image_url);
                threadModalImageWrap.style.display = 'block';
            } else {
                threadModalImageWrap.style.display = 'none';
            }
        }

        threadModal.classList.add('open');
        threadModal.setAttribute('aria-hidden', 'false');

        if (isOfflineMode && local) {
            renderReplies(local.sample_replies || []);
            return;
        }

        threadRepliesList.innerHTML = '<div class="text-center text-muted" style="padding: 1rem;"><i class="fas fa-spinner fa-spin"></i></div>';
        try {
            const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
            const res = await fetch(`${API_BASE}/forum/posts/${postId}`, { headers });
            if (res.ok) {
                const data = await res.json();
                const p = data.post;
                threadModalCategory.textContent = p.category;
                threadModalTitle.textContent = p.title;
                threadModalMeta.textContent = `By ${p.author} · ${formatRelativeDate(p.created_at)}`;
                threadModalBody.textContent = p.content;
                if (p.image_url) {
                    threadModalImage.src = resolveAssetUrl(p.image_url);
                    threadModalImageWrap.style.display = 'block';
                } else {
                    threadModalImageWrap.style.display = 'none';
                }
                renderReplies(data.replies || []);
            }
        } catch {
            threadRepliesList.innerHTML = '<p class="text-muted">Unable to load replies right now.</p>';
        }
    }

    function closeThread() {
        threadModal.classList.remove('open');
        threadModal.setAttribute('aria-hidden', 'true');
        activePostId = null;
    }

    closeThreadBtn.addEventListener('click', closeThread);
    threadModal.addEventListener('click', (e) => {
        if (e.target === threadModal) closeThread();
    });

    replyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!activePostId) return;
        const content = replyInput.value.trim();
        if (!content) return;

        if (!token) {
            showToast('Please log in to post a reply.', 'info');
            return;
        }
        if (isOfflineMode) {
            showToast('Start the backend server to save live replies.', 'info');
            return;
        }

        try {
            const res = await fetch(`${API_BASE}/forum/posts/${activePostId}/replies`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ content })
            });
            if (res.ok) {
                replyInput.value = '';
                showToast('Reply posted!', 'success');
                openThread(activePostId);
                fetchPosts();
            } else {
                const data = await res.json().catch(() => ({}));
                showToast(data.message || 'Could not post reply.', 'error');
            }
        } catch {
            showToast('Server unreachable.', 'error');
        }
    });

    // Feed delegation (open thread / like / delete)
    forumFeed.addEventListener('click', async (e) => {
        const trigger = e.target.closest('[data-action]');
        if (!trigger) return;
        const action = trigger.dataset.action;
        const id = Number(trigger.dataset.id);

        if (action === 'open-thread') {
            openThread(id);
            return;
        }

        if (action === 'like') {
            if (!token) {
                showToast('Log in to like discussions.', 'info');
                return;
            }
            if (isOfflineMode) {
                showToast('Connect the backend to save likes.', 'info');
                return;
            }
            try {
                const res = await fetch(`${API_BASE}/forum/posts/${id}/like`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    const item = posts.find(p => Number(p.id) === id);
                    if (item) {
                        item.user_liked = data.liked;
                        item.like_count = data.like_count;
                        renderPosts();
                    }
                }
            } catch {
                showToast('Server unreachable.', 'error');
            }
            return;
        }

        if (action === 'delete') {
            const ok = await showConfirm({
                title: 'Delete this discussion?',
                message: 'This will permanently remove the post and all its replies.',
                confirmText: 'Delete Post',
                variant: 'danger'
            });
            if (!ok) return;
            try {
                const res = await fetch(`${API_BASE}/forum/posts/${id}`, {
                    method: 'DELETE',
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    showToast('Discussion deleted.', 'success');
                    fetchPosts();
                } else {
                    const data = await res.json().catch(() => ({}));
                    showToast(data.message || 'Could not delete post.', 'error');
                }
            } catch {
                showToast('Server unreachable.', 'error');
            }
        }
    });

    // Category filter & search
    categoryPills.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (!pill) return;
        activeCategory = pill.dataset.category;
        categoryPills.querySelectorAll('.filter-pill').forEach(p => p.classList.toggle('active', p === pill));
        renderPosts();
    });

    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderPosts();
    });

    fetchPosts();
});
