/**
 * AlgoVision - Searching Visualizer Renderer
 * Dual Engine: High-performance HTML5 Canvas AND D3.js Scalable Vector Graphics (SVG).
 * Renders sequential and binary search windows, probe markers, pointers, and eliminated partitions.
 */

export class SearchVisualizer {
    constructor(canvasElement, svgElement = null) {
        this.canvas = canvasElement;
        this.ctx = canvasElement ? canvasElement.getContext('2d') : null;
        this.svgElement = svgElement || canvasElement?.parentElement?.querySelector('svg.workspace-search-svg');
        this.d3 = (typeof window !== 'undefined' && window.d3) ? window.d3 : null;
        // Default to SVG if available, otherwise seamlessly fall back to Canvas
        this.engine = (this.svgElement && this.d3) ? 'svg' : 'canvas';

        if (this.canvas) this.canvas.classList.toggle('hidden', this.engine !== 'canvas');
        if (this.svgElement) this.svgElement.classList.toggle('hidden', this.engine !== 'svg');

        this.lastStep = null;
        this.width = 800;
        this.height = 420;

        this.theme = {
            bg: '#16222A',
            cellDefault: '#1C3334',
            cellBorder: '#376E6F',
            cellEliminated: '#10171D',
            cellEliminatedBorder: 'rgba(55, 110, 111, 0.25)',
            cellActive: '#F59E0B',
            cellFound: '#2ED573',
            text: '#E5D7CA',
            dimText: '#566673',
            valueText: '#FFFFFF',
            pointer: '#DA7B93'
        };

        this._setupSVGDefs();
        this.resize();
        window.addEventListener('resize', () => this.resize());

        if (typeof ResizeObserver !== 'undefined' && this.canvas?.parentElement) {
            this.resizeObserver = new ResizeObserver(() => this.resize());
            this.resizeObserver.observe(this.canvas.parentElement);
        }
    }

    setEngine(engine) {
        if (engine === 'svg' && (!this.svgElement || !this.d3)) {
            engine = 'canvas';
        }
        this.engine = engine;
        if (this.canvas) this.canvas.classList.toggle('hidden', this.engine !== 'canvas');
        if (this.svgElement) this.svgElement.classList.toggle('hidden', this.engine !== 'svg');
        this.resize();
    }

    _setupSVGDefs() {
        const d3 = this.d3 || window.d3;
        if (!d3 || !this.svgElement) return;

        const svg = d3.select(this.svgElement);
        if (svg.select('defs').empty()) {
            const defs = svg.append('defs');

            // Active Amber Glow
            const amberFilter = defs.append('filter').attr('id', 'search-glow-amber')
                .attr('x', '-25%').attr('y', '-25%').attr('width', '150%').attr('height', '150%');
            amberFilter.append('feGaussianBlur').attr('stdDeviation', '4').attr('result', 'blur');
            const m1 = amberFilter.append('feMerge');
            m1.append('feMergeNode').attr('in', 'blur');
            m1.append('feMergeNode').attr('in', 'SourceGraphic');

            // Emerald Glow
            const emeraldFilter = defs.append('filter').attr('id', 'search-glow-emerald')
                .attr('x', '-25%').attr('y', '-25%').attr('width', '150%').attr('height', '150%');
            emeraldFilter.append('feGaussianBlur').attr('stdDeviation', '4').attr('result', 'blur');
            const m2 = emeraldFilter.append('feMerge');
            m2.append('feMergeNode').attr('in', 'blur');
            m2.append('feMergeNode').attr('in', 'SourceGraphic');

            // Blueprint grid pattern
            const gridPattern = defs.append('pattern')
                .attr('id', 'search-grid-pattern')
                .attr('width', 36).attr('height', 36)
                .attr('patternUnits', 'userSpaceOnUse');
            gridPattern.append('path')
                .attr('d', 'M 36 0 L 0 0 0 36')
                .attr('fill', 'none')
                .attr('stroke', 'rgba(55, 110, 111, 0.12)')
                .attr('stroke-width', 1);
        }
    }

    resize() {
        const parent = this.canvas?.parentElement || this.svgElement?.parentElement;
        const rect = parent ? parent.getBoundingClientRect() : null;
        const dpr = window.devicePixelRatio || 1;
        const w = (rect && rect.width > 0) ? rect.width : 800;
        const h = (rect && rect.height > 0) ? rect.height : 420;

        this.width = Math.max(300, w);
        this.height = Math.max(200, h);

        if (this.canvas) {
            this.canvas.width = this.width * dpr;
            this.canvas.height = this.height * dpr;
            this.ctx?.resetTransform?.();
            this.ctx?.scale(dpr, dpr);
        }

        if (this.svgElement) {
            this.svgElement.setAttribute('width', '100%');
            this.svgElement.setAttribute('height', '100%');
        }

        if (this.lastStep) this.render(this.lastStep);
    }

    render(step) {
        this.lastStep = step;
        if (this.engine === 'svg' && this.svgElement && this.d3) {
            this.renderSVG(step);
        } else {
            this.renderCanvas(step);
        }
    }

