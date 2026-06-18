document.addEventListener('DOMContentLoaded', () => {
    // State management
    let releaseNotes = [];
    let currentFilter = 'all';
    let searchQuery = '';
    let isMultiSelectMode = false;
    let selectedNoteIds = new Set();
    let lastSyncTime = null;

    // DOM Elements
    const notesContainer = document.getElementById('notes-container');
    const refreshBtn = document.getElementById('refresh-btn');
    const searchInput = document.getElementById('search-input');
    const filterPills = document.querySelectorAll('.filter-pills .pill');
    const notesCount = document.getElementById('notes-count');
    const syncStatus = document.getElementById('sync-status');
    const lastSyncText = document.getElementById('last-sync');
    
    let currentlyFilteredNotes = [];

    // Export CSV elements
    const exportCsvBtn = document.getElementById('export-csv-btn');

    // Multi-select elements
    const multiSelectToggle = document.getElementById('multi-select-toggle');
    const tweetSelectedBtn = document.getElementById('tweet-selected-btn');
    const selectCountSpan = document.getElementById('select-count');
    
    // Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCounter = document.getElementById('char-counter');
    const charProgressBar = document.getElementById('char-progress-bar');
    const charWarning = document.getElementById('char-warning');
    const copyDraftBtn = document.getElementById('copy-draft-btn');
    const sendTweetBtn = document.getElementById('send-tweet-btn');
    const closeModalBtn = document.getElementById('close-modal-btn');
    
    // Toast Notification
    const toast = document.getElementById('toast');

    // Init
    fetchNotes(false);

    // Event Listeners
    refreshBtn.addEventListener('click', () => fetchNotes(true));
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        renderNotes();
    });

    filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            currentFilter = pill.getAttribute('data-type');
            renderNotes();
        });
    });

    exportCsvBtn.addEventListener('click', exportToCSV);
    multiSelectToggle.addEventListener('click', toggleMultiSelectMode);
    tweetSelectedBtn.addEventListener('click', openMultiTweetModal);
    
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });

    tweetTextarea.addEventListener('input', updateCharCount);
    copyDraftBtn.addEventListener('click', copyTweetDraft);
    sendTweetBtn.addEventListener('click', postToTwitter);

    // Toast function
    function showToast(message, type = 'info') {
        toast.className = `toast ${type}`;
        toast.textContent = message;
        
        // Add a small icon to toast based on type
        const icon = document.createElement('span');
        icon.style.marginRight = '8px';
        if (type === 'success') icon.textContent = '✓';
        else if (type === 'error') icon.textContent = '⚠';
        else icon.textContent = 'ℹ';
        toast.insertBefore(icon, toast.firstChild);

        toast.classList.remove('hidden');
        
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 3000);
    }

    // Fetch Release Notes
    async function fetchNotes(forceRefresh = false) {
        setLoadingState(true);
        try {
            const url = `/api/notes${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            const data = await response.json();

            if (data.success) {
                releaseNotes = data.notes;
                lastSyncTime = new Date();
                updateSyncStatus(data.cached);
                renderNotes();
                showToast(forceRefresh ? "Fetched latest release notes!" : "Release notes loaded.", "success");
            } else {
                showToast(`Failed to parse feed: ${data.error}`, "error");
                // If we got cached notes on error, render them anyway
                if (data.notes && data.notes.length > 0) {
                    releaseNotes = data.notes;
                    renderNotes();
                }
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showToast("Server connection error. Please try again.", "error");
        } finally {
            setLoadingState(false);
        }
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            refreshBtn.classList.add('loading');
            refreshBtn.disabled = true;
            syncStatus.textContent = "Syncing...";
            syncStatus.previousElementSibling.className = "status-dot animating";
            
            // Show skeleton cards if we don't have notes yet
            if (releaseNotes.length === 0) {
                notesContainer.innerHTML = `
                    <div class="skeleton-card"></div>
                    <div class="skeleton-card"></div>
                    <div class="skeleton-card"></div>
                `;
            }
        } else {
            refreshBtn.classList.remove('loading');
            refreshBtn.disabled = false;
        }
    }

    function updateSyncStatus(isCached) {
        syncStatus.textContent = isCached ? "Cached" : "Connected";
        syncStatus.previousElementSibling.className = "status-dot green";
        
        if (lastSyncTime) {
            const timeStr = lastSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            lastSyncText.textContent = `Last sync: Today at ${timeStr}`;
        }
    }

    // Render Notes Feed
    function renderNotes() {
        // Filter notes
        const filteredNotes = releaseNotes.filter(note => {
            const matchesType = currentFilter === 'all' || note.type === currentFilter;
            const matchesSearch = note.date.toLowerCase().includes(searchQuery) ||
                                  note.type.toLowerCase().includes(searchQuery) ||
                                  note.content_text.toLowerCase().includes(searchQuery);
            return matchesType && matchesSearch;
        });

        currentlyFilteredNotes = filteredNotes;
        notesCount.textContent = filteredNotes.length;

        if (filteredNotes.length === 0) {
            notesContainer.innerHTML = `
                <div class="note-card" style="align-items: center; justify-content: center; padding: 3rem; text-align: center;">
                    <svg viewBox="0 0 24 24" width="48" height="48" style="color: var(--text-muted); margin-bottom: 1rem;">
                        <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
                    </svg>
                    <p style="font-weight: 500; font-size: 1.1rem; margin-bottom: 0.5rem;">No updates found</p>
                    <p style="color: var(--text-secondary); font-size: 0.9rem;">Try adjusting your filters or search keywords.</p>
                </div>
            `;
            return;
        }

        notesContainer.innerHTML = '';
        
        filteredNotes.forEach(note => {
            const card = document.createElement('div');
            card.className = `note-card ${isMultiSelectMode ? 'selectable' : ''} ${selectedNoteIds.has(note.id) ? 'selected' : ''}`;
            card.dataset.id = note.id;

            // Meta Panel (Date & Badge)
            const cardMeta = document.createElement('div');
            cardMeta.className = 'card-meta';

            const metaLeft = document.createElement('div');
            metaLeft.className = 'meta-left';

            // Checkbox for multi-select
            if (isMultiSelectMode) {
                const checkbox = document.createElement('div');
                checkbox.className = 'select-checkbox';
                checkbox.innerHTML = `
                    <svg viewBox="0 0 24 24" width="12" height="12">
                        <path fill="currentColor" d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                    </svg>
                `;
                metaLeft.appendChild(checkbox);
            }

            const dateBadge = document.createElement('div');
            dateBadge.className = 'date-badge';
            dateBadge.innerHTML = `
                <svg viewBox="0 0 24 24" width="14" height="14" style="opacity: 0.7;">
                    <path fill="currentColor" d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z"/>
                </svg>
                <span>${note.date}</span>
            `;
            metaLeft.appendChild(dateBadge);

            const badge = document.createElement('span');
            badge.className = `badge ${note.type}`;
            badge.textContent = note.type;

            cardMeta.appendChild(metaLeft);
            cardMeta.appendChild(badge);

            // Card Content (HTML format to support links)
            const content = document.createElement('div');
            content.className = 'card-content';
            content.innerHTML = note.content_html;

            // Card Actions
            const actions = document.createElement('div');
            actions.className = 'card-actions';

            const copyBtn = document.createElement('button');
            copyBtn.className = 'btn btn-secondary btn-sm';
            copyBtn.style.marginRight = 'auto'; // align copy to left and tweet to right
            copyBtn.innerHTML = `
                <svg viewBox="0 0 24 24" width="14" height="14">
                    <path fill="currentColor" d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                </svg>
                <span>Copy</span>
            `;
            copyBtn.addEventListener('click', async (e) => {
                e.stopPropagation();
                try {
                    await navigator.clipboard.writeText(note.content_text);
                    showToast("Note content copied to clipboard!", "success");
                } catch (err) {
                    console.error('Failed to copy text:', err);
                    const el = document.createElement('textarea');
                    el.value = note.content_text;
                    document.body.appendChild(el);
                    el.select();
                    document.execCommand('copy');
                    document.body.removeChild(el);
                    showToast("Note content copied (fallback)!", "success");
                }
            });

            const tweetBtn = document.createElement('button');
            tweetBtn.className = 'btn btn-twitter btn-sm';
            tweetBtn.innerHTML = `
                <svg viewBox="0 0 24 24" width="14" height="14">
                    <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                <span>Tweet Update</span>
            `;

            // Click behavior for card
            if (isMultiSelectMode) {
                card.addEventListener('click', (e) => {
                    if (e.target.tagName !== 'A' && e.target.closest('a') === null) {
                        e.preventDefault();
                        toggleNoteSelection(note.id);
                    }
                });
            } else {
                tweetBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openSingleTweetModal(note);
                });
            }

            actions.appendChild(copyBtn);
            actions.appendChild(tweetBtn);

            card.appendChild(cardMeta);
            card.appendChild(content);
            
            // Only add actions if not in multi-select mode to prevent misclicks
            if (!isMultiSelectMode) {
                card.appendChild(actions);
            }

            notesContainer.appendChild(card);
        });
    }

    // Toggle Multi-Select Mode
    function toggleMultiSelectMode() {
        isMultiSelectMode = !isMultiSelectMode;
        selectedNoteIds.clear();
        
        if (isMultiSelectMode) {
            multiSelectToggle.classList.add('active');
            multiSelectToggle.querySelector('span').textContent = 'Cancel Multi-Select';
            tweetSelectedBtn.classList.remove('hidden');
            updateSelectCount();
        } else {
            multiSelectToggle.classList.remove('active');
            multiSelectToggle.querySelector('span').textContent = 'Tweet Multi-Select';
            tweetSelectedBtn.classList.add('hidden');
        }
        
        renderNotes();
    }

    function toggleNoteSelection(noteId) {
        if (selectedNoteIds.has(noteId)) {
            selectedNoteIds.delete(noteId);
        } else {
            selectedNoteIds.add(noteId);
        }
        updateSelectCount();
        
        // Toggle card class directly for immediate visual feedback
        const card = notesContainer.querySelector(`.note-card[data-id="${noteId}"]`);
        if (card) {
            card.classList.toggle('selected');
        }
    }

    function updateSelectCount() {
        const count = selectedNoteIds.size;
        selectCountSpan.textContent = count;
        if (count > 0) {
            tweetSelectedBtn.disabled = false;
            tweetSelectedBtn.style.opacity = '1';
        } else {
            tweetSelectedBtn.disabled = true;
            tweetSelectedBtn.style.opacity = '0.5';
        }
    }

    // Open Single Tweet Modal
    function openSingleTweetModal(note) {
        const typePrefix = note.type === 'Update' ? '' : `[${note.type}] `;
        const cleanContent = cleanTextForTweet(note.content_text);
        const linkStr = note.link ? `\n\nLink: ${note.link}` : '';
        const draftText = `📢 BigQuery Release Note (${note.date}):\n${typePrefix}${cleanContent}${linkStr} #BigQuery #GoogleCloud`;
        
        tweetTextarea.value = draftText;
        updateCharCount();
        tweetModal.classList.remove('hidden');
    }

    // Open Multi-Select Tweet Modal
    function openMultiTweetModal() {
        if (selectedNoteIds.size === 0) return;
        
        const selectedNotes = releaseNotes.filter(n => selectedNoteIds.has(n.id));
        let draftText = `🚀 BigQuery Updates Summary (${selectedNotes[0].date}):\n\n`;
        
        selectedNotes.forEach(note => {
            const shortText = note.content_text.length > 80 ? note.content_text.substring(0, 77) + '...' : note.content_text;
            draftText += `• [${note.type}] ${shortText}\n`;
        });
        
        draftText += `\nRead details: https://docs.cloud.google.com/bigquery/docs/release-notes #BigQuery`;
        
        tweetTextarea.value = draftText;
        updateCharCount();
        tweetModal.classList.remove('hidden');
    }

    function closeTweetModal() {
        tweetModal.classList.add('hidden');
    }

    // Utility: Clean text for Tweeting
    function cleanTextForTweet(text) {
        // Remove code tags, double spaces, and format nicely
        return text
            .replace(/&middot;/g, '•')
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/\s+/g, ' ')
            .trim();
    }

    // Character counting logic
    function updateCharCount() {
        const text = tweetTextarea.value;
        const length = text.length;
        charCounter.textContent = `${length} / 280`;

        // Progress bar width
        const percent = Math.min((length / 280) * 100, 100);
        charProgressBar.style.width = `${percent}%`;

        // Style updates based on length limits
        if (length <= 240) {
            charProgressBar.className = "progress-bar";
            charCounter.className = "";
            charWarning.classList.add('hidden');
        } else if (length <= 280) {
            charProgressBar.className = "progress-bar warning";
            charCounter.className = "";
            charWarning.classList.add('hidden');
        } else {
            charProgressBar.className = "progress-bar danger";
            charCounter.className = "danger";
            charWarning.classList.remove('hidden');
        }
    }

    // Copy Draft to Clipboard
    async function copyTweetDraft() {
        const text = tweetTextarea.value;
        try {
            await navigator.clipboard.writeText(text);
            showToast("Draft copied to clipboard!", "success");
        } catch (err) {
            console.error('Failed to copy text:', err);
            // Fallback for older browsers
            tweetTextarea.select();
            document.execCommand('copy');
            showToast("Draft copied to clipboard (fallback)!", "success");
        }
    }

    // Open X/Twitter Intent
    function postToTwitter() {
        const text = tweetTextarea.value;
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        closeTweetModal();
        showToast("Opened X / Twitter Composer", "info");
    }

    // Export to CSV
    function exportToCSV() {
        if (currentlyFilteredNotes.length === 0) {
            showToast("No notes to export!", "error");
            return;
        }

        const headers = ["Date", "Type", "Content", "Link"];
        const rows = currentlyFilteredNotes.map(note => [
            note.date,
            note.type,
            note.content_text,
            note.link
        ]);

        const csvRows = [headers.join(",")];
        rows.forEach(row => {
            const escapedRow = row.map(val => {
                const stringVal = String(val);
                return `"${stringVal.replace(/"/g, '""')}"`;
            });
            csvRows.push(escapedRow.join(","));
        });

        const csvContent = csvRows.join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `bigquery_release_notes_${new Date().toISOString().slice(0,10)}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`Exported ${currentlyFilteredNotes.length} notes to CSV!`, "success");
    }
});
