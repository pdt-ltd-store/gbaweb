// Array to store all games for searching
let allGames = [];
// BUG_V3_49: tập tên game trùng ở ≥2 hệ máy (để hiển thị kèm hệ máy, phân biệt).
let duplicateTitleKeys = new Set();
function platAbbr(p){ if(!p) return ""; var m={"Game Boy Advance":"GBA","Game Boy Color":"GBC","Game Boy":"GB","Nintendo 64":"N64","Super Nintendo":"SNES","Nintendo DS":"NDS"}; return m[p] || (p.length>8 ? p.replace(/[^A-Z0-9]/g,"").slice(0,4) : p); }
// V133-05: tên hiển thị khớp tên file ROM (đúng cái app lưu + Home hiển thị) → thẻ = file tải = Home.
function romDisplayName(game){
    try {
        var link = game && game.download_link;
        if (link) {
            var noQuery = String(link).split(/[?#]/)[0];
            var base = decodeURIComponent(noQuery.substring(noQuery.lastIndexOf('/') + 1));
            base = base.replace(/\.(zip|gba|gbc|gb|7z|nds|rar)$/i, '').trim();
            if (base) return base;
        }
    } catch (e) {}
    return (game && game.title) || '';
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
let filteredGames = [];
const GAMES_PER_PAGE = 50;
let currentPage = 1;
let isListView = false;

// ===================== i18n: dịch GIAO DIỆN (KHÔNG dịch tên game / tên hệ máy / khu vực) =====================
const I18N = {
    en: { search: "Search for games...", platform: "Platform", region: "Region", all: "All", download: "Download", downloaded: "Downloaded", popular: "Popular", loading: "Loading games...", reload: "Reload page", nogames: "No games found." },
    vi: { search: "Tìm game...", platform: "Hệ máy", region: "Khu vực", all: "Tất cả", download: "Tải về", downloaded: "Đã tải", popular: "Phổ biến", loading: "Đang tải game...", reload: "Tải lại trang", nogames: "Không tìm thấy game." },
    es: { search: "Buscar juegos...", platform: "Plataforma", region: "Región", all: "Todos", download: "Descargar", downloaded: "Descargado", popular: "Popular", loading: "Cargando juegos...", reload: "Recargar página", nogames: "No se encontraron juegos." },
    pt: { search: "Buscar jogos...", platform: "Plataforma", region: "Região", all: "Todos", download: "Baixar", downloaded: "Baixado", popular: "Popular", loading: "Carregando jogos...", reload: "Recarregar página", nogames: "Nenhum jogo encontrado." },
    fr: { search: "Rechercher des jeux...", platform: "Plateforme", region: "Région", all: "Tous", download: "Télécharger", downloaded: "Téléchargé", popular: "Populaire", loading: "Chargement des jeux...", reload: "Recharger la page", nogames: "Aucun jeu trouvé." },
    de: { search: "Spiele suchen...", platform: "Plattform", region: "Region", all: "Alle", download: "Herunterladen", downloaded: "Heruntergeladen", popular: "Beliebt", loading: "Spiele werden geladen...", reload: "Seite neu laden", nogames: "Keine Spiele gefunden." },
    ru: { search: "Поиск игр...", platform: "Платформа", region: "Регион", all: "Все", download: "Скачать", downloaded: "Скачано", popular: "Популярное", loading: "Загрузка игр...", reload: "Обновить страницу", nogames: "Игры не найдены." },
    hi: { search: "गेम खोजें...", platform: "प्लेटफ़ॉर्म", region: "क्षेत्र", all: "सभी", download: "डाउनलोड", downloaded: "डाउनलोड किया", popular: "लोकप्रिय", loading: "गेम लोड हो रहे हैं...", reload: "पेज रीलोड करें", nogames: "कोई गेम नहीं मिला।" },
    id: { search: "Cari game...", platform: "Platform", region: "Wilayah", all: "Semua", download: "Unduh", downloaded: "Terunduh", popular: "Populer", loading: "Memuat game...", reload: "Muat ulang halaman", nogames: "Tidak ada game ditemukan." },
    th: { search: "ค้นหาเกม...", platform: "แพลตฟอร์ม", region: "ภูมิภาค", all: "ทั้งหมด", download: "ดาวน์โหลด", downloaded: "ดาวน์โหลดแล้ว", popular: "ยอดนิยม", loading: "กำลังโหลดเกม...", reload: "โหลดหน้าใหม่", nogames: "ไม่พบเกม" },
    zh: { search: "搜索游戏...", platform: "平台", region: "地区", all: "全部", download: "下载", downloaded: "已下载", popular: "热门", loading: "正在加载游戏...", reload: "重新加载页面", nogames: "未找到游戏。" },
    "zh-tw": { search: "搜尋遊戲...", platform: "平台", region: "地區", all: "全部", download: "下載", downloaded: "已下載", popular: "熱門", loading: "正在載入遊戲...", reload: "重新載入頁面", nogames: "找不到遊戲。" },
    ja: { search: "ゲームを検索...", platform: "プラットフォーム", region: "地域", all: "すべて", download: "ダウンロード", downloaded: "ダウンロード済み", popular: "人気", loading: "ゲームを読み込み中...", reload: "ページを再読み込み", nogames: "ゲームが見つかりません。" },
    ko: { search: "게임 검색...", platform: "플랫폼", region: "지역", all: "전체", download: "다운로드", downloaded: "다운로드됨", popular: "인기", loading: "게임 로딩 중...", reload: "페이지 새로고침", nogames: "게임을 찾을 수 없습니다." }
};
function detectLang() {
    try {
        const cands = [];
        const p = new URLSearchParams(location.search || '').get('lang');
        if (p) cands.push(p);
        if (navigator.languages) cands.push.apply(cands, navigator.languages);
        cands.push(navigator.language || navigator.userLanguage || 'en');
        for (let i = 0; i < cands.length; i++) {
            let l = (cands[i] || '').toLowerCase();
            if (!l) continue;
            if (l.indexOf('zh') === 0) return (l.indexOf('tw') >= 0 || l.indexOf('hant') >= 0 || l.indexOf('hk') >= 0 || l.indexOf('mo') >= 0) ? 'zh-tw' : 'zh';
            if (I18N[l]) return l;
            let b = l.split('-')[0];
            if (b === 'in') b = 'id'; // mã cũ của Indonesia
            if (I18N[b]) return b;
        }
    } catch (e) { }
    return 'en';
}
let LANG = detectLang();
function t(k) { return (I18N[LANG] && I18N[LANG][k]) || I18N.en[k] || k; }
function applyI18n() {
    try {
        const si = document.getElementById('search-input'); if (si) si.placeholder = t('search');
        const pl = document.querySelector('label[for="platform-filter"]'); if (pl) pl.textContent = t('platform');
        const rl = document.querySelector('label[for="region-filter"]'); if (rl) rl.textContent = t('region');
        const po = document.querySelector('#platform-filter option[value=""]'); if (po) po.textContent = t('all');
        const ro = document.querySelector('#region-filter option[value=""]'); if (ro) ro.textContent = t('all');
        const rb = document.querySelector('.reload-btn'); if (rb) rb.textContent = t('reload');
        document.querySelectorAll('.loading-text').forEach(function (e) { e.textContent = t('loading'); });
        document.documentElement.setAttribute('lang', LANG);
    } catch (e) { console.error('applyI18n', e); }
}

// Session Storage Keys
const SESSION_STORAGE_KEY = 'downloadedGames';

// Session Storage Functions for Download Tracking
function getDownloadedGames() {
    try {
        const stored = localStorage.getItem(SESSION_STORAGE_KEY);
        return stored ? JSON.parse(stored) : {};
    } catch (e) {
        console.error('Error reading downloaded games from session storage:', e);
        return {};
    }
}

function saveDownloadedGame(game) {
    try {
        const downloadedGames = getDownloadedGames();
        // Use download_link as unique identifier (or title if link is not unique)
        const gameId = game.download_link || game.title;
        downloadedGames[gameId] = {
            title: game.title,
            download_link: game.download_link,
            platform: game.platform,
            thumbnail: game.thumbnail,
            downloadedAt: new Date().toISOString()
        };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(downloadedGames));
        console.log(`✅ Saved download state for: ${game.title}`);
        return true;
    } catch (e) {
        console.error('Error saving downloaded game to localStorage:', e);
        return false;
    }
}

// Khi app ĐÃ đồng bộ danh sách ROM thật (mở trong app), đây là nguồn-sự-thật (mảng
// basename đã chuẩn hoá). null = chưa sync (mở ở browser ngoài) ⇒ fallback localStorage.
let afSyncedFiles = null;

function isGameDownloaded(game) {
    if (afSyncedFiles !== null) {
        const lb = afNormBase(game.download_link);
        return !!lb && afSyncedFiles.some(function (f) { return afLinkMatches(lb, f); });
    }
    const downloadedGames = getDownloadedGames();
    const gameId = game.download_link || game.title;
    return downloadedGames.hasOwnProperty(gameId);
}

function getDownloadedGamesCount() {
    const downloadedGames = getDownloadedGames();
    return Object.keys(downloadedGames).length;
}

// Map id card hiện hành (download_link|title) → {game, gameItem, btn}, nạp lại mỗi lần render.
const cardsByGameId = {};

// Đánh dấu một card là 'Downloaded' + lưu localStorage. Dùng chung cho app-callback.
function markCardDownloaded(entry) {
    if (!entry || !entry.game) return;
    saveDownloadedGame(entry.game);
    // HIỆN trạng thái 'Downloaded' NGAY trên đúng card đó (không ẩn, không re-render cả trang —
    // giữ scroll + flip tức thì khi tải xong mà user vẫn đứng ở trang).
    try {
        const btn = entry.btn;
        if (btn) {
            btn.classList.remove('loading');
            btn.classList.add('downloaded');
            const txt = btn.querySelector('.download-text');
            if (txt) txt.textContent = t('downloaded');
        }
        const gi = entry.gameItem;
        if (gi && !gi.querySelector('.downloaded-badge')) {
            const cont = gi.querySelector('.game-image-container');
            if (cont) {
                const b = document.createElement('div');
                b.className = 'downloaded-badge';
                b.textContent = t('downloaded');
                cont.appendChild(b);
            }
        }
    } catch (e) { console.error('markCardDownloaded', e); }
}

// Chuẩn hoá về "basename không phần mở rộng, chỉ chữ+số" để khớp link ~ tên file mềm dẻo.
function afNormBase(s) {
    if (!s) return '';
    try { s = decodeURIComponent(s); } catch (e) {}
    s = String(s).split('?')[0].split('#')[0];
    s = s.substring(s.lastIndexOf('/') + 1);
    return s.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}
// KHỚP CHÍNH XÁC (không substring) — tránh "GTA (USA)" khớp nhầm "GTA (USA) (GB Compatible)".
// File .zip của card và .gba đã giải nén cùng base name ⇒ sau afNormBase là bằng nhau.
function afLinkMatches(a, b) {
    return !!a && !!b && a === b;
}

// CẦU NỐI APP → WEB (1): app gọi khi MỘT ROM tải xong & hợp lệ ⇒ đánh dấu đúng card đó.
// Khớp theo (1) id chính xác = download_link, rồi (2) basename link ~ fileName.
window.__afMarkDownloaded = function (gameUrl, fileName) {
    try {
        if (gameUrl && cardsByGameId[gameUrl]) { markCardDownloaded(cardsByGameId[gameUrl]); return; }
        const target = afNormBase(fileName) || afNormBase(gameUrl);
        if (!target) return;
        for (const id in cardsByGameId) {
            if (afLinkMatches(afNormBase(cardsByGameId[id].game.download_link), target)) {
                markCardDownloaded(cardsByGameId[id]);
                return;
            }
        }
    } catch (e) { console.error('__afMarkDownloaded', e); }
};

// CẦU NỐI APP → WEB (2): app gọi lúc load trang với DANH SÁCH ĐẦY ĐỦ file ROM thật trong máy.
// Web DỰNG LẠI trạng thái 'Downloaded' = đúng các game có file thật ⇒ xoá nhãn cũ-giả
// (vd bấm hụt lần trước), sửa triệt để lỗi "4 downloaded nhưng 2 ROM thật".
window.__afSyncDownloaded = function (files) {
    try {
        // Nguồn-sự-thật: danh sách file ROM thật (chuẩn hoá). Áp cho MỌI render sau này
        // qua isGameDownloaded ⇒ đúng kể cả khi gọi trước lúc games load xong.
        afSyncedFiles = (Array.isArray(files) ? files : []).map(afNormBase).filter(Boolean);
        // Ghi lại localStorage cho khớp (tiện khi mở lại), chỉ khi đã có danh sách game.
        if (allGames && allGames.length) {
            const newState = {};
            allGames.forEach(function (g) {
                if (isGameDownloaded(g)) {
                    const id = g.download_link || g.title;
                    newState[id] = { title: g.title, download_link: g.download_link, downloadedAt: new Date().toISOString() };
                }
            });
            try { localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newState)); } catch (e) {}
        }
        // Lọc lại để ẨN các game đã tải (đối soát từ app) khỏi danh sách.
        if (allGames && allGames.length && typeof filterGames === 'function') {
            filterGames();
        }
    } catch (e) { console.error('__afSyncDownloaded', e); }
};



