/**
 * OmniQR - Frontend Interactive Studio & Live Generator (Cloudflare Edition)
 * Generates 100% static ISO/IEC 18004 QR codes locally in-browser with zero server roundtrips.
 */

document.addEventListener('DOMContentLoaded', () => {
    // State management
    const state = {
        contentType: 'url',
        data: 'https://google.com',
        fgColor: '#0f172a',
        bgColor: '#ffffff',
        enableGradient: false,
        gradientColor: '#6366f1',
        gradientType: 'radial',
        drawerStyle: 'rounded',
        errorCorrection: 'H',
        boxSize: 16,
        frameText: '',
        frameColor: null,
        format: 'PNG',
        logoFile: null,
        presetIcon: 'none',
        currentDataUri: ''
    };

    let debounceTimer = null;
    const historyKey = 'omni_qr_recent_history';

    // DOM Elements
    const elements = {
        // Theme
        themeToggle: document.getElementById('theme-toggle'),
        html: document.documentElement,

        // Hero Inputs
        heroInput: document.getElementById('hero-quick-input'),
        heroBtn: document.getElementById('hero-generate-btn'),

        // Forms & Inputs
        typeTabs: document.querySelectorAll('.type-tab'),
        formPanes: document.querySelectorAll('.form-pane'),
        inputUrl: document.getElementById('input-url'),
        pasteUrlBtn: document.getElementById('paste-url-btn'),
        urlChips: document.querySelectorAll('.quick-prefix-chips .chip'),
        inputText: document.getElementById('input-text'),

        // Wi-Fi inputs
        wifiSsid: document.getElementById('wifi-ssid'),
        wifiPass: document.getElementById('wifi-pass'),
        wifiEnc: document.getElementById('wifi-encryption'),
        wifiHidden: document.getElementById('wifi-hidden'),

        // vCard inputs
        vcardFn: document.getElementById('vcard-fn'),
        vcardLn: document.getElementById('vcard-ln'),
        vcardTel: document.getElementById('vcard-tel'),
        vcardEmail: document.getElementById('vcard-email'),
        vcardOrg: document.getElementById('vcard-org'),

        // Email & Phone
        emailTo: document.getElementById('email-to'),
        emailSubject: document.getElementById('email-subject'),
        phoneNumber: document.getElementById('phone-number'),

        // Styling Controls
        presetCards: document.querySelectorAll('.preset-card'),
        shapeBtns: document.querySelectorAll('.shape-btn'),
        colorFg: document.getElementById('color-fg'),
        colorFgText: document.getElementById('color-fg-text'),
        colorBg: document.getElementById('color-bg'),
        colorBgText: document.getElementById('color-bg-text'),
        enableGradient: document.getElementById('enable-gradient'),
        gradientOptions: document.getElementById('gradient-options'),
        colorGradient: document.getElementById('color-gradient'),
        colorGradientText: document.getElementById('color-gradient-text'),
        gradientTypeSelect: document.getElementById('gradient-type-select'),

        // Logo & Icons
        iconChips: document.querySelectorAll('.icon-chip'),
        logoDropzone: document.getElementById('logo-dropzone'),
        logoUpload: document.getElementById('logo-upload'),
        dropzonePrompt: document.getElementById('dropzone-prompt'),
        dropzonePreview: document.getElementById('dropzone-preview-wrap'),
        logoPreviewImg: document.getElementById('logo-preview-img'),
        logoFileName: document.getElementById('logo-file-name'),
        removeLogoBtn: document.getElementById('remove-logo-btn'),

        // Frame
        enableFrame: document.getElementById('enable-frame'),
        frameOptions: document.getElementById('frame-options'),
        frameTextInput: document.getElementById('frame-text-input'),
        frameChips: document.querySelectorAll('.frame-chip'),

        // Advanced
        ecSelect: document.getElementById('ec-select'),
        resolutionSlider: document.getElementById('resolution-slider'),
        resolutionLabel: document.getElementById('resolution-label'),

        // Stage & Preview
        qrMainImage: document.getElementById('qr-main-image'),
        qrSpinner: document.getElementById('qr-spinner'),
        simDisplayText: document.getElementById('sim-display-text'),
        simTestLink: document.getElementById('sim-test-link'),

        // Action Buttons
        btnDownloadPng: document.getElementById('btn-download-png'),
        btnDownloadSvg: document.getElementById('btn-download-svg'),
        btnCopyClipboard: document.getElementById('btn-copy-clipboard'),
        btnPrintQr: document.getElementById('btn-print-qr'),
        altFmtBtns: document.querySelectorAll('.alt-fmt-btn'),

        // History
        historyList: document.getElementById('history-items'),
        clearHistoryBtn: document.getElementById('clear-history-btn'),
        toastContainer: document.getElementById('toast-container')
    };

    // Initialize
    initTheme();
    loadHistory();
    attachEventListeners();
    triggerGeneration();

    // =========================================================================
    // Theme Management
    // =========================================================================
    function initTheme() {
        const savedTheme = localStorage.getItem('omni_theme') || 'dark';
        elements.html.setAttribute('data-theme', savedTheme);

        elements.themeToggle.addEventListener('click', () => {
            const current = elements.html.getAttribute('data-theme');
            const target = current === 'dark' ? 'light' : 'dark';
            elements.html.setAttribute('data-theme', target);
            localStorage.setItem('omni_theme', target);
            showToast(`Switched to ${target} mode`, 'info');
        });
    }

    // =========================================================================
    // Content Serialization
    // =========================================================================
    function computePayloadData() {
        switch (state.contentType) {
            case 'url': {
                let url = elements.inputUrl.value.trim();
                if (url && !url.match(/^[a-zA-Z]+:\/\//)) {
                    url = 'https://' + url;
                }
                return url || 'https://google.com';
            }

            case 'text':
                return elements.inputText.value.trim() || 'Welcome to OmniQR';

            case 'wifi': {
                const ssid = elements.wifiSsid.value.trim() || 'MyWiFi';
                const pass = elements.wifiPass.value.trim();
                const enc = elements.wifiEnc.value;
                const hidden = elements.wifiHidden.checked ? 'H:true;' : '';
                return `WIFI:S:${ssid};T:${enc};P:${pass};${hidden};`;
            }

            case 'vcard': {
                const fn = elements.vcardFn.value.trim();
                const ln = elements.vcardLn.value.trim();
                const tel = elements.vcardTel.value.trim();
                const email = elements.vcardEmail.value.trim();
                const org = elements.vcardOrg.value.trim();
                return `BEGIN:VCARD\nVERSION:3.0\nN:${ln};${fn}\nFN:${fn} ${ln}\nORG:${org}\nTEL:${tel}\nEMAIL:${email}\nEND:VCARD`;
            }

            case 'email': {
                const to = elements.emailTo.value.trim() || 'info@example.com';
                const sub = encodeURIComponent(elements.emailSubject.value.trim() || 'Inquiry');
                return `mailto:${to}?subject=${sub}`;
            }

            case 'phone': {
                const phone = elements.phoneNumber.value.trim() || '+18005550199';
                return `tel:${phone}`;
            }

            default:
                return 'https://google.com';
        }
    }

    // =========================================================================
    // Core Generation Trigger (Instant Local Synthesis)
    // =========================================================================
    function scheduleGeneration() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            triggerGeneration();
        }, 120);
    }

    function buildEngineOptions(formatOverride) {
        return {
            data: state.data,
            fgColor: state.fgColor,
            bgColor: state.bgColor,
            gradientColor: state.enableGradient ? state.gradientColor : null,
            gradientType: state.enableGradient ? state.gradientType : 'none',
            drawerStyle: state.drawerStyle,
            errorCorrection: state.errorCorrection,
            boxSize: state.boxSize,
            border: 2,
            logoFile: state.logoFile,
            logoBg: true,
            frameText: state.frameText ? state.frameText.trim() : '',
            frameColor: state.frameColor,
            outputFormat: formatOverride || 'PNG'
        };
    }

    async function triggerGeneration() {
        state.data = computePayloadData();

        // Update Live Simulator Display
        elements.simDisplayText.textContent = state.data;
        if (state.data.startsWith('http://') || state.data.startsWith('https://')) {
            elements.simTestLink.href = state.data;
            elements.simTestLink.style.display = 'inline-flex';
        } else {
            elements.simTestLink.style.display = 'none';
        }

        elements.qrSpinner.classList.remove('hidden');

        try {
            const result = await window.OmniQREngine.generateQR(buildEngineOptions('PNG'));
            if (result && result.dataUri) {
                state.currentDataUri = result.dataUri;
                elements.qrMainImage.src = result.dataUri;
                saveToHistory(state.data, state.drawerStyle, state.fgColor);
            } else {
                showToast('Failed to generate QR Code', 'error');
            }
        } catch (err) {
            console.error('Generation failed:', err);
            showToast(err.message || 'Input is too long for selected error correction', 'error');
        } finally {
            elements.qrSpinner.classList.add('hidden');
        }
    }

    // =========================================================================
    // Event Listeners
    // =========================================================================
    function attachEventListeners() {
        // Hero quick bar
        elements.heroBtn.addEventListener('click', () => {
            const val = elements.heroInput.value.trim();
            if (val) {
                elements.inputUrl.value = val;
                switchTab('url');
                scheduleGeneration();
                document.getElementById('generator-studio').scrollIntoView({ behavior: 'smooth' });
                showToast('Link imported into Studio!', 'success');
            }
        });

        elements.heroInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                elements.heroBtn.click();
            }
        });

        // Tab Switching
        elements.typeTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetType = tab.dataset.type;
                switchTab(targetType);
                scheduleGeneration();
            });
        });

        // Paste URL Button
        elements.pasteUrlBtn.addEventListener('click', async () => {
            try {
                const text = await navigator.clipboard.readText();
                if (text) {
                    elements.inputUrl.value = text;
                    scheduleGeneration();
                    showToast('Pasted link from clipboard', 'info');
                }
            } catch (err) {
                elements.inputUrl.focus();
                showToast('Please press Ctrl+V to paste', 'info');
            }
        });

        // Quick Prefix Chips
        elements.urlChips.forEach(chip => {
            chip.addEventListener('click', () => {
                const prefix = chip.dataset.prefix;
                let cur = elements.inputUrl.value.trim();
                if (cur.startsWith('http://') || cur.startsWith('https://')) {
                    cur = cur.replace(/^[a-zA-Z]+:\/\//, '');
                }
                elements.inputUrl.value = prefix + cur;
                scheduleGeneration();
            });
        });

        // Input Form field changes
        const autoInputs = [
            elements.inputUrl, elements.inputText,
            elements.wifiSsid, elements.wifiPass, elements.wifiEnc, elements.wifiHidden,
            elements.vcardFn, elements.vcardLn, elements.vcardTel, elements.vcardEmail, elements.vcardOrg,
            elements.emailTo, elements.emailSubject, elements.phoneNumber
        ];
        autoInputs.forEach(input => {
            if (input) {
                input.addEventListener('input', scheduleGeneration);
                input.addEventListener('change', scheduleGeneration);
            }
        });

        // Presets Grid Selection
        elements.presetCards.forEach(card => {
            card.addEventListener('click', () => {
                elements.presetCards.forEach(c => c.classList.remove('active'));
                card.classList.add('active');

                const fg = card.dataset.fg;
                const bg = card.dataset.bg;
                const grad = card.dataset.gradient;
                const gradType = card.dataset.gradientType;
                const drawer = card.dataset.drawer;

                // Sync UI
                state.fgColor = fg;
                state.bgColor = bg;
                state.drawerStyle = drawer;
                elements.colorFg.value = fg;
                elements.colorFgText.value = fg.toUpperCase();
                elements.colorBg.value = bg;
                elements.colorBgText.value = bg.toUpperCase();

                if (grad && gradType !== 'none') {
                    state.enableGradient = true;
                    state.gradientColor = grad;
                    state.gradientType = gradType;
                    elements.enableGradient.checked = true;
                    elements.gradientOptions.classList.remove('hidden');
                    elements.colorGradient.value = grad;
                    elements.colorGradientText.value = grad.toUpperCase();
                    elements.gradientTypeSelect.value = gradType;
                } else {
                    state.enableGradient = false;
                    elements.enableGradient.checked = false;
                    elements.gradientOptions.classList.add('hidden');
                }

                // Sync shape button
                elements.shapeBtns.forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.drawer === drawer);
                });

                if (state.presetIcon && state.presetIcon !== 'none') {
                    createSvgPresetLogo(state.presetIcon, true);
                }

                scheduleGeneration();
                showToast(`Applied ${card.querySelector('.preset-name').textContent}`, 'info');
            });
        });

        // Shape buttons
        elements.shapeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                elements.shapeBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.drawerStyle = btn.dataset.drawer;
                scheduleGeneration();
            });
        });

        // Color Pickers
        elements.colorFg.addEventListener('input', (e) => {
            state.fgColor = e.target.value;
            elements.colorFgText.value = e.target.value.toUpperCase();
            if (state.presetIcon && state.presetIcon !== 'none') {
                createSvgPresetLogo(state.presetIcon, true);
            }
            scheduleGeneration();
        });
        elements.colorFgText.addEventListener('change', (e) => {
            let val = e.target.value.trim();
            if (!val.startsWith('#')) val = '#' + val;
            if (/^#[0-9A-F]{6}$/i.test(val)) {
                state.fgColor = val;
                elements.colorFg.value = val;
                if (state.presetIcon && state.presetIcon !== 'none') {
                    createSvgPresetLogo(state.presetIcon, true);
                }
                scheduleGeneration();
            }
        });

        elements.colorBg.addEventListener('input', (e) => {
            state.bgColor = e.target.value;
            elements.colorBgText.value = e.target.value.toUpperCase();
            scheduleGeneration();
        });
        elements.colorBgText.addEventListener('change', (e) => {
            let val = e.target.value.trim();
            if (!val.startsWith('#')) val = '#' + val;
            if (/^#[0-9A-F]{6}$/i.test(val)) {
                state.bgColor = val;
                elements.colorBg.value = val;
                scheduleGeneration();
            }
        });

        // Gradient Controls
        elements.enableGradient.addEventListener('change', (e) => {
            state.enableGradient = e.target.checked;
            elements.gradientOptions.classList.toggle('hidden', !e.target.checked);
            scheduleGeneration();
        });
        elements.colorGradient.addEventListener('input', (e) => {
            state.gradientColor = e.target.value;
            elements.colorGradientText.value = e.target.value.toUpperCase();
            scheduleGeneration();
        });
        elements.colorGradientText.addEventListener('change', (e) => {
            let val = e.target.value.trim();
            if (!val.startsWith('#')) val = '#' + val;
            if (/^#[0-9A-F]{6}$/i.test(val)) {
                state.gradientColor = val;
                elements.colorGradient.value = val;
                scheduleGeneration();
            }
        });
        elements.gradientTypeSelect.addEventListener('change', (e) => {
            state.gradientType = e.target.value;
            scheduleGeneration();
        });

        // Frame Controls
        elements.enableFrame.addEventListener('change', (e) => {
            elements.frameOptions.classList.toggle('hidden', !e.target.checked);
            state.frameText = e.target.checked ? elements.frameTextInput.value.trim() : '';
            scheduleGeneration();
        });
        elements.frameTextInput.addEventListener('input', (e) => {
            if (elements.enableFrame.checked) {
                state.frameText = e.target.value.trim();
                scheduleGeneration();
            }
        });
        elements.frameChips.forEach(chip => {
            chip.addEventListener('click', () => {
                elements.frameTextInput.value = chip.dataset.text;
                if (elements.enableFrame.checked) {
                    state.frameText = chip.dataset.text;
                    scheduleGeneration();
                }
            });
        });

        // Center Icon presets
        elements.iconChips.forEach(chip => {
            chip.addEventListener('click', () => {
                elements.iconChips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                const iconName = chip.dataset.icon;
                if (iconName === 'none') {
                    clearLogo();
                } else {
                    state.presetIcon = iconName;
                    createSvgPresetLogo(iconName, false);
                }
            });
        });

        // Custom Logo Upload & Dropzone
        elements.logoDropzone.addEventListener('click', () => {
            elements.logoUpload.click();
        });

        elements.logoUpload.addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
                state.presetIcon = 'none';
                elements.iconChips.forEach(c => c.classList.remove('active'));
                handleLogoSelected(e.target.files[0]);
            }
        });

        elements.logoDropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            elements.logoDropzone.style.borderColor = 'var(--accent-cyan)';
        });
        elements.logoDropzone.addEventListener('dragleave', () => {
            elements.logoDropzone.style.borderColor = '';
        });
        elements.logoDropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            elements.logoDropzone.style.borderColor = '';
            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                state.presetIcon = 'none';
                elements.iconChips.forEach(c => c.classList.remove('active'));
                handleLogoSelected(e.dataTransfer.files[0]);
            }
        });

        elements.removeLogoBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            clearLogo();
        });

        // Advanced Settings
        elements.ecSelect.addEventListener('change', (e) => {
            state.errorCorrection = e.target.value;
            scheduleGeneration();
        });
        elements.resolutionSlider.addEventListener('input', (e) => {
            const val = parseInt(e.target.value, 10);
            state.boxSize = val;
            const approxPx = val * 35;
            elements.resolutionLabel.textContent = `${approxPx} x ${approxPx} px`;
        });
        elements.resolutionSlider.addEventListener('change', scheduleGeneration);

        // Download Action Buttons
        elements.btnDownloadPng.addEventListener('click', () => downloadFile('PNG'));
        elements.btnDownloadSvg.addEventListener('click', () => downloadFile('SVG'));
        elements.altFmtBtns.forEach(btn => {
            btn.addEventListener('click', () => downloadFile(btn.dataset.fmt));
        });

        // Copy Image to Clipboard
        elements.btnCopyClipboard.addEventListener('click', copyImageToClipboard);

        // Print QR Code
        elements.btnPrintQr.addEventListener('click', printQrCode);

        // Clear History
        elements.clearHistoryBtn.addEventListener('click', clearHistory);
    }

    // =========================================================================
    // Logo Helper
    // =========================================================================
    function handleLogoSelected(file, silent = false) {
        state.logoFile = file;
        elements.logoFileName.textContent = file.name;

        const reader = new FileReader();
        reader.onload = (e) => {
            elements.logoPreviewImg.src = e.target.result;
            elements.dropzonePrompt.classList.add('hidden');
            elements.dropzonePreview.classList.remove('hidden');
        };
        reader.readAsDataURL(file);

        // Ensure High Error Correction is set for logos
        state.errorCorrection = 'H';
        elements.ecSelect.value = 'H';

        scheduleGeneration();
        if (!silent) {
            showToast('Logo attached to QR Code', 'success');
        }
    }

    function createSvgPresetLogo(icon, silent = false) {
        const svgIcons = {
            web: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="none" stroke="${state.fgColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`,
            link: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="none" stroke="${state.fgColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
            star: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="${state.fgColor}" stroke="${state.fgColor}" stroke-width="1"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
            shop: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="none" stroke="${state.fgColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
            heart: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="${state.fgColor}" stroke="${state.fgColor}" stroke-width="1"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`
        };

        const svgStr = svgIcons[icon];
        if (!svgStr) return;

        const blob = new Blob([svgStr], { type: 'image/svg+xml' });
        const file = new File([blob], `${icon}_icon.svg`, { type: 'image/svg+xml' });
        handleLogoSelected(file, silent);
    }

    function clearLogo() {
        state.logoFile = null;
        state.presetIcon = 'none';
        elements.logoUpload.value = '';
        elements.dropzonePrompt.classList.remove('hidden');
        elements.dropzonePreview.classList.add('hidden');
        elements.iconChips.forEach(c => c.classList.toggle('active', c.dataset.icon === 'none'));
        scheduleGeneration();
    }

    function switchTab(type) {
        state.contentType = type;
        elements.typeTabs.forEach(t => t.classList.toggle('active', t.dataset.type === type));
        elements.formPanes.forEach(pane => {
            pane.classList.toggle('active', pane.id === `form-${type}`);
        });
    }

    // =========================================================================
    // Export & Download Actions
    // =========================================================================
    async function downloadFile(format) {
        try {
            showToast(`Preparing high-res ${format} download...`, 'info');
            state.data = computePayloadData();

            const result = await window.OmniQREngine.generateQR(buildEngineOptions(format));
            const ext = format.toLowerCase() === 'jpeg' ? 'jpg' : format.toLowerCase();
            const filename = `permanent_qr_${Date.now()}.${ext}`;

            const url = result.blob ? URL.createObjectURL(result.blob) : result.dataUri;
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            if (result.blob) {
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            }

            showToast(`Downloaded ${format} file successfully!`, 'success');
        } catch (err) {
            console.error('Download failed:', err);
            showToast('Failed to export QR code', 'error');
        }
    }

    async function copyImageToClipboard() {
        if (!state.currentDataUri) return;
        try {
            const res = await fetch(state.currentDataUri);
            const blob = await res.blob();
            await navigator.clipboard.write([
                new ClipboardItem({ [blob.type]: blob })
            ]);
            showToast('QR Code copied to clipboard!', 'success');
        } catch (err) {
            console.error('Clipboard copy failed:', err);
            showToast('Failed to copy to clipboard', 'error');
        }
    }

    function printQrCode() {
        if (!state.currentDataUri) return;
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Print QR Code</title>
                <style>
                    body {
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        height: 100vh;
                        margin: 0;
                        font-family: sans-serif;
                    }
                    img {
                        max-width: 400px;
                        height: auto;
                    }
                    p {
                        margin-top: 15px;
                        font-size: 14px;
                        color: #555;
                    }
                </style>
            </head>
            <body>
                <img src="${state.currentDataUri}" onload="window.print(); window.close();" />
                <p>100% Static & Permanent QR Code • Scans Forever</p>
            </body>
            </html>
        `);
        printWindow.document.close();
    }

    // =========================================================================
    // History Management
    // =========================================================================
    function saveToHistory(text, drawer, fg) {
        let history = JSON.parse(localStorage.getItem(historyKey) || '[]');
        if (history.length > 0 && history[0].text === text) return;

        history.unshift({
            text: text,
            drawer: drawer,
            fg: fg,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

        if (history.length > 6) history = history.slice(0, 6);
        localStorage.setItem(historyKey, JSON.stringify(history));
        renderHistory();
    }

    function loadHistory() {
        renderHistory();
    }

    function renderHistory() {
        const history = JSON.parse(localStorage.getItem(historyKey) || '[]');
        if (!elements.historyList) return;

        if (history.length === 0) {
            elements.historyList.innerHTML = '<div class="history-empty">Generated codes will be listed here.</div>';
            return;
        }

        elements.historyList.innerHTML = '';
        history.forEach(item => {
            const div = document.createElement('div');
            div.className = 'history-item';

            const textSpan = document.createElement('span');
            textSpan.className = 'history-item-text';
            textSpan.title = item.text;
            textSpan.textContent = item.text;

            const badgeSpan = document.createElement('span');
            badgeSpan.className = 'badge-small';
            badgeSpan.textContent = item.timestamp;

            div.appendChild(textSpan);
            div.appendChild(badgeSpan);

            div.addEventListener('click', () => {
                if (item.text.startsWith('http')) {
                    elements.inputUrl.value = item.text;
                    switchTab('url');
                } else {
                    elements.inputText.value = item.text;
                    switchTab('text');
                }
                scheduleGeneration();
                showToast('Restored from history', 'info');
            });
            elements.historyList.appendChild(div);
        });
    }

    function clearHistory() {
        localStorage.removeItem(historyKey);
        renderHistory();
        showToast('History cleared', 'info');
    }

    // =========================================================================
    // Toast Notification System
    // =========================================================================
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;

        let iconHtml = '<i data-lucide="info"></i>';
        if (type === 'success') iconHtml = '<i data-lucide="check-circle-2"></i>';
        if (type === 'error') iconHtml = '<i data-lucide="alert-circle"></i>';

        toast.innerHTML = iconHtml;
        const msgSpan = document.createElement('span');
        msgSpan.textContent = message;
        toast.appendChild(msgSpan);

        elements.toastContainer.appendChild(toast);
        if (window.lucide) {
            lucide.createIcons();
        }

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(40px)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3200);
    }
});
