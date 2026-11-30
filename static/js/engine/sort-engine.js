/**
 * AlgoVision - Sorting Visualizer Renderer
 * Dual Engine: High-performance HTML5 Canvas AND D3.js Scalable Vector Graphics (SVG).
 * Displays dynamic animated bars, comparison pointers, value labels, and sorted states.
 */

export class SortVisualizer {
    constructor(canvasElement, svgElement = null) {
        this.canvas = canvasElement;
        this.ctx = canvasElement ? canvasElement.getContext('2d') : null;
        this.svgElement = svgElement || canvasElement?.parentElement?.querySelector('svg.workspace-sort-svg');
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

            // Active Amber Glow Filter
            const amberFilter = defs.append('filter').attr('id', 'sort-glow-amber')
                .attr('x', '-25%').attr('y', '-25%').attr('width', '150%').attr('height', '150%');
            amberFilter.append('feGaussianBlur').attr('stdDeviation', '4').attr('result', 'blur');
            const m1 = amberFilter.append('feMerge');
            m1.append('feMergeNode').attr('in', 'blur');
            m1.append('feMergeNode').attr('in', 'SourceGraphic');

            // Completed Emerald Glow Filter
            const emeraldFilter = defs.append('filter').attr('id', 'sort-glow-emerald')
                .attr('x', '-25%').attr('y', '-25%').attr('width', '150%').attr('height', '150%');
            emeraldFilter.append('feGaussianBlur').attr('stdDeviation', '4').attr('result', 'blur');
            const m2 = emeraldFilter.append('feMerge');
            m2.append('feMergeNode').attr('in', 'blur');
            m2.append('feMergeNode').attr('in', 'SourceGraphic');

            // Blueprint grid pattern
            const gridPattern = defs.append('pattern')
                .attr('id', 'sort-grid-pattern')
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
                .text('Preparing algorithm visualization...');
            return;
        }

        this._setupSVGDefs();

        let root = svg.select('g.sort-root-layer');
        if (root.empty()) {
            root = svg.append('g').attr('class', 'sort-root-layer');
            root.append('rect')
                .attr('class', 'sort-bg')
                .attr('width', '100%').attr('height', '100%')
                .attr('fill', this.theme.bg);
            root.append('rect')
                .attr('class', 'sort-grid-bg')
                .attr('width', '100%').attr('height', '100%')
                .attr('fill', 'url(#sort-grid-pattern)')
                .attr('pointer-events', 'none');
        }

        const arr = step.array;
        const n = arr.length;
        const maxVal = Math.max(...arr, 1);
        const minVal = Math.min(...arr, 0);

        const padX = 35;
        const padBottom = 45;
        const padTop = 50;

        const xBand = d3.scaleBand()
            .domain(d3.range(n))
            .range([padX, w - padX])
            .padding(n > 30 ? 0.08 : (n > 15 ? 0.14 : 0.22));

        const yLinear = d3.scaleLinear()
            .domain([minVal, maxVal])
            .range([h - padBottom, padTop]);

        const sortedSet = new Set(step.sortedIndices || []);
        const activeIndices = new Set(step.indices || []);
        const isSwap = step.type === 'swap' || step.type === 'shift' || step.type === 'overwrite' || step.type === 'heapify-swap' || step.type === 'swap-pivot';

        const data = arr.map((val, idx) => ({ val, idx }));

        let barsGroup = root.select('g.sort-bars-group');
        if (barsGroup.empty()) {
            barsGroup = root.append('g').attr('class', 'sort-bars-group');
        }

        const barItems = barsGroup.selectAll('g.sort-bar-item')
            .data(data, d => d.idx);

        barItems.exit().remove();

        const enterItems = barItems.enter().append('g')
            .attr('class', 'sort-bar-item');

        enterItems.append('rect')
            .attr('class', 'sort-bar-rect')
            .attr('rx', 4).attr('ry', 4);

