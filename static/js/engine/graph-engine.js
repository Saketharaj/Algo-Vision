/**
 * AlgoVision - Interactive D3.js & SVG Graph Engine
 * 
 * Features:
 * - Crisp vector rendering with dynamic SVG elements, glow filters & markers
 * - D3.js zoom & pan (scaleExtent [0.4, 2.5]) with double-click reset
 * - Smooth drag-and-drop node physics using d3.drag()
 * - Traveling wave dash animation along active traversal edges (stroke-dashoffset)
 * - Interactive modes: MOVE, ADD_NODE, ADD_EDGE, SET_START, SET_TARGET
 * - Presets: network, tree, cycle, disconnected
 * - Color-coded step execution for BFS, DFS, Dijkstra, and A* pathfinding
 * - High-contrast palette: Slate Blue (#2F4454), Deep Teal (#1C3334), Burgundy (#2E151B), Muted Teal (#376E6F), Rose (#DA7B93)
 */

export class GraphVisualizer {
    constructor(element) {
        this.nodes = [];
        this.edges = [];
        this.startNodeId = null;
        this.targetNodeId = null;
        this.mode = 'MOVE'; // 'MOVE', 'ADD_NODE', 'ADD_EDGE', 'SET_START', 'SET_TARGET'

        this.selectedSourceNode = null;
        this.lastStep = null;
        this.nodeRadius = 22;
        this.onGraphModified = null;
        this.d3 = (typeof window !== 'undefined' && window.d3) ? window.d3 : null;
        this.engine = 'svg'; // 'svg' (D3.js vector physics) or 'canvas' (HTML5 Canvas 60 FPS)
        this.canvasElement = document.getElementById('workspace-graph-canvas');
        this.ctx = this.canvasElement ? this.canvasElement.getContext('2d') : null;

        // Custom palette matching AlgoVision Design System
        this.theme = {
            bg: '#16222A',
            nodeDefault: '#1C3334',
            nodeBorder: '#376E6F',
            nodeVisited: '#2E151B',
            nodeVisitedBorder: '#DA7B93',
            nodeActive: '#7C4A03',
            nodeActiveBorder: '#F59E0B',
            nodePath: '#0F5132',
            nodePathBorder: '#2ED573',
            edgeDefault: '#376E6F',
            edgeActive: '#F59E0B',
            edgePath: '#2ED573',
            text: '#FFFFFF',
            subText: '#E5D7CA',
            startRing: '#2ED573',
            targetRing: '#FF4757',
            sourceSelect: '#376E6F',
            sourceSelectBorder: '#DA7B93'
        };

        this._setupContainer(element);
        this._setupD3Elements();
        this._setupInteractions();
        this.loadPreset('network');
        this.resize();

        window.addEventListener('resize', () => this.resize());
        if (typeof ResizeObserver !== 'undefined' && this.svgElement?.parentElement) {
            this.resizeObserver = new ResizeObserver(() => this.resize());
            this.resizeObserver.observe(this.svgElement.parentElement);
        }
    }

    _setupContainer(element) {
        if (!element) {
            console.error('GraphVisualizer: container element not provided.');
            return;
        }

        if (element.tagName && element.tagName.toLowerCase() === 'svg') {
            this.svgElement = element;
        } else {
            // If canvas was passed, hide it and ensure SVG exists in parent
            element.classList.add('hidden');
            let existingSvg = element.parentElement?.querySelector('svg.workspace-graph-svg');
            if (!existingSvg) {
                existingSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                existingSvg.setAttribute('id', 'workspace-graph-svg');
                existingSvg.setAttribute('class', 'workspace-graph-svg');
                element.parentElement?.appendChild(existingSvg);
            }
            this.svgElement = existingSvg;
        }

        const d3 = this.d3 || window.d3;
        if (!d3) {
            console.warn('GraphVisualizer: D3 library not yet loaded on window. Ensure d3.min.js is imported.');
            return;
        }
        this.svg = d3.select(this.svgElement);
    }

