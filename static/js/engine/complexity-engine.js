/**
 * AlgoVision - Algorithmic Complexity Calculation & Empirical Derivation Engine
 * Generates mathematical expansions and empirical comparisons for all 15 algorithms
 * based on input parameters (N, |V|, |E|) and recorded execution operations.
 */

export class ComplexityEngine {
    static getDerivation(algoId, N = 10, metrics = {}, step = {}) {
        const n = Math.max(2, Number(N) || 10);
        const comps = metrics.comparisons ?? 0;
        const swaps = metrics.swaps ?? 0;
        const ops = metrics.operations ?? (comps + swaps);

        const log2N = Math.log2(n);
        const nLogN = n * log2N;
        const nSquared = n * n;
        const nPairs = (n * (n - 1)) / 2;

        switch (algoId) {
            case 'quick-sort':
                return {
                    timePill: 'Time: O(N log N) Avg | O(N²) Worst',
                    spacePill: 'Space: O(log N) Call Stack',
                    params: `Array Size: <strong>N = ${n}</strong> elements<br>Pivot Strategy: Median / Middle element partition`,
                    formula: `Best/Avg: O(N log₂ N) = ${n} × log₂(${n}) ≈ ${n} × ${log2N.toFixed(2)} = <strong>${nLogN.toFixed(1)}</strong> ops<br>Worst: O(N²) = N(N - 1)/2 = <strong>${nPairs}</strong> comparisons`,
                    metrics: `Comparisons: <strong>${comps}</strong><br>Partition Swaps: <strong>${swaps}</strong><br>Total Operations: <strong>${ops}</strong>`,
                    analysis: `Empirical Constant: <strong>c ≈ ${(ops / Math.max(1, nLogN)).toFixed(2)}×</strong> of theoretical N log₂ N.<br>Auxiliary Space: <strong>⌈log₂(${n})⌉ = ${Math.ceil(log2N)}</strong> stack frames (In-Place).`
                };

            case 'merge-sort':
                const depth = Math.ceil(log2N);
                const theoreticalMerge = n * depth;
                return {
                    timePill: 'Time: O(N log N) Guaranteed',
                    spacePill: 'Space: O(N) Auxiliary Buffer',
                    params: `Array Size: <strong>N = ${n}</strong> elements<br>Divide-and-Conquer Tree Depth: <strong>⌈log₂(${n})⌉ = ${depth}</strong> levels`,
                    formula: `Strict Invariant: O(N log₂ N) for all distributions.<br>Work per Level: ${n} merge operations.<br>Theoretical Ops: ${n} × ${depth} = <strong>${theoreticalMerge}</strong> operations`,
                    metrics: `Comparisons: <strong>${comps}</strong><br>Merge Writes: <strong>${swaps}</strong><br>Total Operations: <strong>${ops}</strong>`,
                    analysis: `Empirical Ratio: <strong>${(ops / Math.max(1, theoreticalMerge)).toFixed(2)}×</strong> of theoretical bound.<br>Auxiliary Space: <strong>O(N) = ${n}</strong> elements buffer allocated.`
                };

            case 'bubble-sort':
                return {
                    timePill: 'Time: O(N²) Worst/Avg | O(N) Best',
                    spacePill: 'Space: O(1) Auxiliary (In-Place)',
                    params: `Array Size: <strong>N = ${n}</strong> elements<br>Adjacent Pair Scans: N - 1 passes`,
                    formula: `Worst/Avg Comparisons: Σ(i = 1 to N - 1) = N(N - 1)/2<br>= (${n} × ${n - 1}) / 2 = <strong>${nPairs}</strong> maximum comparisons.<br>Best Case (Sorted): <strong>O(N) = ${n - 1}</strong> comparisons`,
                    metrics: `Comparisons: <strong>${comps}</strong><br>Adjacent Swaps: <strong>${swaps}</strong><br>Total Operations: <strong>${ops}</strong>`,
                    analysis: `Scanned <strong>${Math.round((comps / Math.max(1, nPairs)) * 100)}%</strong> of maximum pairwise combinations.<br>Auxiliary Space: <strong>O(1)</strong> zero extra memory allocated.`
                };

            case 'selection-sort':
                return {
                    timePill: 'Time: O(N²) Invariant',
                    spacePill: 'Space: O(1) Auxiliary (In-Place)',
                    params: `Array Size: <strong>N = ${n}</strong> elements<br>Unsorted Subarray Minimum Extractions: ${n - 1} passes`,
                    formula: `Strict Invariant: O(N²) = N(N - 1)/2 = <strong>${nPairs}</strong> comparisons.<br>Swaps: At most N - 1 = <strong>${n - 1}</strong> swaps (1 swap per pass).`,
                    metrics: `Comparisons: <strong>${comps}</strong> (Expected: ${nPairs})<br>Min Swaps: <strong>${swaps}</strong><br>Total Operations: <strong>${ops}</strong>`,
                    analysis: `Comparison count is deterministic regardless of array ordering.<br>Auxiliary Space: <strong>O(1)</strong> in-place pointer memory.`
                };

            case 'insertion-sort':
                const avgInsert = nPairs / 2;
                return {
                    timePill: 'Time: O(N²) Worst | O(N) Best',
                    spacePill: 'Space: O(1) Auxiliary (In-Place)',
                    params: `Array Size: <strong>N = ${n}</strong> elements<br>Incremental Insertion into Sorted Partition`,
                    formula: `Worst (Reversed): O(N²) = <strong>${nPairs}</strong> shifts.<br>Avg (Random): N(N - 1)/4 = <strong>${avgInsert.toFixed(1)}</strong> shifts.<br>Best (Sorted): <strong>O(N) = ${n - 1}</strong> comparisons.`,
                    metrics: `Comparisons: <strong>${comps}</strong><br>Array Shifts / Writes: <strong>${swaps}</strong><br>Total Operations: <strong>${ops}</strong>`,
                    analysis: `Adaptive performance: Highly efficient on nearly sorted data.<br>Auxiliary Space: <strong>O(1)</strong> in-place shifting.`
                };

            case 'heap-sort':
                const buildHeap = 2 * n;
                const heapTime = buildHeap + nLogN;
                return {
                    timePill: 'Time: O(N log N) Guaranteed',
                    spacePill: 'Space: O(1) Auxiliary (In-Place)',
                    params: `Array Size: <strong>N = ${n}</strong> elements<br>Implicit Complete Binary Tree Structure`,
                    formula: `Phase 1 (Build Max-Heap): O(N) ≈ 2 × ${n} = <strong>${buildHeap}</strong> ops.<br>Phase 2 (N Sift-Downs): O(N log₂ N) ≈ ${n} × ${log2N.toFixed(2)} = <strong>${nLogN.toFixed(1)}</strong> ops.<br>Total Bound: <strong>${heapTime.toFixed(1)}</strong> operations.`,
                    metrics: `Comparisons: <strong>${comps}</strong><br>Heap Sift Swaps: <strong>${swaps}</strong><br>Total Operations: <strong>${ops}</strong>`,
                    analysis: `Empirical Constant: <strong>c ≈ ${(ops / Math.max(1, heapTime)).toFixed(2)}×</strong><br>Auxiliary Space: <strong>O(1)</strong> in-place array heap.`
                };

            case 'counting-sort':
                return {
                    timePill: 'Time: O(N + K) Linear',
                    spacePill: 'Space: O(K) Frequency Buffer',
                    params: `Array Size: <strong>N = ${n}</strong> elements<br>Non-Comparison Key Distribution`,
                    formula: `Linear Time Bound: O(N + K) where K = max(A) - min(A) + 1.<br>Pass 1: Frequency histogram tally (N ops).<br>Pass 2: Prefix sum accumulation (K ops).<br>Pass 3: Stable output placement (N ops).`,
                    metrics: `Element Comparisons: <strong>0</strong> (Non-comparison algorithm)<br>Frequency Tally & Output Writes: <strong>${swaps || ops}</strong>`,
                    analysis: `Breaks the Ω(N log N) comparison sort barrier!<br>Auxiliary Space: <strong>O(K)</strong> count buffer allocated.`
                };

            case 'binary-search':
                const maxProbes = Math.floor(log2N) + 1;
                return {
                    timePill: 'Time: O(log N) Logarithmic',
                    spacePill: 'Space: O(1) Iterative Pointers',
                    params: `Sorted Array Size: <strong>N = ${n}</strong> elements<br>Search Target: <strong>${step.target ?? 42}</strong>`,
                    formula: `Logarithmic Bound: O(log₂ N) = ⌊log₂(${n})⌋ + 1 = <strong>${maxProbes}</strong> max probes.<br>Interval Equation: Range halved each step: N / 2ᵏ = 1 ⇒ k = log₂(N).`,
                    metrics: `Binary Probe Probes: <strong>${comps || ops}</strong> comparisons<br>Theoretical Maximum: <strong>${maxProbes}</strong> probes`,
                    analysis: `Probe efficiency: Found or resolved target in <strong>≤ ${maxProbes}</strong> checks.<br>Auxiliary Space: <strong>O(1)</strong> pointers (low, mid, high).`
                };

            case 'linear-search':
                const avgLinear = ((n + 1) / 2).toFixed(1);
                return {
                    timePill: 'Time: O(N) Linear',
                    spacePill: 'Space: O(1) Index Pointer',
                    params: `Array Size: <strong>N = ${n}</strong> elements<br>Search Target: <strong>${step.target ?? 42}</strong>`,
                    formula: `Best Case: <strong>O(1)</strong> (target at index 0).<br>Average Case: (N + 1)/2 = <strong>${avgLinear}</strong> comparisons.<br>Worst Case: <strong>O(N) = ${n}</strong> comparisons.`,
                    metrics: `Sequential Probes: <strong>${comps || ops}</strong> comparisons<br>Percent of Array Scanned: <strong>${Math.round(((comps || ops) / n) * 100)}%</strong>`,
                    analysis: `Unordered array lookup requirement.<br>Auxiliary Space: <strong>O(1)</strong> single traversal pointer.`
                };

            case 'jump-search':
                const blockSize = Math.max(1, Math.floor(Math.sqrt(n)));
                const maxJumpOps = (n / blockSize + (blockSize - 1)).toFixed(1);
                return {
                    timePill: 'Time: O(√N) Sub-Linear',
                    spacePill: 'Space: O(1) Block Pointers',
                    params: `Sorted Array Size: <strong>N = ${n}</strong> elements<br>Optimal Block Step: <strong>m = ⌊√${n}⌋ = ${blockSize}</strong> elements`,
                    formula: `Sub-linear Bound: O(√N)<br>Max Operations: (N / m) + (m - 1) = (${n} / ${blockSize}) + ${blockSize - 1} ≈ <strong>${maxJumpOps}</strong> probes.`,
                    metrics: `Block Jumps + Backward Linear Scan: <strong>${comps || ops}</strong> probes`,
                    analysis: `Bridges linear scan O(N) and binary search O(log N).<br>Auxiliary Space: <strong>O(1)</strong> block step pointers.`
                };

            case 'interpolation-search':
                const avgInterp = Math.log2(Math.max(1.1, log2N)).toFixed(2);
                return {
                    timePill: 'Time: O(log log N) Avg | O(N) Worst',
                    spacePill: 'Space: O(1) Position Pointers',
                    params: `Uniform Sorted Array: <strong>N = ${n}</strong> elements<br>Probe Target: <strong>${step.target ?? 42}</strong>`,
                    formula: `Average Bound on Uniform Data: O(log₂ log₂ N) ≈ <strong>${avgInterp}</strong> probes.<br>Position Estimate: pos = low + [(target - A[low]) × (high - low)] / (A[high] - A[low]).`,
                    metrics: `Interpolated Probes: <strong>${comps || ops}</strong> comparisons`,
                    analysis: `Significantly outperforms Binary Search on uniformly spaced values.<br>Auxiliary Space: <strong>O(1)</strong> arithmetic probe formula.`
                };

            case 'bfs':
                const vBFS = step.visitedNodes?.length ? Math.max(step.visitedNodes.length, 6) : 6;
                return {
                    timePill: 'Time: O(|V| + |E|) Linear Graph',
                    spacePill: 'Space: O(|V|) Queue Buffer',
                    params: `Graph Vertices: <strong>|V| = ${vBFS}</strong> nodes<br>Graph Traversal: FIFO Breadth Queue`,
                    formula: `Linear Graph Bound: O(|V| + |E|)<br>Every reachable vertex is dequeued once: <strong>|V| ops</strong>.<br>Every incident edge examined once in adjacency list: <strong>2|E| ops</strong>.`,
                    metrics: `Visited Vertices: <strong>${step.visitedNodes?.length || vBFS}</strong><br>Inspected Edges: <strong>${ops}</strong> operations`,
                    analysis: `Guarantees shortest path in unweighted graphs.<br>Auxiliary Space: <strong>O(|V|)</strong> FIFO queue buffer and visited set.`
                };

            case 'dfs':
                const vDFS = step.visitedNodes?.length ? Math.max(step.visitedNodes.length, 6) : 6;
                return {
                    timePill: 'Time: O(|V| + |E|) Linear Graph',
                    spacePill: 'Space: O(|V|) Call Stack',
                    params: `Graph Vertices: <strong>|V| = ${vDFS}</strong> nodes<br>Graph Traversal: LIFO Recursion Stack`,
                    formula: `Linear Graph Bound: O(|V| + |E|)<br>Explores as deep as possible along each branch before backtracking.<br>Every reachable node and edge visited exactly once.`,
                    metrics: `Visited Vertices: <strong>${step.visitedNodes?.length || vDFS}</strong><br>Branch Traversal / Backtracks: <strong>${ops}</strong> ops`,
                    analysis: `Depth-first path exploration and cycle discovery.<br>Auxiliary Space: <strong>O(|V|)</strong> maximum call stack depth.`
                };

            case 'dijkstra':
                const vDij = step.visitedNodes?.length ? Math.max(step.visitedNodes.length, 6) : 6;
                const dijBound = (vDij * Math.log2(vDij)).toFixed(1);
                return {
                    timePill: 'Time: O((|V| + |E|) log |V|)',
                    spacePill: 'Space: O(|V|) Distance Table',
                    params: `Graph Vertices: <strong>|V| = ${vDij}</strong> nodes<br>Edge Relaxations: Non-negative weights`,
                    formula: `Priority Queue Bound: O((|V| + |E|) log₂ |V|)<br>Vertex Extractions: |V| min-priority extractions.<br>Edge Relaxations: |E| updates if dist[u] + weight(u,v) < dist[v].`,
                    metrics: `Settled Nodes: <strong>${step.visitedNodes?.length || vDij}</strong><br>Edge Relaxations: <strong>${ops}</strong> operations`,
                    analysis: `Optimal shortest path via greedy edge relaxation.<br>Auxiliary Space: <strong>O(|V|)</strong> distance hash map and parent pointers.`
                };

            case 'a-star':
                const vAStar = step.visitedNodes?.length ? Math.max(step.visitedNodes.length, 6) : 6;
                return {
                    timePill: 'Time: O(|E|) Heuristic Guided',
                    spacePill: 'Space: O(|V|) Open & Closed Sets',
                    params: `Graph Vertices: <strong>|V| = ${vAStar}</strong> nodes<br>Heuristic: Euclidean Distance h(n) = √((Δx)² + (Δy)²)`,
                    formula: `Evaluation Function: f(n) = g(n) + h(n)<br>g(n): Exact shortest path cost from start to node n.<br>h(n): Admissible Euclidean straight-line distance to goal.`,
                    metrics: `Expanded Nodes: <strong>${step.visitedNodes?.length || vAStar}</strong><br>Heuristic Evaluations: <strong>${ops}</strong> operations`,
                    analysis: `Admissible heuristic guarantees optimal shortest path while pruning unpromising branches.<br>Auxiliary Space: <strong>O(|V|)</strong> priority open set.`
                };

            default:
                return {
                    timePill: 'Time: O(N log N)',
                    spacePill: 'Space: O(1)',
                    params: `Input Size: N = ${n}`,
                    formula: `Asymptotic time bound: O(N log N)`,
                    metrics: `Operations: ${ops}`,
                    analysis: `Standard asymptotic growth.`
                };
        }
    }
}
