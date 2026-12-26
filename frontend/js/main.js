/* ==========================================================================
   Amasan Shared Frontend Utilities
   ========================================================================== */

window.API_BASE = 'http://localhost:5000/api';
window.ASSET_BASE = window.API_BASE.replace(/\/api\/?$/, '');

window.resolveAssetUrl = function (url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    if (trimmed.startsWith('/uploads/')) return `${window.ASSET_BASE}${trimmed}`;
    return trimmed;
};

window.fileToDataUrl = function (file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
    });
};

window.uploadImageFile = async function (file) {
    const token = getAuthToken();
    if (!token) {
        throw new Error('Please log in to upload images.');
    }
    if (!file || !file.type || !/^image\/(jpeg|png|gif|webp)$/.test(file.type)) {
        throw new Error('Please choose a valid JPEG, PNG, GIF, or WebP image.');
    }
    if (file.size > 5 * 1024 * 1024) {
        throw new Error('Image must be 5 MB or smaller.');
    }
    const dataUrl = await window.fileToDataUrl(file);
    const res = await fetch(`${window.API_BASE}/uploads/image`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ image: dataUrl })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.message || 'Image upload failed.');
    }
    return data;
};

// Curated fallback editorial stories displayed when the backend is offline
// or has no published articles yet.
window.SAMPLE_ARTICLES = [
    {
        id: 1,
        slug: 'building-the-future-of-calm-web-apps',
        title: 'Building the Future of Calm, High-Craft Web Applications',
        excerpt: 'Why modern product teams are trading visual noise for generous whitespace, instant feedback, and typography that actually invites reading.',
        category: 'Technology',
        author: 'Nadia Okafor',
        published_at: '2026-12-12T10:30:00Z',
        artClass: 'art-emerald',
        artIcon: 'fa-code',
        featured: true,
        content: `
            <p>The best software today feels quieter than the software of five years ago. As teams mature past feature bloat, the real differentiator has shifted toward craft: predictable motion, readable contrast, and interfaces that stay out of the way while you think.</p>
            <h2>Typography Is Your Primary Interface</h2>
            <p>Before a reader notices your color palette or grid system, they feel the rhythm of your text. Pairing a crisp sans-serif for navigation and controls with a warm editorial serif for long-form prose gives every screen an unmistakable sense of purpose.</p>
            <blockquote>"Clarity isn't the absence of ambition — it's the result of removing everything that competes with the reader's attention."</blockquote>
            <h2>Speed Builds Trust</h2>
            <p>Micro-interactions matter most when they respond immediately. Skeleton loaders, subtle hover elevation, inline validation, and toast notifications replace jarring popups and make a web application feel native to the device.</p>
            <ul>
                <li>Favor clear surface hierarchy over heavy drop shadows.</li>
                <li>Provide instant visual feedback for every state change.</li>
                <li>Design for both dark late-night reading and sunlit mornings.</li>
            </ul>
            <p>Whether you are building an independent publishing platform or an internal tool, treating every detail as part of the reading experience turns casual visitors into loyal subscribers.</p>
        `
    },
    {
        id: 2,
        slug: 'how-independent-writers-build-sustainable-revenue',
        title: 'How Independent Writers Build Sustainable Revenue Without Clickbait',
        excerpt: 'A practical breakdown of reader-first monetization, consistent publishing cadence, and why deep analysis outperforms chasing algorithms.',
        category: 'Business',
        author: 'David Mensah',
        published_at: '2026-12-10T14:00:00Z',
        artClass: 'art-ocean',
        artIcon: 'fa-chart-line',
        content: `
            <p>Chasing viral traffic is a treadmill that exhausts even the sharpest writers. Independent creators who earn steady, compounding income focus on a simpler metric: whether a reader trusts them enough to return next week.</p>
            <h2>Depth Creates Defensibility</h2>
            <p>Short summaries can be generated anywhere. Original reporting, lived experience, and clear frameworks cannot. When your essays help readers solve a real problem or see an industry differently, engagement turns into direct earnings.</p>
            <blockquote>"Ten thousand loyal readers who share your work beat a million accidental clicks every single time."</blockquote>
            <p>Start with one reliable publishing rhythm, review which pieces spark thoughtful discussions, and double down on topics where your voice genuinely stands apart.</p>
        `
    },
    {
        id: 3,
        slug: 'design-systems-that-scale-with-small-teams',
        title: 'Design Systems That Actually Scale With Small Product Teams',
        excerpt: 'Skip the 200-page documentation site. Here is how a handful of smart color tokens, spacing rules, and reusable cards keep products cohesive.',
        category: 'Design',
        author: 'Claire Laurent',
        published_at: '2026-12-08T09:15:00Z',
        artClass: 'art-violet',
        artIcon: 'fa-layer-group',
        content: `
            <p>Small teams rarely need an enterprise component library on day one. What they need is a disciplined set of CSS custom properties for surfaces, text contrast, radii, and semantic states — shared across every page.</p>
            <h2>Tokens First, Components Second</h2>
            <p>When your theme is driven by variables like <code>--bg-surface</code> and <code>--border-color</code>, adding a light editorial mode or refining brand contrast becomes a five-minute edit instead of a multi-day rewrite.</p>
            <p>Keep components composable, document only what is non-obvious, and let consistency emerge naturally from your defaults.</p>
        `
    },
    {
        id: 4,
        slug: 'editorial-review-in-the-age-of-synthetic-content',
        title: 'Why Human Editorial Review Matters More Than Ever',
        excerpt: 'As feeds fill with automated noise, platforms that curate quality through thoughtful editors are earning outsized reader loyalty.',
        category: 'AI & Data',
        author: 'Tomasz Kowalski',
        published_at: '2026-12-05T17:40:00Z',
        artClass: 'art-rose',
        artIcon: 'fa-shield-halved',
        content: `
            <p>Publishing used to be gated by printing presses. Today anyone can generate thousands of words in seconds. Paradoxically, that makes human curation — editors who verify facts, sharpen arguments, and protect tone — the scarcest asset on the internet.</p>
            <h2>The New Competitive Moat</h2>
            <p>A transparent review queue where writers receive constructive approval ensures that every published story meets a consistent bar. Readers quickly learn which publications respect their time.</p>
        `
    },
    {
        id: 5,
        slug: 'designing-online-communities-for-thoughtful-debate',
        title: 'Designing Online Communities for Thoughtful Debate',
        excerpt: 'Small product choices — like reaction variety, readable comment threads, and calm visual cues — dramatically shape how people talk online.',
        category: 'Culture',
        author: 'Amara Bello',
        published_at: '2026-12-02T11:20:00Z',
        artClass: 'art-amber',
        artIcon: 'fa-comments',
        content: `
            <p>Comment sections don't have to be chaotic. When you give readers richer ways to respond — marking an essay as insightful instead of only hitting a generic heart — you subtly reward nuance and curiosity.</p>
            <p>Good conversation design pairs low-friction participation with calm visual hierarchy, inviting people to contribute ideas rather than just reactions.</p>
        `
    },
    {
        id: 6,
        slug: 'lessons-from-shipping-lean-backend-apis',
        title: 'Lessons From Shipping Lean, Fast Express & SQL APIs',
        excerpt: 'You do not always need complex microservices. Simple relational schemas, clean auth middleware, and indexed queries go remarkably far.',
        category: 'Technology',
        author: 'Kenji Takahashi',
        published_at: '2026-11-28T08:00:00Z',
        artClass: 'art-slate',
        artIcon: 'fa-server',
        content: `
            <p>A well-indexed MySQL schema behind a clean Express API can serve tens of thousands of daily readers without breaking a sweat. By keeping controllers small and predictable, new contributors can understand the entire backend in an afternoon.</p>
            <p>Focus on clear foreign keys, safe parameterized queries, and helpful error messages — your future self will thank you.</p>
        `
    }
];