    _setupD3Elements() {
        const d3 = this.d3 || window.d3;
        if (!d3 || !this.svg) return;

        this.svg.selectAll('*').remove();

        // 1. Defs & Filters
        const defs = this.svg.append('defs');

        // Active Amber Glow Filter
        const activeFilter = defs.append('filter')
            .attr('id', 'glow-active')
            .attr('x', '-30%').attr('y', '-30%')
            .attr('width', '160%').attr('height', '160%');
        activeFilter.append('feGaussianBlur')
            .attr('stdDeviation', '4')
            .attr('result', 'blur');
        const activeMerge = activeFilter.append('feMerge');
        activeMerge.append('feMergeNode').attr('in', 'blur');
        activeMerge.append('feMergeNode').attr('in', 'SourceGraphic');

        // Shortest Path Emerald Glow Filter
        const pathFilter = defs.append('filter')
            .attr('id', 'glow-path')
            .attr('x', '-30%').attr('y', '-30%')
            .attr('width', '160%').attr('height', '160%');
        pathFilter.append('feGaussianBlur')
            .attr('stdDeviation', '4.5')
            .attr('result', 'blur');
        const pathMerge = pathFilter.append('feMerge');
        pathMerge.append('feMergeNode').attr('in', 'blur');
        pathMerge.append('feMergeNode').attr('in', 'SourceGraphic');

        // Subtle Drop Shadow for Nodes
        const shadowFilter = defs.append('filter')
            .attr('id', 'node-shadow')
            .attr('x', '-20%').attr('y', '-20%')
            .attr('width', '140%').attr('height', '140%');
        shadowFilter.append('feDropShadow')
            .attr('dx', '0')
            .attr('dy', '2')
            .attr('stdDeviation', '3')
            .attr('flood-color', 'rgba(0, 0, 0, 0.45)');

        // Subtle blueprint grid pattern
        const gridPattern = defs.append('pattern')
            .attr('id', 'graph-grid-pattern')
            .attr('width', 36)
            .attr('height', 36)
            .attr('patternUnits', 'userSpaceOnUse');
        gridPattern.append('path')
            .attr('d', 'M 36 0 L 0 0 0 36')
            .attr('fill', 'none')
            .attr('stroke', 'rgba(55, 110, 111, 0.16)')
            .attr('stroke-width', 1);

        // Background Click Surface
        this.bgRect = this.svg.append('rect')
            .attr('class', 'graph-background-surface')
            .attr('width', '100%')
            .attr('height', '100%')
            .attr('fill', this.theme.bg)
            .style('cursor', this.mode === 'MOVE' ? 'grab' : (this.mode === 'ADD_NODE' ? 'crosshair' : 'default'));

        // Root Zoom Group
        this.zoomRoot = this.svg.append('g').attr('class', 'graph-zoom-root');

        // Vector blueprint grid rect inside zoomRoot so it scales and pans with D3 physics
        this.zoomRoot.append('rect')
            .attr('class', 'graph-grid-canvas')
            .attr('x', -3000)
            .attr('y', -3000)
            .attr('width', 8000)
            .attr('height', 8000)
            .attr('fill', 'url(#graph-grid-pattern)')
            .attr('pointer-events', 'none');

        // Layers inside zoom root
        this.edgesLayer = this.zoomRoot.append('g').attr('class', 'graph-edges-layer');
        this.previewLayer = this.zoomRoot.append('g').attr('class', 'graph-preview-layer');
        this.nodesLayer = this.zoomRoot.append('g').attr('class', 'graph-nodes-layer');

        // Empty state message
        this.emptyMsg = this.zoomRoot.append('text')
            .attr('class', 'graph-empty-message')
            .attr('text-anchor', 'middle')
            .attr('fill', this.theme.subText)
            .attr('font-size', '14px')
            .attr('font-family', 'Inter, sans-serif')
            .attr('display', 'none')
            .text('Graph is empty. Click "Add Node" to place nodes or select a preset.');
    }

    _setupInteractions() {
        const d3 = this.d3 || window.d3;
        if (!d3 || !this.svg) return;

        // 1. D3 Zoom & Pan Behavior
        this.zoomBehavior = d3.zoom()
            .scaleExtent([0.4, 2.5])
            .filter((event) => {
                // In non-MOVE modes, disable background panning to avoid dragging conflicts
                if (this.mode !== 'MOVE') return false;
                // Don't pan if clicking directly on a node
                if (event.target && event.target.closest('.graph-node')) return false;
                return (!event.ctrlKey || event.type === 'wheel') && !event.button;
            })
            .on('zoom', (event) => {
                this.zoomTransform = event.transform;
                this.zoomRoot.attr('transform', event.transform);
            });

        this.svg.call(this.zoomBehavior);

        // Double-click background to smoothly reset zoom
        this.svg.on('dblclick.zoom', (event) => {
            if (event.target.closest('.graph-node')) return;
            this.resetZoom();
        });

        // 2. SVG Background Click for ADD_NODE and deselect
        this.svg.on('click', (event) => {
            if (event.target.closest('.graph-node')) return;

            if (this.mode === 'ADD_NODE') {
                const [x, y] = d3.pointer(event, this.zoomRoot.node());
                this.addNode(x, y);
            } else if (this.mode === 'ADD_EDGE') {
                // Clicking background cancels source selection
                if (this.selectedSourceNode) {
                    this.selectedSourceNode = null;
                    this._clearPreviewLine();
                    this.render(this.lastStep);
                }
            }
        });

        // 3. Mousemove for edge drawing preview
        this.svg.on('mousemove', (event) => {
            if (this.mode === 'ADD_EDGE' && this.selectedSourceNode) {
                const [x, y] = d3.pointer(event, this.zoomRoot.node());
                this._drawPreviewLine(x, y);
            }
        });
    }

