/* ==========================================================================
   Amasan Home Feed Controller
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const featuredSlot = document.getElementById('featuredSlot');
    const articlesGrid = document.getElementById('articlesGrid');
    const feedNotice = document.getElementById('feedNotice');
    const categoryPills = document.getElementById('categoryPills');
    const searchInput = document.getElementById('searchInput');
    const feedHeading = document.getElementById('feedHeading');
    const storyCountBadge = document.getElementById('storyCountBadge');
    const metricStories = document.getElementById('metricStories');

    let allArticles = [];
    let activeCategory = 'All';
    let searchQuery = '';

    function normalizeArticles(rawList) {
        return rawList.map((a, idx) => {
            const palette = getArtPalette(idx);
            return {
                id: a.id,
                slug: a.slug,
                title: a.title || 'Untitled Story',
                excerpt: a.excerpt || 'Read the full essay on Amasan.',
                category: a.category || a.category_name || 'Technology',
                author: a.author || 'Amasan Writer',
                published_at: a.published_at || a.created_at,
                cover_image: a.cover_image || null,
                content: a.content || a.excerpt || '',
                artClass: a.artClass || palette.artClass,
                artIcon: a.artIcon || palette.artIcon,
                featured: Boolean(a.featured) || idx === 0
            };
        });
    }

    function buildCoverStyle(article) {
        if (article.cover_image) {
            return `background-image: url('${escapeHtml(resolveAssetUrl(article.cover_image))}');`;
        }
        return '';
    }

    function renderFeatured(article) {
        if (!article) {
            featuredSlot.innerHTML = '';
            return;
        }
        const catClass = getCategoryClass(article.category);
        const initials = getInitials(article.author);
        const readTime = estimateReadTime(article.content || article.excerpt);

        featuredSlot.innerHTML = `
            <a href="article.html?slug=${encodeURIComponent(article.slug)}" class="featured-card fade-up">
                <div class="cover-art featured-cover ${article.cover_image ? '' : article.artClass}" style="${buildCoverStyle(article)}">
                    ${article.cover_image ? '' : `<i class="fas ${article.artIcon} cover-icon" aria-hidden="true"></i>`}
                    <span class="badge badge-accent"><i class="fas fa-star"></i> Featured Story</span>
                </div>
                <div class="featured-body">
                    <div class="article-card-meta-top">
                        <span class="badge ${catClass}">${escapeHtml(article.category)}</span>
                        <span>${formatDate(article.published_at)} &middot; ${readTime}</span>
                    </div>
                    <h2>${escapeHtml(article.title)}</h2>
                    <p>${escapeHtml(article.excerpt)}</p>
                    <div class="article-author-row" style="margin-top: 0.75rem;">
                        <div class="author-inline">
                            <span class="user-avatar">${escapeHtml(initials)}</span>
                            <span>${escapeHtml(article.author)}</span>
                        </div>
                        <span class="read-arrow">Read story <i class="fas fa-arrow-right"></i></span>
                    </div>
                </div>
            </a>
        `;
    }

    function renderGrid(list) {
        if (list.length === 0) {
            articlesGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-magnifying-glass"></i>
                    <h3>No matching stories found</h3>
                    <p>Try a different keyword or browse another topic.</p>
                    <button class="btn btn-outline btn-sm" type="button" id="resetFiltersBtn">Reset Filters</button>
                </div>
            `;
            const resetBtn = document.getElementById('resetFiltersBtn');
            if (resetBtn) {
                resetBtn.addEventListener('click', () => {
                    setActiveCategory('All');
                    searchInput.value = '';
                    searchQuery = '';
                    render();
                });
            }
            return;
        }

        articlesGrid.innerHTML = list.map((article, idx) => {
            const catClass = getCategoryClass(article.category);
            const initials = getInitials(article.author);
            const readTime = estimateReadTime(article.content || article.excerpt);

            return `
                <a href="article.html?slug=${encodeURIComponent(article.slug)}" class="article-card fade-up" style="animation-delay: ${Math.min(idx * 55, 280)}ms;">
                    <div class="cover-art article-card-cover ${article.cover_image ? '' : article.artClass}" style="${buildCoverStyle(article)}">
                        ${article.cover_image ? '' : `<i class="fas ${article.artIcon} cover-icon" aria-hidden="true"></i>`}
                        <span class="badge ${catClass}">${escapeHtml(article.category)}</span>
                    </div>
                    <div class="article-card-body">
                        <div class="article-card-meta-top">
                            <span>${formatDate(article.published_at)}</span>
                            <span>${readTime}</span>
                        </div>
                        <h3>${escapeHtml(article.title)}</h3>
                        <p>${escapeHtml(article.excerpt)}</p>
                        <div class="article-author-row">
                            <div class="author-inline">
                                <span class="user-avatar" style="width: 24px; height: 24px; font-size: 0.68rem;">${escapeHtml(initials)}</span>
                                <span>${escapeHtml(article.author)}</span>
                            </div>
                            <span class="read-arrow">Read <i class="fas fa-arrow-right"></i></span>
                        </div>
                    </div>
                </a>
            `;
        }).join('');
    }

    function render() {
        const q = searchQuery.trim().toLowerCase();
        const filtered = allArticles.filter(a => {
            const matchCat = activeCategory === 'All' || a.category.toLowerCase() === activeCategory.toLowerCase();
            const matchQ = !q ||
                a.title.toLowerCase().includes(q) ||
                a.excerpt.toLowerCase().includes(q) ||
                a.author.toLowerCase().includes(q) ||
                a.category.toLowerCase().includes(q);
            return matchCat && matchQ;
        });

        const showSpotlight = activeCategory === 'All' && !q && filtered.length > 0;
        const featured = showSpotlight ? (filtered.find(a => a.featured) || filtered[0]) : null;
        const gridItems = featured ? filtered.filter(a => a.slug !== featured.slug) : filtered;

        renderFeatured(featured);
        renderGrid(gridItems);

        feedHeading.textContent = activeCategory === 'All'
            ? (q ? `Search results for "${searchQuery.trim()}"` : 'Latest Stories')
            : `${activeCategory} Stories`;
        storyCountBadge.textContent = `${filtered.length} ${filtered.length === 1 ? 'story' : 'stories'}`;
    }

    function setActiveCategory(cat) {
        activeCategory = cat;
        document.querySelectorAll('.filter-pill').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.category === cat);
        });
        document.querySelectorAll('[data-nav-cat]').forEach(link => {
            link.classList.toggle('active', link.dataset.navCat === cat);
        });
    }

    // Bind Category Pills
    categoryPills.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-pill');
        if (!btn) return;
        setActiveCategory(btn.dataset.category);
        render();
    });

    // Bind Navbar & Footer Category Shortcuts
    document.querySelectorAll('[data-nav-cat], [data-footer-cat]').forEach(link => {
        link.addEventListener('click', () => {
            const cat = link.dataset.navCat || link.dataset.footerCat;
            setActiveCategory(cat);
            render();
        });
    });

    // Bind Live Search
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        render();
    });

    // Fetch live articles with graceful fallback to curated stories
    async function loadArticles() {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);
            const res = await fetch(`${API_BASE}/articles`, { signal: controller.signal });
            clearTimeout(timer);

            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data) && data.length > 0) {
                    allArticles = normalizeArticles(data);
                    feedNotice.style.display = 'none';
                    if (metricStories) metricStories.textContent = `${allArticles.length}`;
                    render();
                    return;
                }
            }
        } catch {
            // Backend offline or unreachable — fall through to curated sample stories
        }

        allArticles = normalizeArticles(SAMPLE_ARTICLES);
        feedNotice.style.display = 'flex';
        if (metricStories) metricStories.textContent = `${allArticles.length}+`;
        render();
    }

    loadArticles();
});