// Popular games list - will be prioritized at the top
const POPULAR_GAMES = [
    "Pokemon - Emerald Version",
    "Pokemon - Fire Red Version (V1.1)", 
    "Pokemon Ultra Violet (1.22) LSA (Fire Red Hack)",
    "Pokemon - Ruby Version (V1.1)",
    "Pokemon - Leaf Green Version (V1.1)",
    "Super Mario Advance 4 - Super Mario Bros. 3 (V1.1)",
    "Pokemon Jupiter - 6.04 (Ruby Hack)",
    "Legend Of Zelda, The - The Minish Cap",
    "Pokemon - Sapphire Version (V1.1)",
    "Grand Theft Auto Advance",
    "Super Mario Advance 2 - Super Mario World",
    "Pokemon Black - Special Palace Edition 1 By MB Hacks (Red Hack) Goomba V2.2",
    "Kirby - Nightmare In Dreamland",
    "Dragonball Z - Supersonic Warriors",
    "Classic NES - Super Mario Bros.",
    "Ultimate Spider-Man",
    "Pokemon Mystery Dungeon - Red Rescue Team",
    "Fire Emblem",
    "Kirby & The Amazing Mirror",
    "Mario Kart Super Circuit",
    "Dragonball - Advanced Adventure",
    "Need For Speed - Underground 2",
    "Sonic Advance",
    "Legend Of Zelda, The - A Link To The Past Four Swords",
    "Naruto - Ninja Council 2",
    "Crash Bandicoot - The Huge Adventure",
    "Harvest Moon - Friends Of Mineral Town",
    "Yu-Gi-Oh! - GX Duel Academy",
    "Mario & Luigi - Superstar Saga",
    "Yu-Gi-Oh! - The Sacred Cards",
    "Pokemon - Fire Red Version [a1]",
    "Dragonball Z - The Legacy Of Goku 2",
    "Final Fantasy 6 Advance",
    "Mortal Kombat Advance",
    "Sonic Advance 3",
    "Beyblade G-Revolution",
    "Metal Slug Advance",
    "Metroid - Zero Mission",
    "Fire Emblem - The Sacred Stones",
    "Pokemon Rojo Fuego (S)",
    "Dragonball GT - Transformation",
    "Super Mario Advance",
    "Mother 3 (Eng. Translation 1.1)",
    "Dragonball Z - The Legacy Of Goku",
    "Donkey Kong Country",
    "Golden Sun",
    "Final Fantasy - Tactics Advanced",
    "Castlevania - Aria Of Sorrow"
];