    resetZoom() {
        const d3 = this.d3 || window.d3;
        if (!d3 || !this.svg || !this.zoomBehavior) return;
        this.svg.transition().duration(400).call(
            this.zoomBehavior.transform,
            d3.zoomIdentity
        );
    }

    zoomIn() {
        const d3 = this.d3 || window.d3;
        if (!d3 || !this.svg || !this.zoomBehavior) return;
        this.svg.transition().duration(300).call(
            this.zoomBehavior.scaleBy,
            1.3
        );
    }

    zoomOut() {
        const d3 = this.d3 || window.d3;
        if (!d3 || !this.svg || !this.zoomBehavior) return;
        this.svg.transition().duration(300).call(
            this.zoomBehavior.scaleBy,
            0.75
        );
    }

    _drawPreviewLine(targetX, targetY) {
        const src = this.nodes.find(n => n.id === this.selectedSourceNode);
        if (!src) return;

        let line = this.previewLayer.select('line.graph-preview-edge');
        if (line.empty()) {
            line = this.previewLayer.append('line')
                .attr('class', 'graph-preview-edge')
                .attr('stroke', this.theme.edgeActive)
                .attr('stroke-width', 2.5)
                .attr('stroke-dasharray', '6 4')
                .attr('pointer-events', 'none');
        }

        line.attr('x1', src.x)
            .attr('y1', src.y)
            .attr('x2', targetX)
            .attr('y2', targetY);
    }

    _clearPreviewLine() {
        this.previewLayer.selectAll('*').remove();
    }

    setMode(mode) {
        this.mode = mode;
        this.selectedSourceNode = null;
        this._clearPreviewLine();

        if (this.bgRect) {
            const cursorMap = {
                MOVE: 'grab',
                ADD_NODE: 'crosshair',
                ADD_EDGE: 'pointer',
                SET_START: 'pointer',
                SET_TARGET: 'pointer'
            };
            this.bgRect.style('cursor', cursorMap[mode] || 'default');
        }

        this.render(this.lastStep);
    }

    setStartNode(id) {
        this.startNodeId = id;
        this.render(this.lastStep);
        if (this.onGraphModified) this.onGraphModified();
    }

    setTargetNode(id) {
        this.targetNodeId = id;
        this.render(this.lastStep);
        if (this.onGraphModified) this.onGraphModified();
    }

    setEngine(engine) {
        this.engine = engine;
        if (!this.canvasElement) {
            this.canvasElement = document.getElementById('workspace-graph-canvas');
            this.ctx = this.canvasElement ? this.canvasElement.getContext('2d') : null;
        }
        if (this.canvasElement) this.canvasElement.classList.toggle('hidden', engine !== 'canvas');
        if (this.svgElement) this.svgElement.classList.toggle('hidden', engine !== 'svg');
        this.resize();
    }

    resize() {
        const parent = this.svgElement?.parentElement || this.canvasElement?.parentElement;
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const w = rect.width > 0 ? rect.width : (parent.clientWidth || 800);
        const h = rect.height > 0 ? rect.height : 420;

        this.width = Math.max(300, w);
        this.height = Math.max(200, h);

        if (this.svgElement) {
            this.svgElement.setAttribute('width', '100%');
            this.svgElement.setAttribute('height', '100%');
        }

        if (!this.canvasElement) {
            this.canvasElement = document.getElementById('workspace-graph-canvas');
            this.ctx = this.canvasElement ? this.canvasElement.getContext('2d') : null;
        }

        if (this.canvasElement) {
            this.canvasElement.width = this.width * dpr;
            this.canvasElement.height = this.height * dpr;
            this.ctx?.resetTransform?.();
            this.ctx?.scale(dpr, dpr);
        }

        if (this.emptyMsg) {
            this.emptyMsg.attr('x', this.width / 2).attr('y', this.height / 2);
        }

        this.render(this.lastStep);
    }

