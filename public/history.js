let myConfessions = [];
let allConfessions = [];
let activeId = null;
let currentTab = 'posts';

const CATEGORY_EMOJI = {
    'General': '💬', 'Study Stress': '📚', 'Crush': '❤️',
    'Funny': '😂', 'Hostel Life': '🏠', 'Placement': '💼',
    'Friendship': '🤝', 'Family': '👪'
};

// ── INIT ──────────────────────────────────────────────────────────────────────
async function init() {
    let user;
    try {
        const res = await fetch('/user');
        if (!res.ok) { window.location.href = '/'; return; }
        user = await res.json();
    } catch { window.location.href = '/'; return; }

    // Set sidebar + profile name
    const anonTag = 'Student #' + user.id.slice(-4).toUpperCase();
    document.getElementById('sb-user-name').textContent = anonTag;
    document.getElementById('profile-name').textContent = anonTag;

    // Load all confessions, then filter mine
    try {
        const res2 = await fetch('/confessions');
        allConfessions = await res2.json();
        myConfessions = allConfessions.filter(c => c.userId === user.id);
    } catch {
        myConfessions = [];
    }

    renderStats();
    renderRightSidebar();
    renderPosts(myConfessions);
}

// ── STATS ─────────────────────────────────────────────────────────────────────
function renderStats() {
    const totalLikes = myConfessions.reduce((s, c) => s + (c.reactions.like || 0), 0);
    const totalLoves = myConfessions.reduce((s, c) => s + (c.reactions.love || 0), 0);
    const totalLaughs = myConfessions.reduce((s, c) => s + (c.reactions.laugh || 0), 0);
    const totalHearts = totalLikes + totalLoves + totalLaughs;
    document.getElementById('stat-secrets').textContent = myConfessions.length;
    document.getElementById('stat-hearts').textContent = totalHearts;
    const lEl = document.getElementById('stat-laughs');
    if (lEl) lEl.textContent = totalLaughs;
}

// ── RIGHT SIDEBAR ─────────────────────────────────────────────────────────────
function renderRightSidebar() {
    let likes = 0, loves = 0, laughs = 0;
    const catMap = {};
    myConfessions.forEach(c => {
        likes += c.reactions.like || 0;
        loves += c.reactions.love || 0;
        laughs += c.reactions.laugh || 0;
        const cat = c.category || 'General';
        catMap[cat] = (catMap[cat] || 0) + 1;
    });
    document.getElementById('act-reactions').textContent = likes + loves + laughs;
    document.getElementById('act-likes').textContent = likes;
    document.getElementById('act-loves').textContent = loves;
    document.getElementById('act-laughs').textContent = laughs;

    const catEl = document.getElementById('cat-breakdown');
    if (!Object.keys(catMap).length) {
        catEl.innerHTML = '<p style="font-size:0.8rem;color:var(--muted);">No posts yet.</p>';
        return;
    }
    catEl.innerHTML = Object.entries(catMap)
        .sort((a, b) => b[1] - a[1])
        .map(([cat, count]) => `
            <div class="cat-row">
                <span>${CATEGORY_EMOJI[cat] || '💬'} ${cat}</span>
                <span class="cat-badge">${count}</span>
            </div>
        `).join('');
}

// ── RENDER POSTS ──────────────────────────────────────────────────────────────
function renderPosts(list) {
    const el = document.getElementById('posts-list');
    if (!list.length) {
        el.innerHTML = `
            <div class="posts-empty">
                <div class="e-icon">💭</div>
                <p>No confessions here yet.</p>
            </div>`;
        return;
    }
    el.innerHTML = list.map(c => `
        <div class="post-item" id="post-${c._id}">
            <div class="post-body">
                <div class="post-text">${escHtml(c.text)}</div>
                <div class="post-meta">
                    <span>${timeAgo(c.createdAt)}</span>
                    <span class="dot">•</span>
                    <span>👍 ${c.reactions.like} &nbsp;❤️ ${c.reactions.love} &nbsp;😂 ${c.reactions.laugh}</span>
                </div>
                <div class="post-actions">
                    <button class="post-action-btn" onclick="openEdit('${c._id}', \`${escHtml(c.text)}\`)">✏️ Edit</button>
                    <button class="post-action-btn del" onclick="openDelete('${c._id}')">🗑️ Delete</button>
                </div>
            </div>
            <span class="post-badge active">Active</span>
        </div>
    `).join('');
}

// ── SEARCH ────────────────────────────────────────────────────────────────────
function filterPosts() {
    const q = document.getElementById('search-input').value.toLowerCase();
    const filtered = myConfessions.filter(c =>
        c.text.toLowerCase().includes(q) || (c.category || '').toLowerCase().includes(q)
    );
    renderPosts(filtered);
}

// ── TABS ──────────────────────────────────────────────────────────────────────
function switchTab(btn, tab) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    currentTab = tab;

    if (tab === 'posts') {
        renderPosts(myConfessions);
    } else {
        // Saved / Drafts not implemented — show friendly message
        document.getElementById('posts-list').innerHTML = `
            <div class="posts-empty">
                <div class="e-icon">${tab === 'saved' ? '🔖' : '📝'}</div>
                <p>No ${tab === 'saved' ? 'saved posts' : 'drafts'} yet.</p>
            </div>`;
    }
}

// ── HELPERS ───────────────────────────────────────────────────────────────────
function timeAgo(date) {
    const diff = Date.now() - new Date(date).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + 'm ago';
    const h = Math.floor(m / 60);
    if (h < 24) return h + 'h ago';
    return Math.floor(h / 24) + 'd ago';
}

function escHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// ── TOAST ─────────────────────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = `show ${type}`;
    setTimeout(() => t.className = '', 3000);
}

// ── MODAL HELPERS ─────────────────────────────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); activeId = null; }

document.querySelectorAll('.modal-overlay').forEach(overlay =>
    overlay.addEventListener('click', e => {
        if (e.target === overlay) overlay.classList.remove('open');
    })
);

// ── EDIT ──────────────────────────────────────────────────────────────────────
function openEdit(id, text) {
    activeId = id;
    document.getElementById('edit-text').value = text;
    document.getElementById('edit-code').value = '';
    openModal('edit-modal');
}

async function confirmEdit() {
    const text = document.getElementById('edit-text').value.trim();
    const secretCode = document.getElementById('edit-code').value.trim();
    if (!text) return showToast('Text cannot be empty.', 'error');
    if (!secretCode) return showToast('Enter your secret code.', 'error');
    try {
        const res = await fetch(`/confessions/${activeId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, secretCode })
        });
        const data = await res.json();
        if (!res.ok) return showToast(data.message, 'error');
        closeModal('edit-modal');
        showToast('✅ Updated!');
        await init(); // reload
    } catch { showToast('Error.', 'error'); }
}

// ── DELETE ────────────────────────────────────────────────────────────────────
function openDelete(id) {
    activeId = id;
    document.getElementById('delete-code').value = '';
    openModal('delete-modal');
}

async function confirmDelete() {
    const secretCode = document.getElementById('delete-code').value.trim();
    if (!secretCode) return showToast('Enter your secret code.', 'error');
    try {
        const res = await fetch(`/confessions/${activeId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secretCode })
        });
        const data = await res.json();
        if (!res.ok) return showToast(data.message, 'error');
        closeModal('delete-modal');
        showToast('🗑️ Deleted!');
        await init(); // reload
    } catch { showToast('Error.', 'error'); }
}

// ── BOOT ──────────────────────────────────────────────────────────────────────
init();