// Function to sort games by popularity
function sortGamesByPopularity(games) {
    return games.sort((a, b) => {
        const aIndex = POPULAR_GAMES.findIndex(title => 
            a.title.toLowerCase().includes(title.toLowerCase()) || 
            title.toLowerCase().includes(a.title.toLowerCase())
        );
        const bIndex = POPULAR_GAMES.findIndex(title => 
            b.title.toLowerCase().includes(title.toLowerCase()) || 
            title.toLowerCase().includes(b.title.toLowerCase())
        );
        
        // If both are popular games, sort by their index in POPULAR_GAMES
        if (aIndex !== -1 && bIndex !== -1) {
            return aIndex - bIndex;
        }
        
        // If only one is popular, put it first
        if (aIndex !== -1) return -1;
        if (bIndex !== -1) return 1;
        
        // If neither is popular, maintain original order
        return 0;
    });
}

// Utility to get unique values for a field
function getUniqueValues(games, field) {
    return [...new Set(games.map(game => game[field]).filter(Boolean))];
}

// Populate filter dropdowns
function populateFilters(games) {
    const platformFilter = document.getElementById('platform-filter');
    const regionFilter = document.getElementById('region-filter');
    // Populate platform
    const platforms = getUniqueValues(games, 'platform');
    platformFilter.innerHTML = `<option value="">${t('all')}</option>` +
        platforms.map(p => `<option value="${p}">${p}</option>`).join('');
    // Populate region
    const regions = getUniqueValues(games, 'region');
    regionFilter.innerHTML = `<option value="">${t('all')}</option>` +
        regions.map(r => `<option value="${r}">${r}</option>`).join('');
}







