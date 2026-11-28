/**
 * AlgoVision - Sorting Visualizer Renderer
 * High-performance array visualizer using HTML5 Canvas with HiDPI support.
 * Displays dynamic animated bars, comparison pointers, value labels, and sorted states.
 */

export class SortVisualizer {
    constructor(canvasElement) {
        this.canvas = canvasElement;
        this.ctx = canvasElement.getContext('2d');
        this.lastStep = null;
        this.width = 800;
        this.height = 400;

        this.theme = {
            bg: '#16222A',
            barDefault: '#1C3334',
            barBorder: '#376E6F',
            barGlow: 'rgba(55, 110, 111, 0.4)',
            compare: '#F59E0B',        // Luminous Amber
            swap: '#FF4757',           // Vibrant Coral Red
            pivot: '#DA7B93',          // Orchid Rose
            minIdx: '#E056FD',         // Vibrant Violet
            sorted: '#2ED573',         // Radiant Emerald Green
            text: '#E5D7CA',
            valueText: '#FFFFFF'
        };

        this.resize();
        window.addEventListener('resize', () => this.resize());

        if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
            this.resizeObserver = new ResizeObserver(() => this.resize());
            this.resizeObserver.observe(this.canvas.parentElement);
        }
    }

    resize() {
        if (!this.canvas) return;
        const rect = this.canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const w = rect.width > 0 ? rect.width : (this.canvas.parentElement?.clientWidth || 800);
        const h = rect.height > 0 ? rect.height : 420;

        this.width = Math.max(300, w);
        this.height = Math.max(200, h);
        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;
        this.ctx.resetTransform?.();
        this.ctx.scale(dpr, dpr);

        if (this.lastStep) this.render(this.lastStep);
    }

    render(step) {
        this.lastStep = step;
        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;

        // Clear canvas
        ctx.fillStyle = this.theme.bg;
        ctx.fillRect(0, 0, w, h);

        if (!step || !step.array || step.array.length === 0) {
            ctx.fillStyle = this.theme.text;
            ctx.font = '14px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Preparing algorithm visualization...', w / 2, h / 2);
            return;
        }

        const arr = step.array;
        const n = arr.length;
        const maxVal = Math.max(...arr, 1);
        const minVal = Math.min(...arr, 0);
        const valRange = maxVal - minVal || 1;

        const padX = 30;
        const padBottom = 40;
        const padTop = 50;
        const availableWidth = w - padX * 2;
        const availableHeight = h - padBottom - padTop;

        const barGap = n > 50 ? 2 : (n > 30 ? 4 : 6);
        const barWidth = Math.max(3, (availableWidth - (n - 1) * barGap) / n);

        const sortedSet = new Set(step.sortedIndices || []);
        const activeIndices = new Set(step.indices || []);

        // Draw grid guideline lines in background
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1;
        for (let g = 1; g <= 4; g++) {
            const lineY = h - padBottom - (availableHeight * g / 4);
            ctx.beginPath();
            ctx.moveTo(padX, lineY);
            ctx.lineTo(w - padX, lineY);
            ctx.stroke();
        }

        for (let i = 0; i < n; i++) {
            const val = arr[i];
            const barHeight = Math.max(12, ((val - minVal) / valRange) * availableHeight);
            const x = padX + i * (barWidth + barGap);
            const y = h - padBottom - barHeight;

            let fillColor = this.theme.barDefault;
            let strokeColor = this.theme.barBorder;
            let hasShadow = false;

            if (sortedSet.has(i)) {
                // Completed / Sorted Step: Clean Emerald
                fillColor = '#0F5132';
                strokeColor = this.theme.sorted;
                hasShadow = true;
            } else if (activeIndices.has(i)) {
                hasShadow = true;
                if (step.type === 'swap' || step.type === 'shift' || step.type === 'overwrite' || step.type === 'heapify-swap' || step.type === 'swap-pivot') {
                    // Active Swapping / Writing Step: Clean Coral Red
                    fillColor = '#821E29';
                    strokeColor = this.theme.swap;
                } else if (step.type === 'compare') {
                    // Active Comparing Step: Clean Amber
                    fillColor = '#7C4A03';
                    strokeColor = this.theme.compare;
                } else if (step.type === 'pivot') {
                    // Active Pivot / Marker Step: Rose Pink
                    fillColor = '#612236';
                    strokeColor = this.theme.pivot;
                } else if (step.type === 'mark-min') {
                    fillColor = '#4A154B';
                    strokeColor = this.theme.minIdx;
                }
            }

            // Subtle, crisp shadow for active or completed elements (no heavy blurry glow)
            if (hasShadow) {
                ctx.save();
                ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
                ctx.shadowBlur = 4;
                ctx.shadowOffsetY = 2;
            }

            // Draw Bar
            ctx.fillStyle = fillColor;
            const radius = Math.min(4, barWidth / 2);
            this._drawRoundedRect(ctx, x, y, barWidth, barHeight, radius);
            ctx.fill();

            if (hasShadow) {
                ctx.restore();
            }

            // Bar Border
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = activeIndices.has(i) ? 2 : 1;
            ctx.stroke();

            // Value Label (Numbers)
            if (barWidth >= 14) {
                ctx.fillStyle = this.theme.valueText;
                const fontSize = Math.min(13, Math.max(9, Math.floor(barWidth * 0.55)));
                ctx.font = `bold ${fontSize}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'center';

                if (barHeight > 24) {
                    ctx.fillText(val, x + barWidth / 2, y + 16);
                } else {
                    ctx.fillText(val, x + barWidth / 2, y - 6);
                }

                // Index below bar
                if (barWidth >= 18) {
                    ctx.fillStyle = this.theme.text;
                    ctx.font = '10px "JetBrains Mono", monospace';
                    ctx.fillText(i, x + barWidth / 2, h - padBottom + 16);
                }
            }

            // Draw visual pointer arrow above active compared elements
            if (activeIndices.has(i)) {
                ctx.fillStyle = strokeColor;
                const arrowY = y - 10;
                ctx.beginPath();
                ctx.moveTo(x + barWidth / 2, arrowY);
                ctx.lineTo(x + barWidth / 2 - 5, arrowY - 8);
                ctx.lineTo(x + barWidth / 2 + 5, arrowY - 8);
                ctx.closePath();
                ctx.fill();
            }
        }

        // Draw Comparison Arc connecting two compared elements
        if (step.indices && step.indices.length === 2 && (step.type === 'compare' || step.type === 'swap')) {
            const [i1, i2] = step.indices;
            if (i1 >= 0 && i1 < n && i2 >= 0 && i2 < n) {
                const x1 = padX + i1 * (barWidth + barGap) + barWidth / 2;
                const x2 = padX + i2 * (barWidth + barGap) + barWidth / 2;
                const topY = Math.min(
                    h - padBottom - ((arr[i1] - minVal) / valRange) * availableHeight,
                    h - padBottom - ((arr[i2] - minVal) / valRange) * availableHeight
                ) - 22;

                ctx.strokeStyle = step.type === 'swap' ? this.theme.swap : this.theme.compare;
                ctx.lineWidth = 2;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(x1, topY + 8);
                ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(10, topY - 20), x2, topY + 8);
                ctx.stroke();
                ctx.setLineDash([]);
            }
        }

        // Draw Color Specifications Legend in the corner of the canvas
        this._drawCanvasLegend(ctx, w, h);
    }

    _drawCanvasLegend(ctx, w, h) {
        if (w < 260) return; // Too small for legend overlay

        ctx.save();

        if (w >= 450) {
            // Full 4-specification legend for larger canvases
            const legendW = 326;
            const legendH = 28;
            const legendX = w - legendW - 16;
            const legendY = 12;

            ctx.fillStyle = 'rgba(28, 51, 52, 0.94)';
            ctx.strokeStyle = 'rgba(55, 110, 111, 0.5)';
            ctx.lineWidth = 1;
            this._drawRoundedRect(ctx, legendX, legendY, legendW, legendH, 14);
            ctx.fill();
            ctx.stroke();

            ctx.font = '600 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';

            const midY = legendY + legendH / 2;

            // 1. Comparing (Amber / Gold)
            let currX = legendX + 14;
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.arc(currX, midY, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('Compare', currX + 8, midY);

            // 2. Swapping (Coral Red)
            currX += 74;
            ctx.fillStyle = '#FF4757';
            ctx.beginPath();
            ctx.arc(currX, midY, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('Swap', currX + 8, midY);

            // 3. Sorted (Emerald)
            currX += 60;
            ctx.fillStyle = '#2ED573';
            ctx.beginPath();
            ctx.arc(currX, midY, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('Sorted', currX + 8, midY);

            // 4. Default / Rest (Seafoam Sage Teal)
            currX += 64;
            ctx.fillStyle = '#376E6F';
            ctx.beginPath();
            ctx.arc(currX, midY, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#E5D7CA';
            ctx.fillText('Unsorted', currX + 8, midY);
        } else {
            // Compact 3-dot legend for smaller comparison cards
            const legendW = 216;
            const legendH = 24;
            const legendX = w - legendW - 10;
            const legendY = 8;

            ctx.fillStyle = 'rgba(28, 51, 52, 0.94)';
            ctx.strokeStyle = 'rgba(218, 123, 147, 0.4)';
            ctx.lineWidth = 1;
            this._drawRoundedRect(ctx, legendX, legendY, legendW, legendH, 12);
            ctx.fill();
            ctx.stroke();

            ctx.font = '600 10px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';

            const midY = legendY + legendH / 2;

            // 1. Compare
            let currX = legendX + 10;
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.arc(currX, midY, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('Compare', currX + 6, midY);

            // 2. Swap
            currX += 66;
            ctx.fillStyle = '#FF4757';
            ctx.beginPath();
            ctx.arc(currX, midY, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('Swap', currX + 6, midY);

            // 3. Sorted
            currX += 56;
            ctx.fillStyle = '#2ED573';
            ctx.beginPath();
            ctx.arc(currX, midY, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('Sorted', currX + 6, midY);
        }

        ctx.restore();
    }

    _drawRoundedRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height);
        ctx.lineTo(x, y + height);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    }
}