    loadPreset(name) {
        if (name === 'network') {
            this.nodes = [
                { id: 'A', label: 'A', x: 90, y: 170 },
                { id: 'B', label: 'B', x: 230, y: 75 },
                { id: 'C', label: 'C', x: 230, y: 265 },
                { id: 'D', label: 'D', x: 390, y: 75 },
                { id: 'E', label: 'E', x: 390, y: 265 },
                { id: 'F', label: 'F', x: 530, y: 170 }
            ];
            this.edges = [
                { from: 'A', to: 'B', weight: 4 },
                { from: 'A', to: 'C', weight: 2 },
                { from: 'B', to: 'C', weight: 1 },
                { from: 'B', to: 'D', weight: 5 },
                { from: 'C', to: 'E', weight: 8 },
                { from: 'C', to: 'D', weight: 10 },
                { from: 'D', to: 'E', weight: 2 },
                { from: 'D', to: 'F', weight: 6 },
                { from: 'E', to: 'F', weight: 3 }
            ];
            this.startNodeId = 'A';
            this.targetNodeId = 'F';
        } else if (name === 'tree') {
            this.nodes = [
                { id: 'A', label: 'A', x: 320, y: 55 },
                { id: 'B', label: 'B', x: 190, y: 145 },
                { id: 'C', label: 'C', x: 450, y: 145 },
                { id: 'D', label: 'D', x: 120, y: 260 },
                { id: 'E', label: 'E', x: 250, y: 260 },
                { id: 'F', label: 'F', x: 380, y: 260 },
                { id: 'G', label: 'G', x: 510, y: 260 }
            ];
            this.edges = [
                { from: 'A', to: 'B', weight: 3 },
                { from: 'A', to: 'C', weight: 4 },
                { from: 'B', to: 'D', weight: 2 },
                { from: 'B', to: 'E', weight: 5 },
                { from: 'C', to: 'F', weight: 1 },
                { from: 'C', to: 'G', weight: 6 }
            ];
            this.startNodeId = 'A';
            this.targetNodeId = 'E';
        } else if (name === 'cycle') {
            this.nodes = [
                { id: '1', label: '1', x: 170, y: 95 },
                { id: '2', label: '2', x: 330, y: 65 },
                { id: '3', label: '3', x: 470, y: 145 },
                { id: '4', label: '4', x: 430, y: 280 },
                { id: '5', label: '5', x: 230, y: 290 }
            ];
            this.edges = [
                { from: '1', to: '2', weight: 3 },
                { from: '2', to: '3', weight: 4 },
                { from: '3', to: '4', weight: 2 },
                { from: '4', to: '5', weight: 5 },
                { from: '5', to: '1', weight: 1 },
                { from: '2', to: '5', weight: 7 }
            ];
            this.startNodeId = '1';
            this.targetNodeId = '4';
        } else if (name === 'disconnected') {
            this.nodes = [
                { id: 'A', label: 'A', x: 130, y: 110 },
                { id: 'B', label: 'B', x: 250, y: 110 },
                { id: 'C', label: 'C', x: 190, y: 230 },
                { id: 'X', label: 'X', x: 420, y: 160 },
                { id: 'Y', label: 'Y', x: 540, y: 160 }
            ];
            this.edges = [
                { from: 'A', to: 'B', weight: 3 },
                { from: 'B', to: 'C', weight: 2 },
                { from: 'C', to: 'A', weight: 4 },
                { from: 'X', to: 'Y', weight: 1 }
            ];
            this.startNodeId = 'A';
            this.targetNodeId = 'Y';
        }

        this.lastStep = null;
        this.resetZoom();
        this.render();
        if (this.onGraphModified) this.onGraphModified();
    }

    clearGraph() {
        this.nodes = [];
        this.edges = [];
        this.startNodeId = null;
        this.targetNodeId = null;
        this.lastStep = null;
        this._clearPreviewLine();
        this.render();
        if (this.onGraphModified) this.onGraphModified();
    }

    addNode(x, y) {
        const nextLetter = String.fromCharCode(65 + this.nodes.length);
        const id = this.nodes.some(n => n.id === nextLetter) ? `N${this.nodes.length + 1}` : nextLetter;
        this.nodes.push({ id, label: id, x: Math.round(x), y: Math.round(y) });

        if (!this.startNodeId) this.startNodeId = id;
        else if (!this.targetNodeId) this.targetNodeId = id;

        this.render(this.lastStep);
        if (this.onGraphModified) this.onGraphModified();
    }

    addEdge(fromId, toId, weight = 1) {
        if (fromId === toId) return;
        const exists = this.edges.some(e =>
            (e.from === fromId && e.to === toId) || (!e.directed && e.from === toId && e.to === fromId)
        );
        if (exists) return;

        this.edges.push({ from: fromId, to: toId, weight: Number(weight) || 1 });
        this.render(this.lastStep);
        if (this.onGraphModified) this.onGraphModified();
    }