// Load JSON data from file with retry mechanism
async function loadGames(retryCount = 0, fileName = 'games.json') {
    const maxRetries = 2;
    const retryDelay = 2000; // 2 seconds
    const fallbackFiles = ['games.json', 'gbaroms.json', 'sgame.json']; // Fallback options
    
    try {
        // Show loading message
        updateLoadingMessage(`Loading games... ${retryCount > 0 ? `(Attempt ${retryCount + 1}/${maxRetries + 1})` : ''}`);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // Reduced to 8s timeout
        
        const response = await fetch(fileName, {
            cache: 'no-cache',
            headers: {
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache'
            },
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const text = await response.text();
        if (!text.trim()) {
            throw new Error('Empty response from server');
        }
        
        let games;
        try {
            games = JSON.parse(text);
        } catch (parseError) {
            throw new Error('Invalid JSON format in response');
        }
        
        if (!Array.isArray(games)) {
            throw new Error('Invalid data format: Expected array of games');
        }
        
        const rawValidGames = games.filter(game =>
            game &&
            game.download_link !== null &&
            game.title &&
            game.platform &&
            game.thumbnail
        );

        // BUG_V3_49: khử trùng — bỏ các entry trùng CHÍNH XÁC download_link (cùng 1 file ROM liệt kê 2 lần).
        const seenLinks = new Set();
        const validGames = rawValidGames.filter(game => {
            const key = String(game.download_link || '').trim();
            if (!key) return true;
            if (seenLinks.has(key)) return false;
            seenLinks.add(key);
            return true;
        });

        // BUG_V3_49: game KHÁC NHAU nhưng TRÙNG TÊN (vd "Grand Theft Auto" bản GBC và GBA) → gắn hệ máy
        // vào tiêu đề khi hiển thị để phân biệt. Tính tập tên xuất hiện ở ≥2 hệ máy.
        const titlePlatforms = {};
        validGames.forEach(g => {
            const tkey = String(g.title || '').trim().toLowerCase();
            (titlePlatforms[tkey] = titlePlatforms[tkey] || new Set()).add(String(g.platform || '').trim());
        });
        duplicateTitleKeys = new Set(
            Object.keys(titlePlatforms).filter(k => titlePlatforms[k].size > 1)
        );

        if (validGames.length === 0) {
            throw new Error("No valid games found in the data");
        }
        
        // Success! Hide loading and sort by popularity
        hideLoadingMessage();
        
        // Sort games by popularity
        const sortedGames = sortGamesByPopularity(validGames);
        
        allGames = sortedGames;
        populateFilters(sortedGames);
        applyI18n();
        // Hiện TẤT CẢ ngay từ lần render đầu — game đã tải render kèm badge 'Downloaded', không ẩn.
        filteredGames = sortedGames;
        displayGames(filteredGames);
        applyUrlQuery();
        
        console.log(`✅ Successfully loaded ${validGames.length} games`);
        
        // Show downloaded games count
        const downloadedCount = getDownloadedGamesCount();
        if (downloadedCount > 0) {
            console.log(`📥 You have ${downloadedCount} downloaded game(s) in this session`);
        }
        

        
    } catch (error) {
        console.error(`❌ Error loading games (attempt ${retryCount + 1}):`, error);
        
        // Determine error type for better user feedback
        let errorMessage = error.message;
        if (error.name === 'AbortError') {
            errorMessage = 'Request timed out. Please check your connection and try again.';
        } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
            errorMessage = 'Network error. Please check your internet connection.';
        } else if (error.message.includes('HTTP 404')) {
            errorMessage = 'Games data file not found on server.';
        } else if (error.message.includes('HTTP 500')) {
            errorMessage = 'Server error. Please try again later.';
        } else if (error.message.includes('JSON')) {
            errorMessage = 'Data format error. Please refresh the page.';
        }
        
        if (retryCount < maxRetries) {
            // Retry after delay
            const delayTime = retryDelay;
            updateLoadingMessage(`Loading failed. Retrying in ${delayTime/1000}s... (${retryCount + 1}/${maxRetries})`);
            setTimeout(() => {
                loadGames(retryCount + 1, fileName);
            }, delayTime);
        } else {
            // Try fallback files if we haven't tried them yet
            const currentFileIndex = fallbackFiles.indexOf(fileName);
            const nextFileIndex = currentFileIndex + 1;
            
            if (nextFileIndex < fallbackFiles.length) {
                const nextFile = fallbackFiles[nextFileIndex];
                console.log(`🔄 Trying fallback file: ${nextFile}`);
                updateLoadingMessage(`Trying alternative data source: ${nextFile}...`);
                setTimeout(() => {
                    loadGames(0, nextFile); // Reset retry count for new file
                }, 1500);
            } else {
                // All files exhausted, show final error with better UX
                console.error('All loading attempts failed');
                showErrorMessage(errorMessage);
            }
        }
    }
}

// Helper functions for loading states
function updateLoadingMessage(message) {
    const gameList = document.getElementById('game-list');
    if (gameList) {
        gameList.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; color: var(--color-accent); font-size: 1.2em; padding: 40px;">
                <div class="loading-spinner" style="margin-bottom: 20px;">🎮</div>
                ${message}
            </div>
        `;
    }
}

function hideLoadingMessage() {
    // Loading will be replaced by actual games, so no need to explicitly hide
}

function showErrorMessage(errorMessage) {
    const gameList = document.getElementById('game-list');
    if (gameList) {
        gameList.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px;">
                <div style="color: #ff4444; font-size: 1.2em; margin-bottom: 20px;">
                    ❌ Error Loading Games
                </div>
                <div style="color: var(--color-text); margin-bottom: 20px; font-size: 0.9em;">
                    ${errorMessage}
                </div>
                <div style="margin-bottom: 20px; font-size: 0.8em; color: var(--color-accent); opacity: 0.8;">
                    💡 Try refreshing the page or check your internet connection
                </div>
                <button onclick="retryLoadGames()" class="retry-btn">
                    🔄 Retry Loading
                </button>
            </div>
        `;
    }
}

// Global retry function
function retryLoadGames() {
    console.log('🔄 User initiated retry...');
    loadGames(0); // Reset retry count
}

// Reload page function
function reloadPage() {
    console.log('🔄 Reloading page...');
    window.location.reload();
}

function renderPagination(totalGames, currentPage) {
    const pagination = document.getElementById('pagination');
    const totalPages = Math.ceil(totalGames / GAMES_PER_PAGE);
    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }
    let html = '';
    html += `<button class="pagination-btn" onclick="goToPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>&laquo;</button>`;
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 2) {
            html += `<button class="pagination-btn${i === currentPage ? ' active' : ''}" onclick="goToPage(${i})">${i}</button>`;
        } else if (i === currentPage - 3 || i === currentPage + 3) {
            html += '<span style="color:#bdb6c5;">...</span>';
        }
    }
    html += `<button class="pagination-btn" onclick="goToPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>&raquo;</button>`;
    pagination.innerHTML = html;
}