/* --------------------------------------------------------------------------
   Theme Management (Dark default / Light editorial mode)
   -------------------------------------------------------------------------- */
(function applyInitialTheme() {
    const saved = localStorage.getItem('amasan_theme');
    if (saved === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
    }
})();

function updateThemeToggleIcons() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    document.querySelectorAll('.theme-toggle').forEach(btn => {
        btn.innerHTML = isLight
            ? '<i class="fas fa-moon" aria-hidden="true"></i>'
            : '<i class="fas fa-sun" aria-hidden="true"></i>';
        btn.setAttribute('title', isLight ? 'Switch to dark mode' : 'Switch to light mode');
        btn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
    });
}

window.toggleTheme = function () {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('amasan_theme', 'dark');
    } else {
        document.documentElement.setAttribute('data-theme', 'light');
        localStorage.setItem('amasan_theme', 'light');
    }
    updateThemeToggleIcons();
};

/* --------------------------------------------------------------------------
   Auth State & User Helpers
   -------------------------------------------------------------------------- */
window.getCurrentUser = function () {
    try {
        const raw = localStorage.getItem('amasan_user');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

window.getAuthToken = function () {
    return localStorage.getItem('amasan_token');
};

window.logout = function () {
    localStorage.removeItem('amasan_token');
    localStorage.removeItem('amasan_user');
    showToast('You have been logged out.', 'info');
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 350);
};

function checkAuthState() {
    const token = getAuthToken();
    const user = getCurrentUser();
    const authButtons = document.querySelector('.auth-buttons');
    const isDashboardPage = Boolean(document.body.dataset.dashboardPage);

    if (authButtons && token) {
        const username = user?.username || 'Account';
        const initials = getInitials(username);
        if (isDashboardPage) {
            authButtons.innerHTML = `
                <span class="user-chip" title="${escapeHtml(user?.email || username)}">
                    <span class="user-avatar">${escapeHtml(initials)}</span>
                    <span>${escapeHtml(username)}</span>
                </span>
                <button class="btn btn-outline btn-sm" type="button" onclick="logout()">
                    <i class="fas fa-arrow-right-from-bracket"></i> Log Out
                </button>
            `;
        } else {
            authButtons.innerHTML = `
                <a href="dashboard.html" class="user-chip" title="Open Writer Dashboard">
                    <span class="user-avatar">${escapeHtml(initials)}</span>
                    <span>Dashboard</span>
                </a>
                <button class="btn btn-outline btn-sm" type="button" onclick="logout()">Log Out</button>
            `;
        }
    }

    // Strictly hide admin-only navigation & finance links from non-admins (including editors)
    const isAdmin = Boolean(token && user && user.role === 'admin');
    document.querySelectorAll('[data-admin-only]').forEach(el => {
        el.style.display = isAdmin ? '' : 'none';
    });

    // Update role chip on dashboard pages
    const roleChip = document.getElementById('dashboardRoleChip');
    if (roleChip) {
        if (user) {
            const roleLabel = (user.role || 'reader').charAt(0).toUpperCase() + (user.role || 'reader').slice(1);
            roleChip.innerHTML = `<i class="fas fa-user-check text-accent"></i> ${escapeHtml(user.username)} &middot; ${escapeHtml(roleLabel)}`;
        } else {
            roleChip.innerHTML = `<i class="fas fa-eye"></i> Preview Mode`;
        }
    }
}

/* --------------------------------------------------------------------------
   Mobile Navigation Drawer
   -------------------------------------------------------------------------- */
function setupMobileDrawer() {
    const toggle = document.querySelector('.mobile-toggle');
    if (!toggle) return;

    let drawer = document.querySelector('.mobile-drawer');
    if (!drawer) {
        drawer = document.createElement('div');
        drawer.className = 'mobile-drawer';
        const token = getAuthToken();
        const user = getCurrentUser();
        const isAdmin = Boolean(token && user && user.role === 'admin');
        drawer.innerHTML = `
            <div class="mobile-drawer-links">
                <a href="index.html"><i class="fas fa-house"></i> Home &amp; Stories</a>
                <a href="forum.html"><i class="fas fa-comments"></i> Community Forum</a>
                <a href="article.html"><i class="fas fa-book-open"></i> Featured Article</a>
                <a href="dashboard.html"><i class="fas fa-pen-nib"></i> Writer Studio</a>
                <a href="editor.html"><i class="fas fa-shield-halved"></i> Editor Queue</a>
                ${isAdmin ? '<a href="earnings.html"><i class="fas fa-vault"></i> Admin Finance</a>' : ''}
            </div>
            <div class="mobile-drawer-actions">
                ${token
                    ? `<button class="btn btn-outline btn-lg" type="button" onclick="logout()"><i class="fas fa-arrow-right-from-bracket"></i> Log Out</button>`
                    : `<a href="login.html" class="btn btn-outline btn-lg">Log In</a>
                       <a href="register.html" class="btn btn-primary btn-lg">Create Account</a>`
                }
            </div>
        `;
        document.body.appendChild(drawer);
    }

    toggle.addEventListener('click', () => {
        const isOpen = drawer.classList.toggle('open');
        toggle.innerHTML = isOpen
            ? '<i class="fas fa-times"></i>'
            : '<i class="fas fa-bars"></i>';
        document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    drawer.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            drawer.classList.remove('open');
            toggle.innerHTML = '<i class="fas fa-bars"></i>';
            document.body.style.overflow = '';
        });
    });
}