    renderSVG(step) {
        const d3 = this.d3 || window.d3;
        if (!d3 || !this.svgElement) return;

        const w = this.width;
        const h = this.height;
        const svg = d3.select(this.svgElement);

        if (!step || !step.array || step.array.length === 0) {
            svg.selectAll('*').remove();
            this._setupSVGDefs();
            svg.append('text')
                .attr('x', w / 2).attr('y', h / 2)
                .attr('text-anchor', 'middle')
                .attr('fill', this.theme.text)
                .attr('font-size', '14px')
                .attr('font-family', 'Inter, sans-serif')
                .text('No array loaded');
            return;
        }

        this._setupSVGDefs();

        let root = svg.select('g.search-root-layer');
        if (root.empty()) {
            root = svg.append('g').attr('class', 'search-root-layer');
            root.append('rect')
                .attr('class', 'search-bg')
                .attr('width', '100%').attr('height', '100%')
                .attr('fill', this.theme.bg);
            root.append('rect')
                .attr('class', 'search-grid-bg')
                .attr('width', '100%').attr('height', '100%')
                .attr('fill', 'url(#search-grid-pattern)')
                .attr('pointer-events', 'none');
        }

        const arr = step.array;
        const n = arr.length;
        const target = step.target;

        // 1. Target Indicator Pill at Top Left
        let targetGroup = root.select('g.search-target-pill');
        if (targetGroup.empty()) {
            targetGroup = root.append('g').attr('class', 'search-target-pill')
                .attr('transform', 'translate(28, 20)');
            targetGroup.append('rect')
                .attr('width', 160).attr('height', 34).attr('rx', 6)
                .attr('fill', '#1C3334')
                .attr('stroke', '#376E6F')
                .attr('stroke-width', 1);
            targetGroup.append('text').attr('class', 'target-label')
                .attr('x', 14).attr('y', 21)
                .attr('fill', '#DA7B93')
                .attr('font-family', '"JetBrains Mono", monospace')
                .attr('font-size', '12px')
                .text('Target:');
            targetGroup.append('text').attr('class', 'target-val')
                .attr('x', 74).attr('y', 22)
                .attr('fill', '#FFFFFF')
                .attr('font-family', '"JetBrains Mono", monospace')
                .attr('font-weight', '700')
                .attr('font-size', '14px');
        }
        targetGroup.select('text.target-val').text(target ?? 'N/A');

        // Dimensions
        const padX = 28;
        const availW = w - padX * 2;
        const gap = n > 30 ? 3 : 6;
        const cellW = Math.max(18, Math.min(64, (availW - (n - 1) * gap) / n));
        const cellH = Math.min(70, Math.max(38, cellW * 1.2));
        const startY = h / 2 - cellH / 2;

        const range = step.range || [0, n - 1];
        const low = range[0];
        const high = range[1];
        const activeIdx = (step.indices && step.indices.length > 0) ? step.indices[0] : (step.currentIndex ?? step.midIndex ?? step.probeIndex);
        const isFound = step.type === 'found';

        let cellsGroup = root.select('g.search-cells-group');
        if (cellsGroup.empty()) {
            cellsGroup = root.append('g').attr('class', 'search-cells-group');
        }

        const data = arr.map((val, idx) => ({ val, idx }));

        const items = cellsGroup.selectAll('g.search-cell-item')
            .data(data, d => d.idx);

        items.exit().remove();

        const enterItems = items.enter().append('g')
            .attr('class', 'search-cell-item');

        enterItems.append('rect')
            .attr('class', 'search-cell-rect')
            .attr('rx', 6).attr('ry', 6);

        enterItems.append('text')
            .attr('class', 'search-cell-val')
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'central')
            .attr('font-family', '"JetBrains Mono", monospace')
            .attr('font-weight', '700');

        enterItems.append('text')
            .attr('class', 'search-cell-idx')
            .attr('text-anchor', 'middle')
            .attr('font-family', '"JetBrains Mono", monospace')
            .attr('font-size', '10px')
            .attr('fill', '#9EABB4');

        const allItems = enterItems.merge(items);