function goToPage(page) {
    const totalPages = Math.ceil(filteredGames.length / GAMES_PER_PAGE);
    if (page < 1 || page > totalPages) return;
    currentPage = page;
    displayGames(filteredGames);
    renderPagination(filteredGames.length, currentPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Check if a game is popular
function isPopularGame(gameTitle) {
    return POPULAR_GAMES.some(title => 
        gameTitle.toLowerCase().includes(title.toLowerCase()) || 
        title.toLowerCase().includes(gameTitle.toLowerCase())
    );
}

// Display games in a responsive grid
function displayGames(games) {
    const gameList = document.getElementById('game-list');
    gameList.innerHTML = '';
    // Nạp lại map card cho lần render này (tránh giữ DOM cũ của trang trước).
    for (const k in cardsByGameId) delete cardsByGameId[k];
    if (games.length === 0) {
        gameList.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: #f357a8; font-size: 1.2em;">${t('nogames')}</div>`;
        document.getElementById('pagination').innerHTML = '';
        return;
    }
    const start = (currentPage - 1) * GAMES_PER_PAGE;
    const end = start + GAMES_PER_PAGE;
    const pageGames = games.slice(start, end);
    pageGames.forEach(game => {
        const gameItem = document.createElement('div');
        gameItem.classList.add('game');
        if (isListView) gameItem.classList.add('list-item');
        
        // Check if game is downloaded
        const isDownloaded = isGameDownloaded(game);
        const downloadedClass = isDownloaded ? 'downloaded' : '';
        const downloadText = isDownloaded ? t('downloaded') : t('download');

        const popularBadge = isPopularGame(game.title) ? `<div class="popular-badge">🔥 ${t('popular')}</div>` : '';
        const downloadedBadge = isDownloaded ? `<div class="downloaded-badge">${t('downloaded')}</div>` : '';

        // V133-05: tiêu đề thẻ = tên file ROM (khớp file tải + Home), thay hậu tố hệ máy của V3_49
        // — tên ROM vốn đã phân biệt các bản trùng tên (vd "Grand Theft Auto (USA)" vs "... (GB Compatible)").
        const displayTitle = escapeHtml(romDisplayName(game));
        
        gameItem.innerHTML = isListView ? `
            <div class="game-image-container">
                <img src="${game.thumbnail}" alt="${game.title}" loading="lazy" decoding="async">
                <div class="platform-badge">${platAbbr(game.platform)}</div>
                ${popularBadge}
                ${downloadedBadge}
            </div>
            <div class="game-info">
                <h3>${displayTitle}</h3>
                <a href="${game.download_link}" class="download-btn ${downloadedClass}" target="_blank" data-game-id="${game.download_link || game.title}">
                    <span class="download-spinner"></span>
                    <span class="download-text">${downloadText}</span>
                </a>
            </div>
        ` : `
            <div class="game-image-container">
                <img src="${game.thumbnail}" alt="${game.title}" loading="lazy" decoding="async">
                <div class="platform-badge">${platAbbr(game.platform)}</div>
                ${popularBadge}
                ${downloadedBadge}
            </div>
            <div class="game-info">
                <h3>${displayTitle}</h3>
                <a href="${game.download_link}" class="download-btn ${downloadedClass}" target="_blank" data-game-id="${game.download_link || game.title}">
                    <span class="download-spinner"></span>
                    <span class="download-text">${downloadText}</span>
                </a>
            </div>
        `;
        setTimeout(() => {
            const btn = gameItem.querySelector('.download-btn');
            // Đăng ký card theo id để app báo lại khi tải THÀNH CÔNG THẬT (window.__afMarkDownloaded).
            const gameId = game.download_link || game.title;
            cardsByGameId[gameId] = { game: game, gameItem: gameItem, btn: btn };
            btn.addEventListener('click', function(e) {
                // KHÔNG đánh dấu 'Downloaded' lúc bấm — bấm ≠ tải xong.
                // Trong APP: chặn điều hướng (để webview tự mở link .zip thì bấm nhiều nhanh sẽ
                // bị NUỐT, chỉ còn cái cuối) → đẩy TỪNG game qua cầu nối vào hàng đợi tải dần.
                // App gọi __afMarkDownloaded(gameId) khi tải xong & hợp lệ.
                if (window.AndroidDownloader && typeof AndroidDownloader.enqueueDownload === 'function' && game.download_link) {
                    e.preventDefault();
                    try {
                        // Gửi kèm thumbnail để app lưu & hiển thị bìa thật trong My Games.
                        // Thử bản 3 tham số (app mới); app cũ chỉ có 2 tham số ⇒ fallback.
                        try {
                            AndroidDownloader.enqueueDownload(gameId, game.download_link, game.thumbnail || '');
                        } catch (e3) {
                            AndroidDownloader.enqueueDownload(gameId, game.download_link);
                        }
                    } catch (err) { console.error(err); }
                }
                // Phản hồi bấm tức thì (loading + ripple). Browser ngoài: link vẫn mở bình thường.
                btn.classList.add('loading');
                setTimeout(() => { btn.classList.remove('loading'); }, 2000);

                const ripple = document.createElement('span');
                ripple.className = 'ripple';
                const rect = btn.getBoundingClientRect();
                ripple.style.left = (e.clientX - rect.left) + 'px';
                ripple.style.top = (e.clientY - rect.top) + 'px';
                btn.appendChild(ripple);
                setTimeout(() => ripple.remove(), 600);
            });
        }, 0);
        gameList.appendChild(gameItem);
    });
    renderPagination(games.length, currentPage);
}

// Main filter function
function filterGames() {
    const searchQuery = document.getElementById('search-input').value.toLowerCase();
    const platform = document.getElementById('platform-filter').value;
    const region = document.getElementById('region-filter').value;
    
    let filtered = allGames.filter(game => {
        const matchesSearch =
            game.title.toLowerCase().includes(searchQuery) ||
            romDisplayName(game).toLowerCase().includes(searchQuery) ||
            game.platform.toLowerCase().includes(searchQuery);
        const matchesPlatform = !platform || game.platform === platform;
        const matchesRegion = !region || game.region === region;
        // KHÔNG ẩn game đã tải — hiện trong danh sách kèm badge 'Downloaded' (displayGames tự render).
        return matchesSearch && matchesPlatform && matchesRegion;
    });

    // Sort filtered results by popularity
    filteredGames = sortGamesByPopularity(filtered);
    
    currentPage = 1;
    displayGames(filteredGames);
    renderPagination(filteredGames.length, currentPage);
}

// Search function (delegates to filter)
function searchGames() {
    // U1b: gõ tay ⇒ ẩn hộp gợi ý, hiện kết quả lọc.
    var dd = document.getElementById('af-suggest'); if (dd) dd.style.display = 'none';
    filterGames();
}

// Nhận keyword từ APP qua ?q= (header chung của app truyền sang) + ẩn ô search riêng của web
// khi chạy trong app (AndroidDownloader tồn tại) để dồn không gian cho danh sách game.
function applyUrlQuery() {
    try {
        const inApp = !!(window.AndroidDownloader && typeof AndroidDownloader.enqueueDownload === 'function');
        const params = new URLSearchParams(location.search || '');
        const q = params.get('q');
        if (inApp) {
            const bar = document.querySelector('.search-bar');
            if (bar) bar.style.display = 'none';
        }
        if (q !== null && q !== undefined) {
            const input = document.getElementById('search-input');
            if (input) input.value = q;
            filterGames();
        }
        // U1b: dựng icon-nháy + dropdown gợi ý (no-op nếu cờ chưa bật).
        if (typeof afApplySearchHint === 'function') afApplySearchHint();
    } catch (e) { console.error('applyUrlQuery', e); }
}

// ===================== U1b — Search hint: icon nháy + dropdown gợi ý =====================
// Bật khi app truyền window.__afSearchHint = true (từ cờ RC on_dl_search_hint). Danh sách gợi
// ý mặc định ở ĐÂY (web) ⇒ đổi lúc nào cũng được, không nâng version; app có thể đè qua
// window.__afSearchSuggest (từ RC dl_search_suggestions). Đo: gọi cầu AndroidDownloader.track.
var AF_DEFAULT_SUGGESTIONS = ["Pokemon", "Mario", "Zelda", "Sonic", "GTA", "Dragon Ball"];
var AF_SUGGEST_LABEL = {
    en: "Popular searches", vi: "Gợi ý tìm kiếm", es: "Búsquedas populares", pt: "Buscas populares",
    fr: "Recherches populaires", de: "Beliebte Suchen", ru: "Популярные запросы", hi: "लोकप्रिय खोजें",
    id: "Pencarian populer", th: "การค้นหายอดนิยม", zh: "热门搜索", "zh-tw": "熱門搜尋",
    ja: "人気の検索", ko: "인기 검색"
};
var __afHint = { enabled: false, wired: false, seen: false };

function afSuggestLabel() { try { return AF_SUGGEST_LABEL[LANG] || AF_SUGGEST_LABEL.en; } catch (e) { return "Popular searches"; } }

function afGetSuggestions() {
    try {
        if (Array.isArray(window.__afSearchSuggest) && window.__afSearchSuggest.length) {
            return window.__afSearchSuggest.filter(function (s) { return typeof s === 'string' && s.trim(); });
        }
    } catch (e) { }
    return AF_DEFAULT_SUGGESTIONS;
}

// Cầu đo: gọi về app nếu có AndroidDownloader.track; ngoài app (browser) thì no-op.
function afTrack(name, params) {
    try {
        if (window.AndroidDownloader && typeof AndroidDownloader.track === 'function') {
            if (params) AndroidDownloader.track(name, JSON.stringify(params));
            else AndroidDownloader.track(name);
        }
    } catch (e) { }
}

function afRenderSuggest() {
    var dd = document.getElementById('af-suggest');
    if (!dd) return;
    var list = afGetSuggestions();
    var html = '<div class="af-suggest-h"></div>';
    dd.innerHTML = html;
    dd.querySelector('.af-suggest-h').textContent = afSuggestLabel();
    list.forEach(function (kw, i) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'af-suggest-it' + (i < 3 ? ' hot' : '');
        var ic = document.createElement('span'); ic.className = 'af-ic';
        var tx = document.createElement('span'); tx.className = 'af-kw'; tx.textContent = kw;
        var ar = document.createElement('span'); ar.className = 'af-arr';
        btn.appendChild(ic); btn.appendChild(tx); btn.appendChild(ar);
        // mousedown/touchstart preventDefault ⇒ không mất focus trước khi click xử lý.
        btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
        btn.addEventListener('click', function () { afPickSuggest(kw); });
        dd.appendChild(btn);
    });
}

function afUpdateBlink() {
    var ping = document.getElementById('af-search-ping');
    if (!ping) return;
    ping.style.display = (__afHint.enabled && !__afHint.seen) ? 'block' : 'none';
}

function afShowDropdown(show) {
    var dd = document.getElementById('af-suggest');
    if (dd) dd.style.display = show ? 'block' : 'none';
}

function afOnSearchFocus() {
    if (!__afHint.enabled) return;
    if (!__afHint.seen) {
        __afHint.seen = true;
        try { localStorage.setItem('af_search_hint_seen', '1'); } catch (e) { }
        afUpdateBlink();
    }
    afTrack('search_focus', { source: 'download' });
    var input = document.getElementById('search-input');
    if (input && !input.value) afShowDropdown(true);
}

function afOnSearchBlur() {
    // trễ để kịp xử lý click chọn gợi ý rồi mới ẩn.
    setTimeout(function () { afShowDropdown(false); }, 150);
}

function afPickSuggest(kw) {
    var input = document.getElementById('search-input');
    if (input) input.value = kw;
    afShowDropdown(false);
    afTrack('search_focus', { source: 'suggest', kw: kw });
    filterGames();
}

// Dựng/ cập nhật hint. Gọi được nhiều lần (app gọi lại sau khi inject cờ) — idempotent.
function afApplySearchHint() {
    try {
        __afHint.enabled = (window.__afSearchHint === true);
        var bar = document.querySelector('.search-bar');
        var input = document.getElementById('search-input');
        if (!bar || !input) return;
        try { __afHint.seen = localStorage.getItem('af_search_hint_seen') === '1'; } catch (e) { }

        // Tạo hộp gợi ý (chèn giữa ô search và 2 filter) một lần.
        var dd = document.getElementById('af-suggest');
        if (!dd) {
            dd = document.createElement('div');
            dd.id = 'af-suggest'; dd.className = 'af-suggest'; dd.style.display = 'none';
            bar.parentNode.insertBefore(dd, bar.nextSibling);
        }
        // Tạo vòng sáng nháy một lần.
        var ping = document.getElementById('af-search-ping');
        if (!ping) {
            ping = document.createElement('span');
            ping.id = 'af-search-ping'; ping.className = 'af-search-ping'; ping.style.display = 'none';
            bar.appendChild(ping);
        }

        if (!__afHint.wired) {
            __afHint.wired = true;
            input.addEventListener('focus', afOnSearchFocus);
            input.addEventListener('blur', afOnSearchBlur);
        }

        if (__afHint.enabled) {
            afRenderSuggest();
            afUpdateBlink();
        } else {
            afShowDropdown(false);
            if (ping) ping.style.display = 'none';
        }
    } catch (e) { console.error('afApplySearchHint', e); }
}
// App gọi lại sau khi inject window.__afSearchHint ở onPageFinished.
window.__afApplySearchHint = afApplySearchHint;

function toggleView() {
    isListView = !isListView;
    const grid = document.getElementById('game-list');
    const btn = document.getElementById('toggle-view-btn');
    const iconGrid = btn.querySelector('.icon-grid');
    const iconList = btn.querySelector('.icon-list');
    if (isListView) {
        grid.classList.add('list-view');
        btn.classList.add('active');
        iconGrid.style.display = 'none';
        iconList.style.display = 'inline';
    } else {
        grid.classList.remove('list-view');
        btn.classList.remove('active');
        iconGrid.style.display = 'inline';
        iconList.style.display = 'none';
    }
    displayGames(filteredGames);
}

// Removed theme toggle - using default dark theme

document.addEventListener('DOMContentLoaded', function() {
    // Loading overlay with improved mobile handling
    const overlay = document.getElementById('loading-overlay');
    let overlayHidden = false;
    
    function hideOverlay() {
        if (!overlayHidden && overlay) {
            overlayHidden = true;
            overlay.classList.add('hide');
            // Force hide after transition
            setTimeout(() => {
                if (overlay) {
                    overlay.style.display = 'none';
                    overlay.style.visibility = 'hidden';
                }
            }, 400);
        }
    }
    
    // Hide overlay when page is fully loaded
    window.addEventListener('load', function() {
        setTimeout(hideOverlay, 200);
    });
    
    // Fallback hide after 2 seconds
    setTimeout(hideOverlay, 2000);
    
    // Add timeout to show reload button if loading takes too long
    setTimeout(() => {
        if (!overlayHidden && overlay) {
            const loadingText = overlay.querySelector('.loading-text');
            if (loadingText) {
                loadingText.textContent = 'Loading is taking longer than expected...';
            }
        }
    }, 6000); // Show warning after 6 seconds
    
    // Force hide overlay if still visible after 10 seconds
    setTimeout(() => {
        if (!overlayHidden) {
            hideOverlay();
        }
    }, 10000);
});

// Enhanced initialization with network detection
function initializeApp() {
    // Dịch UI ngay (placeholder/nhãn/nút/loading) trước khi tải game.
    applyI18n();
    // Check if we're online
    if (!navigator.onLine) {
        showErrorMessage('No internet connection. Please check your network and try again.');
        return;
    }
    
    // Load the games data with a safety timeout
    loadGames();
    
    // Safety fallback - if loading takes too long, show error
    setTimeout(() => {
        const gameList = document.getElementById('game-list');
        if (gameList && gameList.innerHTML.includes('Loading games')) {
            console.error('Loading timeout - showing error after 10 seconds');
            showErrorMessage('Loading is taking too long. Please refresh the page or check your connection.');
        }
    }, 10000); // Reduced to 10 second safety timeout
    
    // Force hide loading overlay after 12 seconds as ultimate fallback
    setTimeout(() => {
        const overlay = document.getElementById('loading-overlay');
        if (overlay && !overlay.classList.contains('hide')) {
            overlay.classList.add('hide');
            setTimeout(() => {
                if (overlay) {
                    overlay.style.display = 'none';
                    overlay.style.visibility = 'hidden';
                }
            }, 400);
        }
    }, 12000);
}

// Add online/offline event listeners
window.addEventListener('online', function() {
    console.log('🌐 Connection restored');
    if (document.getElementById('game-list').innerHTML.includes('No internet connection')) {
        loadGames();
    }
});

window.addEventListener('offline', function() {
    console.log('📡 Connection lost');
    showErrorMessage('Connection lost. Please check your internet connection.');
});



// Initialize app
initializeApp();