    _handleNodeClick(event, node) {
        event.stopPropagation();

        if (this.mode === 'SET_START') {
            this.setStartNode(node.id);
        } else if (this.mode === 'SET_TARGET') {
            this.setTargetNode(node.id);
        } else if (this.mode === 'ADD_EDGE') {
            if (!this.selectedSourceNode) {
                this.selectedSourceNode = node.id;
                this.render(this.lastStep);
            } else {
                if (this.selectedSourceNode !== node.id) {
                    const weightStr = prompt('Enter edge weight (e.g. 1-99):', '3');
                    if (weightStr !== null) {
                        const w = parseInt(weightStr, 10) || 1;
                        this.addEdge(this.selectedSourceNode, node.id, w);
                    }
                }
                this.selectedSourceNode = null;
                this._clearPreviewLine();
                this.render(this.lastStep);
            }
        }
    }

    _updatePositions() {
        const nodeMap = new Map(this.nodes.map(n => [n.id, n]));

        // 1. Update node group transforms
        this.nodesLayer.selectAll('g.graph-node')
            .attr('transform', d => `translate(${d.x}, ${d.y})`);

        // 2. Update edge lines
        this.edgesLayer.selectAll('g.graph-edge-group').each(function(edge) {
            const u = nodeMap.get(edge.from);
            const v = nodeMap.get(edge.to);
            if (!u || !v) return;

            const group = d3.select(this);
            group.selectAll('line.graph-edge-line, line.graph-edge-hitarea, line.graph-edge-pulse')
                .attr('x1', u.x).attr('y1', u.y)
                .attr('x2', v.x).attr('y2', v.y);

            const midX = (u.x + v.x) / 2;
            const midY = (u.y + v.y) / 2;
            group.select('g.graph-weight-group')
                .attr('transform', `translate(${midX}, ${midY})`);
        });
    }

    render(step = this.lastStep) {
        this.lastStep = step;
        if (this.engine === 'canvas') {
            this.renderCanvas(step);
            return;
        }
        const d3 = this.d3 || window.d3;
        if (!d3 || !this.svg) return;

        // Empty state check
        if (this.nodes.length === 0) {
            this.emptyMsg.attr('display', 'block');
            this.edgesLayer.selectAll('*').remove();
            this.nodesLayer.selectAll('*').remove();
            return;
        } else {
            this.emptyMsg.attr('display', 'none');
        }

        const nodeMap = new Map(this.nodes.map(n => [n.id, n]));

        // Parse Step Context
        const activeNode = step?.activeNode;
        const activeEdge = step?.activeEdge;
        const visitedSet = new Set(step?.visitedNodes || []);
        const finalPath = step?.finalPath || [];
        const finalPathSet = new Set(finalPath);
        const pathEdges = new Set();
        for (let i = 0; i < finalPath.length - 1; i++) {
            pathEdges.add(`${finalPath[i]}->${finalPath[i + 1]}`);
            pathEdges.add(`${finalPath[i + 1]}->${finalPath[i]}`);
        }

        // =====================================================================
        // 1. EDGES DATA JOIN
        // =====================================================================
        const validEdges = this.edges.filter(e => nodeMap.has(e.from) && nodeMap.has(e.to));

        const edgeGroups = this.edgesLayer.selectAll('g.graph-edge-group')
            .data(validEdges, d => `${d.from}->${d.to}`);

        edgeGroups.exit().remove();

        const edgeEnter = edgeGroups.enter().append('g')
            .attr('class', 'graph-edge-group');

        // Transparent hit area for easy hover/clicking
        edgeEnter.append('line')
            .attr('class', 'graph-edge-hitarea')
            .attr('stroke', 'transparent')
            .attr('stroke-width', 16);

        // Base Edge Line
        edgeEnter.append('line')
            .attr('class', 'graph-edge-line');

        // Traveling Dash Pulse Line (for active edge traversal wave)
        edgeEnter.append('line')
            .attr('class', 'graph-edge-pulse')
            .style('display', 'none');

        // Edge Weight Badge Group
        const weightGroup = edgeEnter.append('g')
            .attr('class', 'graph-weight-group');
        weightGroup.append('rect')
            .attr('class', 'graph-weight-rect')
            .attr('x', -11).attr('y', -8)
            .attr('width', 22).attr('height', 16)
            .attr('rx', 4)
            .attr('fill', this.theme.nodeDefault)
            .attr('stroke', this.theme.nodeBorder)
            .attr('stroke-width', 1);
        weightGroup.append('text')
            .attr('class', 'graph-weight-text')
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'central')
            .attr('fill', this.theme.subText)
            .attr('font-size', '11px')
            .attr('font-weight', '600')
            .attr('font-family', '"JetBrains Mono", monospace');