/* --------------------------------------------------------------------------
   Toast Notification System
   -------------------------------------------------------------------------- */
window.showToast = function (message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const icons = {
        success: 'fa-check-circle',
        error: 'fa-circle-exclamation',
        info: 'fa-circle-info'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <i class="fas ${icons[type] || icons.info}"></i>
        <span>${escapeHtml(message)}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 260);
    }, 3400);
};

/* --------------------------------------------------------------------------
   Promise-Based Confirmation Modal
   -------------------------------------------------------------------------- */
window.showConfirm = function ({
    title = 'Confirm Action',
    message = 'Are you sure you want to continue?',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    variant = 'primary'
} = {}) {
    return new Promise((resolve) => {
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop';
        const btnClass = variant === 'danger' ? 'btn-danger' : 'btn-primary';

        backdrop.innerHTML = `
            <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="confirmTitle">
                <div class="modal-header">
                    <h3 id="confirmTitle">${escapeHtml(title)}</h3>
                    <button class="modal-close" type="button" aria-label="Close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <p class="text-secondary" style="line-height: 1.6;">${escapeHtml(message)}</p>
                <div class="modal-footer">
                    <button class="btn btn-outline" type="button" data-action="cancel">${escapeHtml(cancelText)}</button>
                    <button class="btn ${btnClass}" type="button" data-action="confirm">${escapeHtml(confirmText)}</button>
                </div>
            </div>
        `;

        document.body.appendChild(backdrop);
        requestAnimationFrame(() => backdrop.classList.add('open'));

        const cleanup = (result) => {
            backdrop.classList.remove('open');
            setTimeout(() => backdrop.remove(), 200);
            resolve(result);
        };

        backdrop.querySelector('.modal-close').addEventListener('click', () => cleanup(false));
        backdrop.querySelector('[data-action="cancel"]').addEventListener('click', () => cleanup(false));
        backdrop.querySelector('[data-action="confirm"]').addEventListener('click', () => cleanup(true));
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) cleanup(false);
        });
    });
};

