/**
 * OmniQR Client-Side Synthesis Engine
 * 100% ISO/IEC 18004 static QR code generation with styled module drawers,
 * solid & dual-tone gradients, center logo badges, CTA frame banners,
 * and high-resolution PNG / JPEG / WEBP / Vector SVG exports.
 */
(function (global) {
    'use strict';

    const VALID_EC = new Set(['L', 'M', 'Q', 'H']);

    function parseHex(hexStr, fallback = '#000000') {
        let s = (hexStr || fallback).trim().replace(/^#/, '');
        if (s.length === 3) {
            s = s.split('').map(c => c + c).join('');
        }
        if (!/^[0-9a-fA-F]{6}$/.test(s)) {
            return parseHex(fallback, '#000000');
        }
        return {
            hex: '#' + s.toLowerCase(),
            r: parseInt(s.slice(0, 2), 16),
            g: parseInt(s.slice(2, 4), 16),
            b: parseInt(s.slice(4, 6), 16)
        };
    }

    function escapeXml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    function buildMatrix(data, errorCorrection) {
        const payload = (data && data.trim()) ? data : 'https://github.com';
        const ec = VALID_EC.has((errorCorrection || 'H').toUpperCase())
            ? errorCorrection.toUpperCase()
            : 'H';

        const qr = global.qrcode(0, ec);
        qr.addData(payload, 'Byte');
        qr.make();

        const count = qr.getModuleCount();
        const grid = new Array(count);
        for (let r = 0; r < count; r++) {
            const row = new Uint8Array(count);
            for (let c = 0; c < count; c++) {
                row[c] = qr.isDark(r, c) ? 1 : 0;
            }
            grid[r] = row;
        }
        return { grid, count, payload, ec };
    }

    function isDark(grid, count, r, c) {
        return r >= 0 && r < count && c >= 0 && c < count && grid[r][c] === 1;
    }

    function drawRoundedRectPath(ctx, x, y, w, h, rTL, rTR, rBR, rBL) {
        const tl = Math.min(rTL, w / 2, h / 2);
        const tr = Math.min(rTR, w / 2, h / 2);
        const br = Math.min(rBR, w / 2, h / 2);
        const bl = Math.min(rBL, w / 2, h / 2);
        ctx.moveTo(x + tl, y);
        ctx.lineTo(x + w - tr, y);
        if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
        ctx.lineTo(x + w, y + h - br);
        if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
        ctx.lineTo(x + bl, y + h);
        if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
        ctx.lineTo(x, y + tl);
        if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
        ctx.closePath();
    }

    function svgRoundedRectPath(x, y, w, h, rTL, rTR, rBR, rBL) {
        const tl = Math.min(rTL, w / 2, h / 2);
        const tr = Math.min(rTR, w / 2, h / 2);
        const br = Math.min(rBR, w / 2, h / 2);
        const bl = Math.min(rBL, w / 2, h / 2);
        const f = n => Number(n.toFixed(2));
        let d = `M${f(x + tl)},${f(y)}`;
        d += `H${f(x + w - tr)}`;
        if (tr > 0) d += `Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + tr)}`;
        d += `V${f(y + h - br)}`;
        if (br > 0) d += `Q${f(x + w)},${f(y + h)} ${f(x + w - br)},${f(y + h)}`;
        d += `H${f(x + bl)}`;
        if (bl > 0) d += `Q${f(x)},${f(y + h)} ${f(x)},${f(y + h - bl)}`;
        d += `V${f(y + tl)}`;
        if (tl > 0) d += `Q${f(x)},${f(y)} ${f(x + tl)},${f(y)}`;
        d += 'Z';
        return d;
    }

    function loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = (err) => reject(err);
            img.src = src;
        });
    }

    function fileToDataURL(file) {
        return new Promise((resolve, reject) => {
            if (!file) return resolve(null);
            if (typeof file === 'string') return resolve(file);
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Failed to read logo file'));
            reader.readAsDataURL(file);
        });
    }

    function createCanvasFillStyle(ctx, qrSize, fgHex, gradientHex, gradientType) {
        if (!gradientHex || !gradientType || gradientType === 'none') {
            return fgHex;
        }
        let grad;
        if (gradientType === 'radial') {
            const half = qrSize / 2;
            grad = ctx.createRadialGradient(half, half, 0, half, half, half * 1.15);
            grad.addColorStop(0, fgHex);
            grad.addColorStop(1, gradientHex);
        } else if (gradientType === 'horizontal') {
            grad = ctx.createLinearGradient(0, 0, qrSize, 0);
            grad.addColorStop(0, fgHex);
            grad.addColorStop(1, gradientHex);
        } else if (gradientType === 'vertical') {
            grad = ctx.createLinearGradient(0, 0, 0, qrSize);
            grad.addColorStop(0, fgHex);
            grad.addColorStop(1, gradientHex);
        } else {
            return fgHex;
        }
        return grad;
    }

    function drawModulesCanvas(ctx, grid, count, boxSize, offset, style) {
        const s = boxSize;
        ctx.beginPath();

        if (style === 'circle') {
            const r = s * 0.45;
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const cx = offset + col * s + s / 2;
                    const cy = offset + row * s + s / 2;
                    ctx.moveTo(cx + r, cy);
                    ctx.arc(cx, cy, r, 0, Math.PI * 2);
                }
            }
            ctx.fill();
            return;
        }

        if (style === 'gapped') {
            const size = s * 0.8;
            const pad = (s - size) / 2;
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    ctx.rect(offset + col * s + pad, offset + row * s + pad, size, size);
                }
            }
            ctx.fill();
            return;
        }

        if (style === 'vertical_bars') {
            const padX = s * 0.1;
            const w = s - padX * 2;
            const rad = w / 2;
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const top = isDark(grid, count, row - 1, col);
                    const bottom = isDark(grid, count, row + 1, col);
                    const x = offset + col * s + padX;
                    const y = offset + row * s;
                    const rTop = top ? 0 : rad;
                    const rBot = bottom ? 0 : rad;
                    drawRoundedRectPath(ctx, x, y, w, s + (bottom ? 0.5 : 0), rTop, rTop, rBot, rBot);
                }
            }
            ctx.fill();
            return;
        }

        if (style === 'horizontal_bars') {
            const padY = s * 0.1;
            const h = s - padY * 2;
            const rad = h / 2;
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const left = isDark(grid, count, row, col - 1);
                    const right = isDark(grid, count, row, col + 1);
                    const x = offset + col * s;
                    const y = offset + row * s + padY;
                    const rLeft = left ? 0 : rad;
                    const rRight = right ? 0 : rad;
                    drawRoundedRectPath(ctx, x, y, s + (right ? 0.5 : 0), h, rLeft, rRight, rRight, rLeft);
                }
            }
            ctx.fill();
            return;
        }

        if (style === 'rounded') {
            const rad = s * 0.42;
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const top = isDark(grid, count, row - 1, col);
                    const bottom = isDark(grid, count, row + 1, col);
                    const left = isDark(grid, count, row, col - 1);
                    const right = isDark(grid, count, row, col + 1);
                    const x = offset + col * s;
                    const y = offset + row * s;
                    const rTL = (!top && !left) ? rad : 0;
                    const rTR = (!top && !right) ? rad : 0;
                    const rBR = (!bottom && !right) ? rad : 0;
                    const rBL = (!bottom && !left) ? rad : 0;
                    // Slight 0.4px bleed on connected sides eliminates hairline seams
                    const w = s + (right ? 0.4 : 0);
                    const h = s + (bottom ? 0.4 : 0);
                    drawRoundedRectPath(ctx, x, y, w, h, rTL, rTR, rBR, rBL);
                }
            }
            ctx.fill();
            return;
        }

        // Default: classic square
        for (let row = 0; row < count; row++) {
            for (let col = 0; col < count; col++) {
                if (!grid[row][col]) continue;
                ctx.rect(offset + col * s, offset + row * s, s + 0.3, s + 0.3);
            }
        }
        ctx.fill();
    }

    function buildModulesSvg(grid, count, boxSize, offset, style, fillAttr) {
        const s = boxSize;
        const f = n => Number(n.toFixed(2));

        if (style === 'circle') {
            const r = f(s * 0.45);
            const parts = [];
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const cx = f(offset + col * s + s / 2);
                    const cy = f(offset + row * s + s / 2);
                    parts.push(`M${f(cx - r)},${cy}a${r},${r} 0 1,0 ${f(r * 2)},0a${r},${r} 0 1,0 -${f(r * 2)},0`);
                }
            }
            return `<path d="${parts.join('')}" fill="${fillAttr}"/>`;
        }

        if (style === 'gapped') {
            const size = f(s * 0.8);
            const pad = (s - size) / 2;
            const parts = [];
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const x = f(offset + col * s + pad);
                    const y = f(offset + row * s + pad);
                    parts.push(`M${x},${y}h${size}v${size}h-${size}Z`);
                }
            }
            return `<path d="${parts.join('')}" fill="${fillAttr}"/>`;
        }

        if (style === 'vertical_bars') {
            const padX = s * 0.1;
            const w = s - padX * 2;
            const rad = w / 2;
            const parts = [];
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const top = isDark(grid, count, row - 1, col);
                    const bottom = isDark(grid, count, row + 1, col);
                    const x = offset + col * s + padX;
                    const y = offset + row * s;
                    const rTop = top ? 0 : rad;
                    const rBot = bottom ? 0 : rad;
                    parts.push(svgRoundedRectPath(x, y, w, s + (bottom ? 0.4 : 0), rTop, rTop, rBot, rBot));
                }
            }
            return `<path d="${parts.join('')}" fill="${fillAttr}"/>`;
        }

        if (style === 'horizontal_bars') {
            const padY = s * 0.1;
            const h = s - padY * 2;
            const rad = h / 2;
            const parts = [];
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const left = isDark(grid, count, row, col - 1);
                    const right = isDark(grid, count, row, col + 1);
                    const x = offset + col * s;
                    const y = offset + row * s + padY;
                    const rLeft = left ? 0 : rad;
                    const rRight = right ? 0 : rad;
                    parts.push(svgRoundedRectPath(x, y, s + (right ? 0.4 : 0), h, rLeft, rRight, rRight, rLeft));
                }
            }
            return `<path d="${parts.join('')}" fill="${fillAttr}"/>`;
        }

        if (style === 'rounded') {
            const rad = s * 0.42;
            const parts = [];
            for (let row = 0; row < count; row++) {
                for (let col = 0; col < count; col++) {
                    if (!grid[row][col]) continue;
                    const top = isDark(grid, count, row - 1, col);
                    const bottom = isDark(grid, count, row + 1, col);
                    const left = isDark(grid, count, row, col - 1);
                    const right = isDark(grid, count, row, col + 1);
                    const x = offset + col * s;
                    const y = offset + row * s;
                    const rTL = (!top && !left) ? rad : 0;
                    const rTR = (!top && !right) ? rad : 0;
                    const rBR = (!bottom && !right) ? rad : 0;
                    const rBL = (!bottom && !left) ? rad : 0;
                    parts.push(svgRoundedRectPath(
                        x, y, s + (right ? 0.35 : 0), s + (bottom ? 0.35 : 0),
                        rTL, rTR, rBR, rBL
                    ));
                }
            }
            return `<path d="${parts.join('')}" fill="${fillAttr}"/>`;
        }

        // Default: classic square
        const parts = [];
        for (let row = 0; row < count; row++) {
            for (let col = 0; col < count; col++) {
                if (!grid[row][col]) continue;
                const x = f(offset + col * s);
                const y = f(offset + row * s);
                parts.push(`M${x},${y}h${f(s + 0.2)}v${f(s + 0.2)}h-${f(s + 0.2)}Z`);
            }
        }
        return `<path d="${parts.join('')}" fill="${fillAttr}"/>`;
    }

    async function generateQR(options) {
        const {
            data = 'https://github.com',
            fgColor = '#0f172a',
            bgColor = '#ffffff',
            gradientColor = null,
            gradientType = 'none',
            drawerStyle = 'rounded',
            errorCorrection = 'H',
            boxSize = 16,
            border = 2,
            logoFile = null,
            logoBg = true,
            frameText = '',
            frameColor = null,
            outputFormat = 'PNG'
        } = options || {};

        const { grid, count, payload } = buildMatrix(data, errorCorrection);
        const fg = parseHex(fgColor, '#0f172a');
        const bg = parseHex(bgColor, '#ffffff');
        const hasGradient = Boolean(gradientColor && gradientType && gradientType !== 'none');
        const grad = hasGradient ? parseHex(gradientColor, '#6366f1') : null;
        const style = (drawerStyle || 'rounded').toLowerCase();
        const fmt = (outputFormat || 'PNG').toUpperCase();
        const cleanFrameText = (frameText || '').trim();
        const hasFrame = cleanFrameText.length > 0;
        const fCol = frameColor ? parseHex(frameColor, fg.hex) : fg;

        const cellSize = Math.max(4, Math.min(40, parseInt(boxSize, 10) || 16));
        const marginPx = border * cellSize;
        const qrSize = (count + border * 2) * cellSize;

        // Preload logo if provided
        let logoDataUrl = null;
        let logoImg = null;
        if (logoFile) {
            try {
                logoDataUrl = await fileToDataURL(logoFile);
                if (logoDataUrl) {
                    logoImg = await loadImage(logoDataUrl);
                }
            } catch (e) {
                console.warn('Logo load skipped:', e);
                logoDataUrl = null;
                logoImg = null;
            }
        }

        // Dimensions (with optional CTA card frame)
        const bannerH = hasFrame ? Math.round(qrSize * 0.2) : 0;
        const borderPad = hasFrame ? Math.round(qrSize * 0.08) : 0;
        const totalW = hasFrame ? qrSize + borderPad * 2 : qrSize;
        const totalH = hasFrame ? qrSize + borderPad * 2 + bannerH : qrSize;
        const qrOriginX = hasFrame ? borderPad : 0;
        const qrOriginY = hasFrame ? borderPad : 0;

        // Compute logo placement
        let logoGeom = null;
        if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
            const maxDim = Math.round(qrSize * 0.22);
            const scale = Math.min(maxDim / logoImg.naturalWidth, maxDim / logoImg.naturalHeight, 1);
            const lw = Math.max(1, Math.round(logoImg.naturalWidth * scale));
            const lh = Math.max(1, Math.round(logoImg.naturalHeight * scale));
            const lx = qrOriginX + Math.round((qrSize - lw) / 2);
            const ly = qrOriginY + Math.round((qrSize - lh) / 2);
            const pad = Math.max(6, Math.round(maxDim * 0.12));
            logoGeom = { lw, lh, lx, ly, pad };
        }

        // Compute CTA banner geometry
        let frameGeom = null;
        if (hasFrame) {
            const cornerR = Math.round(totalW * 0.06);
            const strokeW = Math.max(3, Math.round(totalW * 0.008));
            const btnW = Math.round(totalW * 0.8);
            const btnH = Math.round(bannerH * 0.65);
            const btnX = Math.round((totalW - btnW) / 2);
            const btnY = qrSize + borderPad + Math.round((bannerH - btnH) / 2);
            const lum = (0.299 * fCol.r + 0.587 * fCol.g + 0.114 * fCol.b) / 255;
            const textColor = lum < 0.5 ? '#ffffff' : '#000000';
            const fontSize = Math.max(14, Math.round(btnH * 0.45));
            frameGeom = { cornerR, strokeW, btnW, btnH, btnX, btnY, textColor, fontSize };
        }

        // =====================================================================
        // SVG Vector Export (Full fidelity: shapes, gradients, logo & frame!)
        // =====================================================================
        if (fmt === 'SVG') {
            const defs = [];
            let fillAttr = fg.hex;

            if (hasGradient && grad) {
                if (gradientType === 'radial') {
                    const cx = qrOriginX + qrSize / 2;
                    const cy = qrOriginY + qrSize / 2;
                    const r = qrSize * 0.58;
                    defs.push(
                        `<radialGradient id="qrGrad" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">` +
                        `<stop offset="0%" stop-color="${fg.hex}"/>` +
                        `<stop offset="100%" stop-color="${grad.hex}"/>` +
                        `</radialGradient>`
                    );
                    fillAttr = 'url(#qrGrad)';
                } else if (gradientType === 'horizontal') {
                    defs.push(
                        `<linearGradient id="qrGrad" gradientUnits="userSpaceOnUse" x1="${qrOriginX}" y1="${qrOriginY}" x2="${qrOriginX + qrSize}" y2="${qrOriginY}">` +
                        `<stop offset="0%" stop-color="${fg.hex}"/>` +
                        `<stop offset="100%" stop-color="${grad.hex}"/>` +
                        `</linearGradient>`
                    );
                    fillAttr = 'url(#qrGrad)';
                } else if (gradientType === 'vertical') {
                    defs.push(
                        `<linearGradient id="qrGrad" gradientUnits="userSpaceOnUse" x1="${qrOriginX}" y1="${qrOriginY}" x2="${qrOriginX}" y2="${qrOriginY + qrSize}">` +
                        `<stop offset="0%" stop-color="${fg.hex}"/>` +
                        `<stop offset="100%" stop-color="${grad.hex}"/>` +
                        `</linearGradient>`
                    );
                    fillAttr = 'url(#qrGrad)';
                }
            }

            const svgParts = [
                `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" shape-rendering="geometricPrecision">`
            ];

            if (defs.length) {
                svgParts.push(`<defs>${defs.join('')}</defs>`);
            }

            if (hasFrame) {
                const { cornerR, strokeW } = frameGeom;
                const halfStroke = strokeW / 2;
                svgParts.push(
                    `<rect x="${halfStroke}" y="${halfStroke}" width="${totalW - strokeW}" height="${totalH - strokeW}" rx="${cornerR}" ry="${cornerR}" fill="${bg.hex}" stroke="rgba(${fCol.r},${fCol.g},${fCol.b},0.7)" stroke-width="${strokeW}"/>`
                );
            } else {
                svgParts.push(`<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${bg.hex}"/>`);
            }

            // QR Modules (shifted by qrOriginX, qrOriginY)
            svgParts.push(`<g transform="translate(${qrOriginX},${qrOriginY})">`);
            svgParts.push(buildModulesSvg(grid, count, cellSize, marginPx, style, fillAttr));
            svgParts.push(`</g>`);

            // Center logo
            if (logoGeom && logoDataUrl) {
                const { lw, lh, lx, ly, pad } = logoGeom;
                if (logoBg) {
                    svgParts.push(
                        `<rect x="${lx - pad}" y="${ly - pad}" width="${lw + pad * 2}" height="${lh + pad * 2}" rx="${Math.round(pad * 1.2)}" ry="${Math.round(pad * 1.2)}" fill="${bg.hex}" stroke="rgba(${fg.r},${fg.g},${fg.b},0.31)" stroke-width="2"/>`
                    );
                }
                svgParts.push(
                    `<image x="${lx}" y="${ly}" width="${lw}" height="${lh}" href="${escapeXml(logoDataUrl)}" preserveAspectRatio="xMidYMid meet"/>`
                );
            }

            // Frame CTA Banner
            if (hasFrame) {
                const { btnW, btnH, btnX, btnY, textColor, fontSize } = frameGeom;
                const fittedSize = Math.min(fontSize, Math.floor((btnW * 0.88) / Math.max(1, cleanFrameText.length * 0.62)));
                svgParts.push(
                    `<rect x="${btnX}" y="${btnY}" width="${btnW}" height="${btnH}" rx="${Math.round(btnH / 2)}" ry="${Math.round(btnH / 2)}" fill="${fCol.hex}"/>`
                );
                svgParts.push(
                    `<text x="${btnX + btnW / 2}" y="${btnY + btnH / 2}" fill="${textColor}" font-family="Outfit, Inter, system-ui, -apple-system, sans-serif" font-weight="700" font-size="${Math.max(10, fittedSize)}" text-anchor="middle" dominant-baseline="central">${escapeXml(cleanFrameText)}</text>`
                );
            }

            svgParts.push('</svg>');
            const svgString = svgParts.join('');
            const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
            const dataUri = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgString)));

            return {
                dataUri,
                blob,
                svgString,
                mimeType: 'image/svg+xml',
                format: 'SVG',
                data: payload
            };
        }

        // =====================================================================
        // Raster Export (PNG / JPEG / WEBP via HTML5 Canvas)
        // =====================================================================
        const canvas = document.createElement('canvas');
        canvas.width = totalW;
        canvas.height = totalH;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const isJpeg = fmt === 'JPEG' || fmt === 'JPG';

        // Fill base canvas for JPEG (no alpha channel)
        if (isJpeg) {
            ctx.fillStyle = bg.hex;
            ctx.fillRect(0, 0, totalW, totalH);
        }

        // Frame card background or plain QR background
        if (hasFrame) {
            const { cornerR, strokeW } = frameGeom;
            const hs = strokeW / 2;
            ctx.beginPath();
            drawRoundedRectPath(ctx, hs, hs, totalW - strokeW, totalH - strokeW, cornerR, cornerR, cornerR, cornerR);
            ctx.fillStyle = bg.hex;
            ctx.fill();
            ctx.lineWidth = strokeW;
            ctx.strokeStyle = `rgba(${fCol.r}, ${fCol.g}, ${fCol.b}, 0.7)`;
            ctx.stroke();
        } else {
            ctx.fillStyle = bg.hex;
            ctx.fillRect(0, 0, totalW, totalH);
        }

        // Draw QR code modules
        ctx.save();
        ctx.translate(qrOriginX, qrOriginY);
        ctx.fillStyle = createCanvasFillStyle(ctx, qrSize, fg.hex, hasGradient ? grad.hex : null, gradientType);
        drawModulesCanvas(ctx, grid, count, cellSize, marginPx, style);
        ctx.restore();

        // Draw Center Logo
        if (logoGeom && logoImg) {
            const { lw, lh, lx, ly, pad } = logoGeom;
            if (logoBg) {
                const r = pad * 1.2;
                ctx.beginPath();
                drawRoundedRectPath(ctx, lx - pad, ly - pad, lw + pad * 2, lh + pad * 2, r, r, r, r);
                ctx.fillStyle = bg.hex;
                ctx.fill();
                ctx.lineWidth = 2;
                ctx.strokeStyle = `rgba(${fg.r}, ${fg.g}, ${fg.b}, 0.31)`;
                ctx.stroke();
            }
            ctx.drawImage(logoImg, lx, ly, lw, lh);
        }

        // Draw Frame CTA Banner
        if (hasFrame) {
            const { btnW, btnH, btnX, btnY, textColor, fontSize } = frameGeom;
            const pillR = btnH / 2;
            ctx.beginPath();
            drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, pillR, pillR, pillR, pillR);
            ctx.fillStyle = fCol.hex;
            ctx.fill();

            // Fit text cleanly inside CTA pill
            let currentSize = fontSize;
            const maxTextW = btnW * 0.86;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            while (currentSize > 10) {
                ctx.font = `700 ${currentSize}px "Outfit", "Inter", system-ui, -apple-system, sans-serif`;
                if (ctx.measureText(cleanFrameText).width <= maxTextW) break;
                currentSize -= 1;
            }
            ctx.fillStyle = textColor;
            ctx.fillText(cleanFrameText, btnX + btnW / 2, btnY + btnH / 2 + 1);
        }

        let mimeType = 'image/png';
        let quality;
        if (isJpeg) {
            mimeType = 'image/jpeg';
            quality = 0.95;
        } else if (fmt === 'WEBP') {
            mimeType = 'image/webp';
            quality = 0.95;
        }

        const dataUri = quality !== undefined ? canvas.toDataURL(mimeType, quality) : canvas.toDataURL(mimeType);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, mimeType, quality));

        return {
            dataUri,
            blob,
            mimeType,
            format: fmt,
            data: payload
        };
    }

    global.OmniQREngine = {
        generateQR,
        buildMatrix
    };
})(typeof window !== 'undefined' ? window : globalThis);
