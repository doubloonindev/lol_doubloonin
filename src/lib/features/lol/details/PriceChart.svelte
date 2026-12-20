<script lang="ts">
    import { Line } from 'svelte-chartjs';
    import {
        Chart as ChartJS,
        Title,
        Tooltip,
        Legend,
        LineElement,
        LinearScale,
        PointElement,
        TimeScale,
        type ChartOptions 
    } from 'chart.js';
    import 'chartjs-adapter-date-fns'; 

    ChartJS.register(Title, Tooltip, Legend, LineElement, LinearScale, PointElement, TimeScale);

    type DataPoint = { recorded_at: string; price?: number };

    let { data = [] }: { data: DataPoint[] } = $props();

    type Timeframe = '1D' | '1W' | '1M' | '1Y' | 'ALL';
    let activeTimeframe = $state<Timeframe>('ALL');

    // ✨ 1. Extract minTime calculation so it can be shared between the Data and the Options
    let minTime = $derived.by(() => {
        if (activeTimeframe === 'ALL') return undefined;
        const now = new Date().getTime();
        const timeframes = {
            '1D': 24 * 60 * 60 * 1000,
            '1W': 7 * 24 * 60 * 60 * 1000,
            '1M': 30 * 24 * 60 * 60 * 1000,
            '1Y': 365 * 24 * 60 * 60 * 1000,
        };
        return now - timeframes[activeTimeframe];
    });

    // ✨ 2. Filter and Interpolate the Data
    let chartData = $derived.by(() => {
        // Map and sort the raw data first
        let mappedData = data.map(point => {
            const safeDateStr = point.recorded_at.replace(/\.\d+/, '').replace(' ', 'T');
            return { x: new Date(safeDateStr).getTime(), y: Number(point.price) };
        }).sort((a, b) => a.x - b.x);

        if (minTime) {
            // Find where our timeframe boundary cuts through the data
            const firstInsideIdx = mappedData.findIndex(p => p.x >= (minTime as number));

            if (firstInsideIdx > 0) {
                // The line crosses the boundary! Calculate the exact Y value at the boundary.
                const p1 = mappedData[firstInsideIdx - 1];
                const p2 = mappedData[firstInsideIdx];
                
                const ratio = p2.x === p1.x ? 0 : ((minTime as number) - p1.x) / (p2.x - p1.x);
                const interpolatedY = p1.y + ratio * (p2.y - p1.y);

                // Slice the array and inject the interpolated point so the Y-axis scales properly
                mappedData = [
                    { x: minTime as number, y: interpolatedY },
                    ...mappedData.slice(firstInsideIdx)
                ];
            } else if (firstInsideIdx === -1) {
                // No data in this timeframe
                mappedData = [];
            }
        }

        return {
            datasets: [
                {
                    label: 'Price (DBL)',
                    data: mappedData,
                    borderColor: '#d4af37', 
                    backgroundColor: 'rgba(212, 175, 55, 0.1)',
                    borderWidth: 2,
                    tension: 0, 
                    
                    // ✨ THE FIX: Hide static dots, enable hover dots, and span any missing data gaps
                    pointRadius: 0, 
                    pointHoverRadius: 5,
                    spanGaps: true,

                    pointBackgroundColor: '#d4af37',
                    pointBorderColor: '#030712',
                }
            ]
        };
    });

    let chartOptions = $derived<ChartOptions<'line'>>({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                mode: 'nearest',
                intersect: false,
                axis: 'x',
                backgroundColor: 'rgba(10, 10, 15, 0.9)',
                titleColor: '#8b949e',
                bodyColor: '#d4af37',
                borderColor: 'rgba(255, 255, 255, 0.05)',
                borderWidth: 1,
                padding: 10,
            }
        },
        scales: {
            x: {
                type: 'time', 
                min: minTime, // ✨ 3. Use the shared minTime variable
                time: { tooltipFormat: 'MMM d, h:mm a', displayFormats: { day: 'MMM d', hour: 'MMM d, h a' } },
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: '#8b949e', maxTicksLimit: 8 }
            },
            y: {
                type: 'linear',
                display: true,
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: '#d4af37' },
                border: { display: false }
            }
        }
    });

    let crosshairX: number | null = null;
    const crosshairPlugin = {
        id: 'crosshair_price',
        afterEvent: (chart: any, args: any) => {
            const { type, x, y } = args.event;
            const { left, right, top, bottom } = chart.chartArea;
            if (type === 'mousemove' && x >= left && x <= right && y >= top && y <= bottom) {
                crosshairX = x;
            } else if (type === 'mouseout') {
                crosshairX = null; 
            }
        },
        afterDraw: (chart: any) => {
            if (crosshairX !== null) {
                const ctx = chart.ctx;
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(crosshairX, chart.chartArea.top);
                ctx.lineTo(crosshairX, chart.chartArea.bottom);
                ctx.lineWidth = 1;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'; 
                ctx.stroke();
                ctx.restore();
            }
        }
    };
</script>

<div class="chart-header">
    <h3 class="chart-title">Price History</h3>
    <div class="filter-controls">
        {#each ['1D', '1W', '1M', '1Y', 'ALL'] as tf}
            <button 
                class="filter-btn" 
                class:active={activeTimeframe === tf} 
                onclick={() => activeTimeframe = tf as Timeframe}
            >
                {tf}
            </button>
        {/each}
    </div>
</div>

<div class="chart-wrapper">
    {#if data.length > 0}
        <Line data={chartData} options={chartOptions} plugins={[crosshairPlugin]} />
    {:else}
        <div class="empty-state">No price history available.</div>
    {/if}
</div>

<style>
    .chart-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .chart-title { margin: 0; font-size: 1.1rem; color: #e5e7eb; }
    .filter-controls { display: flex; gap: 8px; }
    .filter-btn {
        background: transparent; border: 1px solid rgba(255, 255, 255, 0.1);
        color: #8b949e; border-radius: 6px; padding: 4px 12px; font-size: 0.75rem;
        font-weight: 600; cursor: pointer; transition: all 0.2s ease;
    }
    .filter-btn:hover { background: rgba(255, 255, 255, 0.05); color: #e5e7eb; }
    .filter-btn.active { background: rgba(212, 175, 55, 0.15); border-color: #d4af37; color: #d4af37; }
    .chart-wrapper {
        width: 100%; height: 300px; background: rgba(10, 10, 15, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 12px;
        padding: 16px; box-sizing: border-box; display: flex;
        align-items: center; justify-content: center;
    }
    .empty-state { color: #8b949e; font-style: italic; }
</style>