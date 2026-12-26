/* ==========================================================================
   Amasan Writer Studio Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const DRAFT_KEY = 'amasan_local_draft';
    const token = getAuthToken();

    const titleInput = document.getElementById('title');
    const excerptInput = document.getElementById('excerpt');
    const categorySelect = document.getElementById('category');
    const excerptCount = document.getElementById('excerptCount');
    const wordCountEl = document.getElementById('wordCount');
    const autosaveStatus = document.getElementById('autosaveStatus');
    const articleForm = document.getElementById('articleForm');
    const saveDraftBtn = document.getElementById('saveDraftBtn');
    const clearDraftBtn = document.getElementById('clearDraftBtn');
    const submitReviewBtn = document.getElementById('submitReviewBtn');
    const statusMsg = document.getElementById('statusMsg');

    // Cover image upload controls
    const coverDropzone = document.getElementById('coverDropzone');
    const coverImageInput = document.getElementById('coverImageInput');
    const coverPlaceholder = document.getElementById('coverDropzonePlaceholder');
    const coverPreviewWrap = document.getElementById('coverImagePreview');
    const coverPreviewImg = document.getElementById('coverPreviewImg');
    const coverImageStatus = document.getElementById('coverImageStatus');
    const removeCoverImageBtn = document.getElementById('removeCoverImageBtn');

    let selectedCoverFile = null;
    let uploadedCoverUrl = null;

    function clearCoverImage() {
        selectedCoverFile = null;
        uploadedCoverUrl = null;
        if (coverImageInput) coverImageInput.value = '';
        if (coverPreviewImg) coverPreviewImg.src = '';
        if (coverPreviewWrap) coverPreviewWrap.style.display = 'none';
        if (coverPlaceholder) coverPlaceholder.style.display = 'flex';
        if (coverImageStatus) coverImageStatus.textContent = 'Ready';
    }

    async function handleCoverSelection(file) {
        if (!file) return;
        if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) {
            showToast('Please select a JPEG, PNG, GIF, or WebP image.', 'error');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            showToast('Image must be 5 MB or smaller.', 'error');
            return;
        }
        selectedCoverFile = file;
        uploadedCoverUrl = null;
        try {
            coverPreviewImg.src = await fileToDataUrl(file);
            coverImageStatus.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
            coverPlaceholder.style.display = 'none';
            coverPreviewWrap.style.display = 'flex';
        } catch {
            showToast('Could not preview selected image.', 'error');
            clearCoverImage();
        }
    }

    if (coverDropzone && coverImageInput) {
        coverDropzone.addEventListener('click', (e) => {
            if (e.target.closest('#removeCoverImageBtn')) return;
            coverImageInput.click();
        });
        coverDropzone.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                coverImageInput.click();
            }
        });
        coverImageInput.addEventListener('change', () => {
            if (coverImageInput.files && coverImageInput.files[0]) {
                handleCoverSelection(coverImageInput.files[0]);
            }
        });
        removeCoverImageBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            clearCoverImage();
        });
        ['dragenter', 'dragover'].forEach(evt => {
            coverDropzone.addEventListener(evt, (e) => {
                e.preventDefault();
                coverDropzone.classList.add('dragover');
            });
        });
        ['dragleave', 'drop'].forEach(evt => {
            coverDropzone.addEventListener(evt, (e) => {
                e.preventDefault();
                coverDropzone.classList.remove('dragover');
            });
        });
        coverDropzone.addEventListener('drop', (e) => {
            const file = e.dataTransfer?.files?.[0];
            if (file) handleCoverSelection(file);
        });
    }

    // Initialize Quill rich-text editor with server-backed inline image upload
    const quill = new Quill('#editor-container', {
        theme: 'snow',
        placeholder: 'Begin your story here. Use headings, quotes, images, and lists to give your writing rhythm...',
        modules: {
            toolbar: {
                container: [
                    [{ header: [2, 3, false] }],
                    ['bold', 'italic', 'underline', 'strike', 'blockquote'],
                    [{ list: 'ordered' }, { list: 'bullet' }],
                    ['link', 'image'],
                    ['clean']
                ],
                handlers: {
                    image: () => {
                        const picker = document.createElement('input');
                        picker.type = 'file';
                        picker.accept = 'image/jpeg,image/png,image/gif,image/webp';
                        picker.addEventListener('change', async () => {
                            const file = picker.files && picker.files[0];
                            if (!file) return;
                            try {
                                showToast('Uploading inline image...', 'info');
                                const uploaded = await uploadImageFile(file);
                                const range = quill.getSelection(true) || { index: quill.getLength() };
                                quill.insertEmbed(range.index, 'image', resolveAssetUrl(uploaded.url));
                                quill.setSelection(range.index + 1);
                                showToast('Image inserted!', 'success');
                            } catch (err) {
                                showToast(err.message || 'Image upload failed.', 'error');
                            }
                        });
                        picker.click();
                    }
                }
            }
        }
    });

    function updateMetrics() {
        const plain = quill.getText().trim();
        const words = plain ? plain.split(/\s+/).length : 0;
        const mins = Math.max(1, Math.round(words / 200));
        wordCountEl.innerHTML = `<i class="fas fa-align-left"></i> ${words} ${words === 1 ? 'word' : 'words'} &middot; ${mins} min read`;
        excerptCount.textContent = `${excerptInput.value.length} / 220`;
    }

    let saveTimer = null;
    function scheduleLocalSave() {
        autosaveStatus.innerHTML = '<i class="fas fa-pen"></i> Unsaved changes...';
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            const payload = {
                title: titleInput.value,
                excerpt: excerptInput.value,
                category_id: categorySelect.value,
                content: quill.root.innerHTML,
                savedAt: Date.now()
            };
            localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
            autosaveStatus.innerHTML = '<i class="fas fa-check text-accent"></i> Saved locally';
        }, 650);
    }

    // Restore local draft if available
    try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) {
            const saved = JSON.parse(raw);
            if (saved.title) titleInput.value = saved.title;
            if (saved.excerpt) excerptInput.value = saved.excerpt;
            if (saved.category_id) categorySelect.value = saved.category_id;
            if (saved.content) quill.root.innerHTML = saved.content;
            autosaveStatus.innerHTML = '<i class="fas fa-clock-rotate-left text-accent"></i> Draft restored';
        }
    } catch {
        // Ignore malformed local draft
    }
    updateMetrics();

    titleInput.addEventListener('input', scheduleLocalSave);
    excerptInput.addEventListener('input', () => {
        updateMetrics();
        scheduleLocalSave();
    });
    categorySelect.addEventListener('change', scheduleLocalSave);
    quill.on('text-change', () => {
        updateMetrics();
        scheduleLocalSave();
    });

    // Clear draft
    clearDraftBtn.addEventListener('click', async () => {
        const ok = await showConfirm({
            title: 'Clear this draft?',
            message: 'This will remove your current headline, excerpt, and article text from the local editor.',
            confirmText: 'Clear Draft',
            variant: 'danger'
        });
        if (!ok) return;
        titleInput.value = '';
        excerptInput.value = '';
        categorySelect.value = '';
        quill.setText('');
        clearCoverImage();
        localStorage.removeItem(DRAFT_KEY);
        updateMetrics();
        autosaveStatus.innerHTML = '<i class="fas fa-cloud"></i> Ready';
        showToast('Draft cleared.', 'info');
    });

    // Submit article to backend
    async function submitArticle(status) {
        const title = titleInput.value.trim();
        const excerpt = excerptInput.value.trim();
        const category_id = categorySelect.value ? parseInt(categorySelect.value, 10) : null;
        const content = quill.root.innerHTML;

        if (!title || quill.getText().trim().length === 0) {
            showToast('Please add both a title and story content.', 'error');
            statusMsg.innerHTML = '<span style="color: var(--rose-text);"><i class="fas fa-circle-exclamation"></i> Title and content are required.</span>';
            return;
        }

        if (!token) {
            showToast('Please log in to publish or save to the server.', 'info');
            statusMsg.innerHTML = `<span style="color: var(--amber-text);"><i class="fas fa-lock"></i> Your work is saved locally. <a href="login.html" style="text-decoration: underline;">Log in</a> to submit to the editorial queue.</span>`;
            return;
        }

        const activeBtn = status === 'draft' ? saveDraftBtn : submitReviewBtn;
        activeBtn.disabled = true;
        statusMsg.innerHTML = '<span class="text-secondary"><i class="fas fa-spinner fa-spin"></i> Saving article...</span>';

        try {
            let cover_image = uploadedCoverUrl;
            if (selectedCoverFile && !cover_image) {
                statusMsg.innerHTML = '<span class="text-secondary"><i class="fas fa-spinner fa-spin"></i> Uploading cover image...</span>';
                const uploaded = await uploadImageFile(selectedCoverFile);
                cover_image = uploaded.url;
                uploadedCoverUrl = cover_image;
            }

            const response = await fetch(`${API_BASE}/articles`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ title, excerpt, content, category_id, status, cover_image })
            });

            const data = await response.json();

            if (response.ok) {
                const text = status === 'draft'
                    ? 'Draft saved to your account!'
                    : 'Article submitted for editorial review!';
                statusMsg.innerHTML = `<span style="color: var(--accent-light);"><i class="fas fa-check-circle"></i> ${text}</span>`;
                showToast(text, 'success');

                if (status !== 'draft') {
                    titleInput.value = '';
                    excerptInput.value = '';
                    categorySelect.value = '';
                    quill.setText('');
                    clearCoverImage();
                    localStorage.removeItem(DRAFT_KEY);
                    updateMetrics();
                    autosaveStatus.innerHTML = '<i class="fas fa-paper-plane text-accent"></i> Submitted';
                }
            } else {
                statusMsg.innerHTML = `<span style="color: var(--rose-text);"><i class="fas fa-circle-xmark"></i> ${escapeHtml(data.message || 'Could not save article.')}</span>`;
                showToast(data.message || 'Error saving article.', 'error');
            }
        } catch {
            statusMsg.innerHTML = '<span style="color: var(--rose-text);"><i class="fas fa-plug-circle-xmark"></i> Could not connect to server. Your draft remains saved locally.</span>';
            showToast('Server unreachable — draft kept locally.', 'error');
        } finally {
            activeBtn.disabled = false;
        }
    }

    articleForm.addEventListener('submit', (e) => {
        e.preventDefault();
        submitArticle('pending');
    });

    saveDraftBtn.addEventListener('click', () => {
        submitArticle('draft');
    });
});