/* --------------------------------------------------------------------------
   Formatting & Security Helpers
   -------------------------------------------------------------------------- */
window.escapeHtml = function (str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

window.getInitials = function (name) {
    if (!name) return 'A';
    const parts = String(name).trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
};

window.formatDate = function (dateStr) {
    if (!dateStr) return 'Recently';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return 'Recently';
    return d.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
};

window.formatRelativeDate = function (dateStr) {
    if (!dateStr) return 'Just now';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return 'Just now';
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
    return formatDate(dateStr);
};

window.estimateReadTime = function (text) {
    if (!text) return '3 min read';
    const plain = String(text).replace(/<[^>]*>/g, ' ').trim();
    const words = plain ? plain.split(/\s+/).length : 0;
    const mins = Math.max(2, Math.round(words / 200));
    return `${mins} min read`;
};

window.getCategoryClass = function (category) {
    const map = {
        technology: 'cat-technology',
        business: 'cat-business',
        design: 'cat-design',
        culture: 'cat-culture',
        'ai & data': 'cat-ai',
        ai: 'cat-ai'
    };
    return map[String(category || '').toLowerCase()] || 'cat-technology';
};

window.getArtPalette = function (index = 0) {
    const palettes = [
        { artClass: 'art-emerald', artIcon: 'fa-code' },
        { artClass: 'art-ocean', artIcon: 'fa-chart-line' },
        { artClass: 'art-violet', artIcon: 'fa-layer-group' },
        { artClass: 'art-rose', artIcon: 'fa-bolt' },
        { artClass: 'art-amber', artIcon: 'fa-feather-pointed' },
        { artClass: 'art-slate', artIcon: 'fa-compass' }
    ];
    return palettes[Math.abs(index) % palettes.length];
};

/* --------------------------------------------------------------------------
   Initialize Shared Chrome on DOM Ready
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
    const loginBtn = document.getElementById('loginBtn');
    if (loginBtn) loginBtn.addEventListener('click', () => window.location.href = 'login.html');

    const registerBtn = document.getElementById('registerBtn');
    if (registerBtn) registerBtn.addEventListener('click', () => window.location.href = 'register.html');

    document.querySelectorAll('.theme-toggle').forEach(btn => {
        btn.addEventListener('click', toggleTheme);
    });

    updateThemeToggleIcons();
    checkAuthState();
    setupMobileDrawer();
});