        allItems.each(function(d) {
            const group = d3.select(this);
            const x = padX + d.idx * (cellW + gap);
            const isEliminated = (d.idx < low || d.idx > high);
            const isActive = (d.idx === activeIdx);
            const isMatch = isFound && (d.idx === step.foundIndex);

            let fill = '#1C3334';
            let stroke = '#376E6F';
            let strokeWidth = 1.5;
            let strokeDash = null;
            let opacity = 1;
            let textColor = '#FFFFFF';
            let filter = null;

            if (isMatch) {
                fill = '#0F5132';
                stroke = '#2ED573';
                strokeWidth = 2.5;
                filter = 'url(#search-glow-emerald)';
                textColor = '#2ED573';
            } else if (isActive) {
                fill = '#7C4A03';
                stroke = '#F59E0B';
                strokeWidth = 2.5;
                filter = 'url(#search-glow-amber)';
                textColor = '#F59E0B';
            } else if (isEliminated) {
                fill = '#10171D';
                stroke = 'rgba(55, 110, 111, 0.25)';
                strokeDash = '4 2';
                opacity = 0.35;
                textColor = '#566673';
            }

            group.select('rect.search-cell-rect')
                .attr('x', x)
                .attr('y', startY)
                .attr('width', cellW)
                .attr('height', cellH)
                .attr('fill', fill)
                .attr('stroke', stroke)
                .attr('stroke-width', strokeWidth)
                .attr('stroke-dasharray', strokeDash)
                .attr('opacity', opacity)
                .attr('filter', filter);

            group.select('text.search-cell-val')
                .attr('x', x + cellW / 2)
                .attr('y', startY + cellH / 2)
                .attr('fill', textColor)
                .attr('opacity', opacity)
                .attr('font-size', cellW > 35 ? '13px' : '11px')
                .text(d.val);

            group.select('text.search-cell-idx')
                .attr('x', x + cellW / 2)
                .attr('y', startY + cellH + 16)
                .text(d.idx);
        });

        // 3. Probe Pointer Arrow
        let probeGroup = root.select('g.search-probe-group');
        if (probeGroup.empty()) {
            probeGroup = root.append('g').attr('class', 'search-probe-group');
            probeGroup.append('polygon')
                .attr('points', '0,0 -7,-12 7,-12')
                .attr('fill', '#DA7B93');
        }

        if (activeIdx !== undefined && activeIdx >= 0 && activeIdx < n) {
            const probeX = padX + activeIdx * (cellW + gap) + cellW / 2;
            const probeY = startY - 6;
            probeGroup.style('display', 'block')
                .attr('transform', `translate(${probeX}, ${probeY})`);
        } else {
            probeGroup.style('display', 'none');
        }
    }

    renderCanvas(step) {
        if (!this.ctx) return;
        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;

        ctx.fillStyle = this.theme.bg;
        ctx.fillRect(0, 0, w, h);

        if (!step || !step.array || step.array.length === 0) {
            ctx.fillStyle = this.theme.text;
            ctx.font = '14px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('No array loaded', w / 2, h / 2);
            return;
        }

        const arr = step.array;
        const n = arr.length;
        const target = step.target;

        // Render target indicator pill at top
        ctx.fillStyle = '#1e293b';
        this._roundRect(ctx, 24, 16, 160, 32, 6);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.stroke();

        ctx.fillStyle = this.theme.pointer;
        ctx.font = '12px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`Target: `, 36, 36);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px "JetBrains Mono", monospace';
        ctx.fillText(`${target}`, 88, 36);

        const padX = 24;
        const availW = w - padX * 2;
        const gap = n > 30 ? 3 : 6;
        const cellW = Math.max(18, Math.min(64, (availW - (n - 1) * gap) / n));
        const cellH = Math.min(70, Math.max(38, cellW * 1.2));
        const startY = h / 2 - cellH / 2;

        const range = step.range || [0, n - 1];
        const low = range[0];
        const high = range[1];
        const activeIdx = (step.indices && step.indices.length > 0) ? step.indices[0] : (step.currentIndex ?? step.midIndex ?? step.probeIndex);
        const isFound = step.type === 'found';

        for (let i = 0; i < n; i++) {
            const x = padX + i * (cellW + gap);
            const isEliminated = (i < low || i > high);
            const isActive = (i === activeIdx);
            const isMatch = isFound && (i === step.foundIndex);

            let fill = this.theme.cellDefault;
            let stroke = this.theme.cellBorder;
            let textColor = this.theme.valueText;

            if (isMatch) {
                fill = '#065f46';
                stroke = this.theme.cellFound;
                textColor = '#34d399';
            } else if (isActive) {
                fill = '#78350f';
                stroke = this.theme.cellActive;
                textColor = '#fef3c7';
            } else if (isEliminated) {
                fill = this.theme.cellEliminated;
                stroke = this.theme.cellEliminatedBorder;
                textColor = this.theme.dimText;
            }

            ctx.fillStyle = fill;
            this._roundRect(ctx, x, startY, cellW, cellH, 6);
            ctx.fill();

            ctx.strokeStyle = stroke;
            ctx.lineWidth = isActive || isMatch ? 2 : 1;
            ctx.stroke();

            ctx.fillStyle = textColor;
            ctx.font = cellW > 35 ? 'bold 13px "JetBrains Mono", monospace' : '11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(arr[i], x + cellW / 2, startY + cellH / 2 + 5);

            ctx.fillStyle = isEliminated ? '#334155' : '#94a3b8';
            ctx.font = '10px "JetBrains Mono", monospace';
            ctx.fillText(i, x + cellW / 2, startY + cellH + 16);
        }
    }

    _roundRect(ctx, x, y, w, h, r) {
        if (ctx.roundRect) {
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, r);
            return;
        }
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }
}
