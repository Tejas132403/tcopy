// script.js

// UI Elements
const viewWriter = document.getElementById('view-writer');
const viewReader = document.getElementById('view-reader');
const navWriter = document.getElementById('nav-writer');
const navReader = document.getElementById('nav-reader');

const formShare = document.getElementById('form-share');
const btnShare = document.getElementById('btn-share');
const fileInput = document.getElementById('file-input');
const fileLabel = document.getElementById('file-label');
const fileNameDisplay = document.getElementById('file-name');
const textContent = document.getElementById('text-content');
const shareError = document.getElementById('share-error');
const shareSuccessBox = document.getElementById('share-success');
const displayShareCode = document.getElementById('display-share-code');

const formLoad = document.getElementById('form-load');
const btnLoad = document.getElementById('btn-load');
const loadCode = document.getElementById('load-code');
const loadError = document.getElementById('load-error');
const loadedContentArea = document.getElementById('loaded-content-area');

// View Switcher logic
function switchView(view) {
    if (view === 'writer') {
        viewWriter.classList.add('active');
        viewReader.classList.remove('active');
        navWriter.classList.add('active');
        navReader.classList.remove('active');
    } else {
        viewReader.classList.add('active');
        viewWriter.classList.remove('active');
        navReader.classList.add('active');
        navWriter.classList.remove('active');
    }
}

// File input handler for UI display
fileInput.addEventListener('change', function (e) {
    if (this.files && this.files.length > 0) {
        fileNameDisplay.textContent = `Selected: ${this.files[0].name}`;
    } else {
        fileNameDisplay.textContent = '';
    }
});

// Share form handler
formShare.addEventListener('submit', async (e) => {
    e.preventDefault();

    const content = textContent.value;
    const file = fileInput.files[0];

    if (!content && !file) {
        shareError.textContent = "Please provide text or a file.";
        return;
    }

    shareError.textContent = '';
    shareSuccessBox.style.display = 'none';
    btnShare.innerHTML = '<span class="spinner"></span> Sharing...';
    btnShare.disabled = true;

    try {
        const formData = new FormData();
        formData.append('action', 'create_share');
        if (content) formData.append('content', content);
        if (file) formData.append('file', file);

        const response = await fetch('api.php', {
            method: 'POST',
            body: formData,
            credentials: 'same-origin'
        });

        const responseText = await response.text();
        let result;
        try {
            result = JSON.parse(responseText);
        } catch (e) {
            console.error("Invalid response from server:", responseText);
            if (responseText.includes('InfinityFree') || responseText.includes('<html>')) {
                throw new Error("Hosting security check or error page blocked the request. Please check console for details.");
            }
            throw new Error("Server returned an invalid response. Error preview: " + responseText.substring(0, 100));
        }

        if (!response.ok || result.error) {
            throw new Error(result.error || 'Failed to share content');
        }

        // Success
        displayShareCode.textContent = result.code;
        shareSuccessBox.style.display = 'flex';

        // Reset form
        textContent.value = '';
        fileInput.value = '';
        fileNameDisplay.textContent = '';

    } catch (error) {
        console.error(error);
        shareError.textContent = error.message;
    } finally {
        btnShare.innerHTML = 'Share';
        btnShare.disabled = false;
    }
});

// Allow pressing Enter in the input to submit the form explicitly
loadCode.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        formLoad.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
});

// Load form handler
formLoad.addEventListener('submit', async (e) => {
    e.preventDefault();

    const code = loadCode.value;

    loadError.textContent = '';
    loadedContentArea.innerHTML = '';
    loadedContentArea.style.display = 'none';
    btnLoad.innerHTML = '<span class="spinner"></span>';
    btnLoad.disabled = true;

    try {
        const formData = new FormData();
        formData.append('action', 'get_share');
        formData.append('code', code);

        const response = await fetch('api.php', {
            method: 'POST',
            body: formData,
            credentials: 'same-origin'
        });

        const responseText = await response.text();
        let result;
        try {
            result = JSON.parse(responseText);
        } catch (e) {
            console.error("Invalid response from server:", responseText);
            if (responseText.includes('InfinityFree') || responseText.includes('<html>')) {
                throw new Error("Hosting security check or error page blocked the request. Please check console for details.");
            }
            throw new Error("Server returned an invalid response. Error preview: " + responseText.substring(0, 100));
        }

        if (!response.ok || result.error) {
            throw new Error(result.error || 'Failed to load content');
        }

        const data = result.data;
        RenderLoadedData(data);

    } catch (error) {
        console.error(error);
        loadError.textContent = error.message;
    } finally {
        btnLoad.innerHTML = 'Load';
        btnLoad.disabled = false;
    }
});

function RenderLoadedData(data) {
    let html = '';

    if (data.type === 'text') {
        html = `
            <textarea readonly id="loaded-text-content" style="flex: 1; min-height: 300px; width: 100%; resize: none; border: 1px solid #ddd; border-radius: 8px; padding: 1rem; box-sizing: border-box; background: #f9f9f9;"></textarea>
        `;
    } else {
        const isImage = data.file_url && data.file_url.match(/\.(jpeg|jpg|gif|png|webp|bmp|svg)$/i);
        const imgTag = isImage ? `<img src="${data.file_url}" style="max-width: 100%; max-height: 400px; border-radius: 8px; margin-bottom: 1rem; box-shadow: 0 4px 6px rgba(0,0,0,0.1);" alt="Shared Image"/>` : '';

        html = `
            <div style="text-align: center; background: white; padding: 2rem; border-radius: 8px; border: 1px solid #ddd; flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                ${imgTag}
                <h3>File Shared</h3>
                <a href="${data.file_url}" target="_blank" rel="noreferrer" class="download-btn">
                    Download / ${isImage ? 'View Full Image' : 'View File'}
                </a>
                <p style="margin-top: 1rem; font-size: 0.8rem; color: #666; word-break: break-all;">
                    URL: ${data.file_url}
                </p>
            </div>
        `;
    }

    const dateStr = new Date(data.created_at).toLocaleString();
    html += `<p style="text-align: center; margin-top: 1rem; color: #999; font-size: 0.8rem; flex-shrink: 0;">Created at: ${dateStr}</p>`;

    loadedContentArea.innerHTML = html;
    loadedContentArea.style.display = 'flex';
    loadedContentArea.style.flexDirection = 'column';

    // Safely insert text content to avoid breaking HTML when text contains </textarea>
    if (data.type === 'text') {
        document.getElementById('loaded-text-content').value = data.content;
    }
}