        const allEdges = edgeEnter.merge(edgeGroups);

        allEdges.each((edge, idx, nodes) => {
            const u = nodeMap.get(edge.from);
            const v = nodeMap.get(edge.to);
            const group = d3.select(nodes[idx]);

            const isPathEdge = pathEdges.has(`${edge.from}->${edge.to}`);
            const isActiveEdge = activeEdge && (
                (activeEdge[0] === edge.from && activeEdge[1] === edge.to) ||
                (activeEdge[0] === edge.to && activeEdge[1] === edge.from)
            );

            // Set coordinates
            group.selectAll('line.graph-edge-hitarea, line.graph-edge-line, line.graph-edge-pulse')
                .attr('x1', u.x).attr('y1', u.y)
                .attr('x2', v.x).attr('y2', v.y);

            // Position Weight Badge at midpoint
            const midX = (u.x + v.x) / 2;
            const midY = (u.y + v.y) / 2;
            group.select('g.graph-weight-group')
                .attr('transform', `translate(${midX}, ${midY})`);
            group.select('text.graph-weight-text')
                .text(edge.weight ?? 1);

            // Edge Styling
            const baseLine = group.select('line.graph-edge-line');
            const pulseLine = group.select('line.graph-edge-pulse');

            if (isPathEdge) {
                baseLine
                    .attr('stroke', this.theme.edgePath)
                    .attr('stroke-width', 4)
                    .attr('stroke-linecap', 'round')
                    .attr('filter', 'url(#glow-path)');
                pulseLine.style('display', 'none');
            } else if (isActiveEdge) {
                baseLine
                    .attr('stroke', this.theme.edgeActive)
                    .attr('stroke-width', 3)
                    .attr('stroke-linecap', 'round')
                    .attr('filter', 'url(#glow-active)');
                
                // Show traveling wave dash animation along active edge
                pulseLine
                    .style('display', 'block')
                    .attr('stroke', '#FFFFFF')
                    .attr('stroke-width', 3.5)
                    .attr('stroke-dasharray', '8 6')
                    .attr('stroke-linecap', 'round')
                    .attr('class', 'graph-edge-pulse edge-traveling-wave');
            } else {
                baseLine
                    .attr('stroke', this.theme.edgeDefault)
                    .attr('stroke-width', 2.2)
                    .attr('stroke-linecap', 'round')
                    .attr('filter', null);
                pulseLine.style('display', 'none');
            }
        });

        // =====================================================================
        // 2. NODES DATA JOIN
        // =====================================================================
        const nodeGroups = this.nodesLayer.selectAll('g.graph-node')
            .data(this.nodes, d => d.id);

        nodeGroups.exit().remove();

        const nodeEnter = nodeGroups.enter().append('g')
            .attr('class', 'graph-node');

        // Drag Behavior
        const self = this;
        const dragBehavior = d3.drag()
            .filter((event) => self.mode === 'MOVE' && !event.button)
            .on('start', function(event, d) {
                d3.select(this).raise();
            })
            .on('drag', function(event, d) {
                d.x = Math.round(event.x);
                d.y = Math.round(event.y);
                self._updatePositions();
            })
            .on('end', function(event, d) {
                if (self.onGraphModified) self.onGraphModified();
            });

        nodeEnter.call(dragBehavior);
        nodeEnter.on('click', (event, d) => this._handleNodeClick(event, d));

        // Start / Target Outer Indicator Ring
        nodeEnter.append('circle')
            .attr('class', 'graph-node-ring')
            .attr('r', this.nodeRadius + 4)
            .attr('fill', 'none')
            .attr('stroke-width', 2.5);

        // Main Node Circle
        nodeEnter.append('circle')
            .attr('class', 'graph-node-circle')
            .attr('r', this.nodeRadius)
            .attr('filter', 'url(#node-shadow)');

