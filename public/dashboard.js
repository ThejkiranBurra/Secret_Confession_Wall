let allConfessions = [];
let activeId = null;

const CATEGORY_EMOJI = {
    'General': '💬', 'Study Stress': '📚', 'Crush': '❤️',
    'Funny': '😂', 'Hostel Life': '🏠', 'Placement': '💼',
    'Friendship': '🤝', 'Family': '👪'
};

// ── INIT ──────────────────────────────────────────────────────────────────────
async function init() {
    try {
        const res = await fetch('/user');
        if (!res.ok) { window.location.href = '/'; return; }
        const user = await res.json();
        const anonName = 'Anon #' + user.id.slice(-4).toUpperCase();
        document.getElementById('sb-user-name').textContent = anonName;
        document.getElementById('header-user-name').textContent = anonName;
    } catch { window.location.href = '/'; }
    loadFeed();
}

// ── TOAST ─────────────────────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = `show ${type}`;
    setTimeout(() => t.className = '', 3000);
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
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function anonId(id) { return 'Anon #' + id.slice(-3).toUpperCase(); }

// ── LOAD FEED ─────────────────────────────────────────────────────────────────
async function loadFeed() {
    const grid = document.getElementById('cards-grid');
    grid.innerHTML = '<div class="spinner"></div>';
    try {
        const res = await fetch('/confessions');
        allConfessions = await res.json();
        renderCards(allConfessions);
        updateMood(allConfessions);
    } catch {
        grid.innerHTML = '<div class="empty-state"><div class="e-icon">⚠️</div><p>Failed to load confessions.</p></div>';
    }
}

function renderCards(list) {
    const grid = document.getElementById('cards-grid');
    if (!list.length) {
        grid.innerHTML = '<div class="empty-state"><div class="e-icon">💭</div><p>No confessions yet.<br>Be the first to share!</p></div>';
        return;
    }
    grid.innerHTML = list.map(c => `
        <div class="conf-card" id="card-${c._id}">
            <div class="card-top">
                <span class="category-tag">${CATEGORY_EMOJI[c.category] || '💬'} ${escHtml(c.category || 'General')}</span>
                <span class="time-ago">${timeAgo(c.createdAt)}</span>
            </div>
            <p class="card-text">${escHtml(c.text)}</p>
            <div class="card-bottom">
                <span class="anon-id">${anonId(c._id)}</span>
                <div class="card-reactions">
                    <button class="react-btn" onclick="react('${c._id}','like',this)">👍 <span>${c.reactions.like}</span></button>
                    <button class="react-btn" onclick="react('${c._id}','love',this)">❤️ <span>${c.reactions.love}</span></button>
                    <button class="react-btn" onclick="react('${c._id}','laugh',this)">😂 <span>${c.reactions.laugh}</span></button>
                </div>
            </div>
            <div class="card-actions-row">
                <button class="action-btn" onclick="openEdit('${c._id}', \`${escHtml(c.text)}\`)">✏️ Edit</button>
                <button class="action-btn del" onclick="openDelete('${c._id}')">🗑️ Delete</button>
            </div>
        </div>
    `).join('');
}

// ── CAMPUS MOOD ───────────────────────────────────────────────────────────────
function updateMood(confessions) {
    const total = confessions.length || 1;
    const counts = { stressed: 0, funny: 0, romantic: 0 };
    confessions.forEach(c => {
        const cat = (c.category || '').toLowerCase();
        if (cat.includes('stress')) counts.stressed++;
        else if (cat.includes('funny')) counts.funny++;
        else if (cat.includes('crush') || cat.includes('romantic')) counts.romantic++;
    });
    const pct = k => Math.round((counts[k] / total) * 100);
    ['stressed', 'funny', 'romantic'].forEach(k => {
        const p = pct(k);
        document.getElementById('bar-' + k).style.width = p + '%';
        document.getElementById('mood-' + k).textContent = p + '%';
    });
}

// ── SEARCH ────────────────────────────────────────────────────────────────────
function filterCards() {
    const q = document.getElementById('search-input').value.toLowerCase();
    const filtered = allConfessions.filter(c =>
        c.text.toLowerCase().includes(q) || (c.category || '').toLowerCase().includes(q)
    );
    renderCards(filtered);
}

// ── MY HISTORY ────────────────────────────────────────────────────────────────
async function showMyHistory(e) {
    const res = await fetch('/user');
    const user = await res.json();
    const mine = allConfessions.filter(c => c.userId === user.id);
    document.getElementById('feed-title').textContent = 'My Confessions';
    renderCards(mine);
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    e.currentTarget.classList.add('active');
}

// ── SUBMIT CONFESSION ─────────────────────────────────────────────────────────
async function submitConfession() {
    const text = document.getElementById('conf-text').value.trim();
    const secretCode = document.getElementById('conf-code').value.trim();
    const category = document.getElementById('conf-category').value;

    if (!text) return showToast('Write something first!', 'error');
    if (secretCode.length < 4) return showToast('Secret code must be ≥ 4 characters.', 'error');

    const btn = document.getElementById('post-btn');
    btn.disabled = true;
    btn.textContent = 'Posting...';

    try {
        const res = await fetch('/confessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, secretCode, category })
        });
        const data = await res.json();
        if (!res.ok) return showToast(data.message, 'error');
        document.getElementById('conf-text').value = '';
        document.getElementById('conf-code').value = '';
        closeModal('write-modal');
        showToast('✅ Secret posted!');
        loadFeed();
    } catch { showToast('Something went wrong.', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Post Anonymously'; }
}

// ── REACTIONS ─────────────────────────────────────────────────────────────────
async function react(id, type, btn) {
    try {
        const res = await fetch(`/confessions/${id}/react`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type })
        });
        const reactions = await res.json();
        btn.querySelector('span').textContent = reactions[type];
    } catch { showToast('Reaction failed.', 'error'); }
}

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
        loadFeed();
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
        loadFeed();
    } catch { showToast('Error.', 'error'); }
}

// ── MODAL HELPERS ─────────────────────────────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); activeId = null; }

document.querySelectorAll('.modal-overlay').forEach(overlay =>
    overlay.addEventListener('click', e => {
        if (e.target === overlay) overlay.classList.remove('open');
    })
);

// ── BOOT ──────────────────────────────────────────────────────────────────────
init();