        enterItems.append('text')
            .attr('class', 'sort-bar-val')
            .attr('text-anchor', 'middle')
            .attr('font-family', '"JetBrains Mono", monospace')
            .attr('font-weight', '700');

        enterItems.append('text')
            .attr('class', 'sort-bar-idx')
            .attr('text-anchor', 'middle')
            .attr('font-family', '"JetBrains Mono", monospace')
            .attr('font-size', '11px')
            .attr('fill', '#9EABB4');

        const allItems = enterItems.merge(barItems);

        allItems.each(function(d) {
            const group = d3.select(this);
            const x = xBand(d.idx);
            const y = yLinear(d.val);
            const barW = xBand.bandwidth();
            const barH = Math.max(12, (h - padBottom) - y);

            let fill = '#1C3334';
            let stroke = '#376E6F';
            let filter = null;

            if (sortedSet.has(d.idx)) {
                fill = '#0F5132';
                stroke = '#2ED573';
                filter = 'url(#sort-glow-emerald)';
            } else if (activeIndices.has(d.idx)) {
                if (isSwap) {
                    fill = '#FF4757';
                    stroke = '#FF4757';
                    filter = 'url(#sort-glow-amber)';
                } else {
                    fill = '#F59E0B';
                    stroke = '#F59E0B';
                    filter = 'url(#sort-glow-amber)';
                }
            } else if (step.pivotIndex === d.idx) {
                fill = '#DA7B93';
                stroke = '#DA7B93';
            }

            group.select('rect.sort-bar-rect')
                .attr('x', x)
                .attr('y', y)
                .attr('width', barW)
                .attr('height', barH)
                .attr('fill', fill)
                .attr('stroke', stroke)
                .attr('stroke-width', activeIndices.has(d.idx) || sortedSet.has(d.idx) ? 2.5 : 1.5)
                .attr('filter', filter);

            const valText = group.select('text.sort-bar-val');
            if (n <= 25) {
                valText.style('display', 'block')
                    .attr('x', x + barW / 2)
                    .attr('y', y - 6)
                    .attr('font-size', barW > 35 ? '13px' : '11px')
                    .attr('fill', activeIndices.has(d.idx) ? '#F59E0B' : '#FFFFFF')
                    .text(d.val);
            } else {
                valText.style('display', 'none');
            }

            const idxText = group.select('text.sort-bar-idx');
            if (n <= 30) {
                idxText.style('display', 'block')
                    .attr('x', x + barW / 2)
                    .attr('y', h - 18)
                    .text(d.idx);
            } else {
                idxText.style('display', 'none');
            }
        });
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

        // Background guidelines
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

            if (sortedSet.has(i)) {
                fillColor = '#0F5132';
                strokeColor = this.theme.sorted;
            } else if (activeIndices.has(i)) {
                if (step.type === 'swap' || step.type === 'shift' || step.type === 'overwrite' || step.type === 'heapify-swap' || step.type === 'swap-pivot') {
                    fillColor = this.theme.swap;
                    strokeColor = '#FFA8A8';
                } else {
                    fillColor = this.theme.compare;
                    strokeColor = '#FFEAA7';
                }
            } else if (step.pivotIndex === i) {
                fillColor = this.theme.pivot;
                strokeColor = '#FFFFFF';
            }

            ctx.fillStyle = fillColor;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(x, y, barWidth, barHeight, [4, 4, 0, 0]) : ctx.rect(x, y, barWidth, barHeight);
            ctx.fill();

            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = activeIndices.has(i) || sortedSet.has(i) ? 2 : 1;
            ctx.stroke();

            if (n <= 25) {
                ctx.fillStyle = this.theme.valueText;
                ctx.font = barWidth > 35 ? 'bold 12px "JetBrains Mono", monospace' : '10px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(val, x + barWidth / 2, y - 6);
            }

            if (n <= 30) {
                ctx.fillStyle = '#9EABB4';
                ctx.font = '10px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(i, x + barWidth / 2, h - 18);
            }
        }
    }
}