        // Node Label
        nodeEnter.append('text')
            .attr('class', 'graph-node-label')
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'central')
            .attr('font-size', '13px')
            .attr('font-weight', '700')
            .attr('font-family', '"JetBrains Mono", monospace')
            .attr('pointer-events', 'none');

        // Distance / Heuristic Score Pill (for Dijkstra / A*)
        const distGroup = nodeEnter.append('g')
            .attr('class', 'graph-dist-pill')
            .attr('transform', `translate(0, ${-this.nodeRadius - 13})`)
            .style('display', 'none');
        distGroup.append('rect')
            .attr('class', 'graph-dist-rect')
            .attr('x', -18).attr('y', -8)
            .attr('width', 36).attr('height', 16)
            .attr('rx', 4)
            .attr('fill', this.theme.nodeDefault)
            .attr('stroke', this.theme.nodeBorder)
            .attr('stroke-width', 1);
        distGroup.append('text')
            .attr('class', 'graph-dist-text')
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'central')
            .attr('fill', '#38BDF8')
            .attr('font-size', '10px')
            .attr('font-weight', '600')
            .attr('font-family', '"JetBrains Mono", monospace');

        const allNodes = nodeEnter.merge(nodeGroups);

        allNodes.each((node, idx, elements) => {
            const group = d3.select(elements[idx]);
            const isStart = node.id === this.startNodeId;
            const isTarget = node.id === this.targetNodeId;
            const isActive = node.id === activeNode;
            const isVisited = visitedSet.has(node.id);
            const isPath = finalPathSet.has(node.id);
            const isSelectedSource = node.id === this.selectedSourceNode;

            group.attr('transform', `translate(${node.x}, ${node.y})`);

            // 1. Ring indicator
            const ring = group.select('circle.graph-node-ring');
            if (isStart) {
                ring.style('display', 'block')
                    .attr('stroke', this.theme.startRing)
                    .attr('stroke-dasharray', '5 3');
            } else if (isTarget) {
                ring.style('display', 'block')
                    .attr('stroke', this.theme.targetRing)
                    .attr('stroke-dasharray', '5 3');
            } else {
                ring.style('display', 'none');
            }

            // 2. Node Circle Styling
            const circle = group.select('circle.graph-node-circle');
            let fill = this.theme.nodeDefault;
            let stroke = this.theme.nodeBorder;
            let strokeWidth = 2;
            let filter = 'url(#node-shadow)';

            if (isPath) {
                fill = this.theme.nodePath;
                stroke = this.theme.nodePathBorder;
                strokeWidth = 3;
                filter = 'url(#glow-path)';
            } else if (isActive) {
                fill = this.theme.nodeActive;
                stroke = this.theme.nodeActiveBorder;
                strokeWidth = 3;
                filter = 'url(#glow-active)';
            } else if (isVisited) {
                fill = this.theme.nodeVisited;
                stroke = this.theme.nodeVisitedBorder;
                strokeWidth = 2.2;
            } else if (isSelectedSource) {
                fill = this.theme.sourceSelect;
                stroke = this.theme.sourceSelectBorder;
                strokeWidth = 3;
            }

            circle
                .attr('fill', fill)
                .attr('stroke', stroke)
                .attr('stroke-width', strokeWidth)
                .attr('filter', filter);

            // 3. Label Text
            group.select('text.graph-node-label')
                .attr('fill', this.theme.text)
                .text(node.label);

            // 4. Distance / Score Pill
            const distGroup = group.select('g.graph-dist-pill');
            if (step && step.distances && step.distances[node.id] !== undefined) {
                const dVal = step.distances[node.id] === Infinity ? '∞' : step.distances[node.id];
                distGroup.style('display', 'block');
                distGroup.select('text.graph-dist-text').text(`d:${dVal}`);
            } else if (step && step.fScore && step.fScore[node.id] !== undefined) {
                const fVal = step.fScore[node.id] === Infinity ? '∞' : step.fScore[node.id];
                distGroup.style('display', 'block');
                distGroup.select('text.graph-dist-text').text(`f:${fVal}`);
            } else {
                distGroup.style('display', 'none');
            }
        });
    }

    renderCanvas(step) {
        if (!this.canvasElement) {
            this.canvasElement = document.getElementById('workspace-graph-canvas');
            this.ctx = this.canvasElement ? this.canvasElement.getContext('2d') : null;
        }
        if (!this.ctx || !this.canvasElement) return;

        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;

        ctx.clearRect(0, 0, w, h);

        // 1. Blueprint Background
        ctx.fillStyle = this.theme.bg;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(55, 110, 111, 0.12)';
        ctx.lineWidth = 1;
        const gridSize = 36;
        ctx.beginPath();
        for (let x = 0; x <= w; x += gridSize) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
        }
        for (let y = 0; y <= h; y += gridSize) {
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
        }
        ctx.stroke();

        if (this.nodes.length === 0) {
            ctx.fillStyle = this.theme.text;
            ctx.font = '14px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Graph is empty. Use controls above to add nodes.', w / 2, h / 2);
            return;
        }

        const nodeMap = new Map(this.nodes.map(n => [n.id, n]));
        const activeNode = step?.activeNode;
        const activeEdge = step?.activeEdge;
        const visitedSet = new Set(step?.visitedNodes || []);
        const finalPath = step?.finalPath || [];
        const finalPathSet = new Set(finalPath);
        const pathEdges = new Set();
        for (let i = 0; i < finalPath.length - 1; i++) {
            pathEdges.add(`${finalPath[i]}-${finalPath[i+1]}`);
            pathEdges.add(`${finalPath[i+1]}-${finalPath[i]}`);
        }

        // 2. Edges
        this.edges.forEach(edge => {
            const u = nodeMap.get(edge.from);
            const v = nodeMap.get(edge.to);
            if (!u || !v) return;

            const isPathEdge = pathEdges.has(`${edge.from}-${edge.to}`);
            const isActiveEdge = activeEdge && (
                (activeEdge.from === edge.from && activeEdge.to === edge.to) ||
                (activeEdge.from === edge.to && activeEdge.to === edge.from)
            );

            ctx.beginPath();
            ctx.moveTo(u.x, u.y);
            ctx.lineTo(v.x, v.y);

            if (isPathEdge) {
                ctx.strokeStyle = this.theme.edgePath;
                ctx.lineWidth = 4;
            } else if (isActiveEdge) {
                ctx.strokeStyle = this.theme.edgeActive;
                ctx.lineWidth = 3.5;
            } else {
                ctx.strokeStyle = this.theme.edgeDefault;
                ctx.lineWidth = 2;
            }
            ctx.stroke();

            // Edge Weight Badge
            const mx = (u.x + v.x) / 2;
            const my = (u.y + v.y) / 2;
            ctx.fillStyle = '#1C3334';
            ctx.strokeStyle = '#376E6F';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(mx, my, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = this.theme.subText;
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(edge.weight || 1), mx, my);
        });

        // 3. Nodes
        this.nodes.forEach(node => {
            const isStart = node.id === this.startNodeId;
            const isTarget = node.id === this.targetNodeId;
            const isPath = finalPathSet.has(node.id);
            const isActive = activeNode === node.id;
            const isVisited = visitedSet.has(node.id);
            const isSelected = node.id === this.selectedSourceNode;

            // Outer ring
            if (isStart) {
                ctx.strokeStyle = this.theme.startRing;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(node.x, node.y, this.nodeRadius + 6, 0, Math.PI * 2);
                ctx.stroke();
            } else if (isTarget) {
                ctx.strokeStyle = this.theme.targetRing;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(node.x, node.y, this.nodeRadius + 6, 0, Math.PI * 2);
                ctx.stroke();
            }

            let fill = this.theme.nodeDefault;
            let stroke = this.theme.nodeBorder;
            let strokeWidth = 2;

            if (isPath) {
                fill = this.theme.nodePath;
                stroke = this.theme.nodePathBorder;
                strokeWidth = 3;
            } else if (isActive) {
                fill = this.theme.nodeActive;
                stroke = this.theme.nodeActiveBorder;
                strokeWidth = 3;
            } else if (isVisited) {
                fill = this.theme.nodeVisited;
                stroke = this.theme.nodeVisitedBorder;
                strokeWidth = 2.2;
            } else if (isSelected) {
                fill = this.theme.sourceSelect;
                stroke = this.theme.sourceSelectBorder;
                strokeWidth = 3;
            }

            ctx.fillStyle = fill;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = strokeWidth;
            ctx.beginPath();
            ctx.arc(node.x, node.y, this.nodeRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Label
            ctx.fillStyle = this.theme.text;
            ctx.font = 'bold 12px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(node.label, node.x, node.y);

            // Distance / Score Pill
            let distText = null;
            if (step && step.distances && step.distances[node.id] !== undefined) {
                const dVal = step.distances[node.id] === Infinity ? '∞' : step.distances[node.id];
                distText = `d:${dVal}`;
            } else if (step && step.fScore && step.fScore[node.id] !== undefined) {
                const fVal = step.fScore[node.id] === Infinity ? '∞' : step.fScore[node.id];
                distText = `f:${fVal}`;
            }

            if (distText) {
                ctx.fillStyle = '#1C3334';
                ctx.strokeStyle = '#DA7B93';
                ctx.lineWidth = 1;
                const pillW = 34;
                const pillH = 14;
                const px = node.x - pillW / 2;
                const py = node.y + this.nodeRadius + 3;
                ctx.fillRect(px, py, pillW, pillH);
                ctx.strokeRect(px, py, pillW, pillH);

                ctx.fillStyle = '#DA7B93';
                ctx.font = '9px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(distText, node.x, py + pillH / 2);
            }
        });
    }
}
