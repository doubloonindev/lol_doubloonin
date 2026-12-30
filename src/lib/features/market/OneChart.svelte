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
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import type { DataPoint } from '$lib/types/market';

    ChartJS.register(Title, Tooltip, Legend, LineElement, LinearScale, PointElement, TimeScale);

    let {
        title = 'Asset History',
        priceData = [],
        payoutData = [],
        priceKey = 'price',
        payoutKey = 'payout',
        priceColor = '#165b33', // Deep emerald ink
        payoutColor = '#7c2d12', // Deep rust/sepia ink
        currentPrice = undefined
    }: {
        title?: string;
        priceData: DataPoint[];
        payoutData: DataPoint[];
        priceKey?: string;
        payoutKey?: string;
        priceColor?: string;
        payoutColor?: string;
        currentPrice?: number;
    } = $props();

    type Timeframe = '1D' | '1W' | '1M' | '1Y' | 'ALL';
    let activeTimeframe = $state<Timeframe>('ALL');

    let showPrice = $state(true);
    let showPayout = $state(true);

    let minTime = $derived.by(() => {
        if (activeTimeframe === 'ALL') return undefined;
        const now = new Date().getTime();
        const timeframes = {
            '1D': 24 * 60 * 60 * 1000,
            '1W': 7 * 24 * 60 * 60 * 1000,
            '1M': 30 * 24 * 60 * 60 * 1000,
            '1Y': 365 * 24 * 60 * 60 * 1000
        };
        return now - timeframes[activeTimeframe];
    });

    function darkenForParchment(hex: string, maxLuminance = 0.3): string {
        const clean = hex.trim().replace('#', '');
        const full =
            clean.length === 3
                ? clean
                      .split('')
                      .map((c) => c + c)
                      .join('')
                : clean;

        if (!/^[0-9a-fA-F]{6}$/.test(full)) return hex;

        const r = parseInt(full.slice(0, 2), 16);
        const g = parseInt(full.slice(2, 4), 16);
        const b = parseInt(full.slice(4, 6), 16);

        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum <= maxLuminance) return `#${full}`;

        const scale = maxLuminance / lum;
        const toHex = (n: number) =>
            Math.max(0, Math.min(255, Math.round(n * scale)))
                .toString(16)
                .padStart(2, '0');

        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    let inkPriceColor = $derived(darkenForParchment(priceColor, 0.28));
    let inkPayoutColor = $derived(
        payoutColor === '#9ca3af' ? '#6b3d14' : darkenForParchment(payoutColor, 0.32)
    );

    function processData(data: DataPoint[], key: string, liveValue?: number) {
        let mappedData = data
            .map((point) => {
                const safeDateStr = point.recorded_at.replace(/\.\d+/, '').replace(' ', 'T');
                return { x: new Date(safeDateStr).getTime(), y: Number(point[key]) };
            })
            .sort((a, b) => a.x - b.x);

        const hasLiveValue =
            liveValue !== undefined && liveValue !== null && !Number.isNaN(Number(liveValue));

        if (mappedData.length > 0) {
            const lastPoint = mappedData[mappedData.length - 1];
            const now = new Date().getTime();
            const trailingY = hasLiveValue ? Number(liveValue) : lastPoint.y;

            if (lastPoint.x < now) {
                mappedData.push({ x: now, y: trailingY });
            } else if (lastPoint.y !== trailingY) {
                mappedData.push({ x: lastPoint.x + 1, y: trailingY });
            }
        } else if (hasLiveValue) {
            mappedData.push({ x: new Date().getTime(), y: Number(liveValue) });
        }

        if (minTime) {
            const firstInsideIdx = mappedData.findIndex((p) => p.x >= (minTime as number));
            if (firstInsideIdx > 0) {
                const p1 = mappedData[firstInsideIdx - 1];
                const p2 = mappedData[firstInsideIdx];
                const ratio = p2.x === p1.x ? 0 : ((minTime as number) - p1.x) / (p2.x - p1.x);
                const interpolatedY = p1.y + ratio * (p2.y - p1.y);
                mappedData = [
                    { x: minTime as number, y: interpolatedY },
                    ...mappedData.slice(firstInsideIdx)
                ];
            } else if (firstInsideIdx === -1) {
                mappedData = [];
            }
        }
        return mappedData;
    }

    let chartData = $derived.by(() => {
        const datasets = [];

        if (showPrice && (priceData.length > 0 || currentPrice !== undefined)) {
            datasets.push({
                label: 'Price',
                data: processData(priceData, priceKey, currentPrice),
                borderColor: inkPriceColor,
                backgroundColor: `${inkPriceColor}1F`,
                borderWidth: 2.5,
                tension: 0,
                pointRadius: 0,
                pointHoverRadius: 5,
                spanGaps: true,
                pointBackgroundColor: inkPriceColor,
                pointBorderColor: '#f8ead2',
                yAxisID: 'y'
            });
        }

        if (showPayout && payoutData.length > 0) {
            datasets.push({
                label: 'Payout Yield',
                data: processData(payoutData, payoutKey),
                borderColor: inkPayoutColor,
                backgroundColor: `${inkPayoutColor}1F`,
                borderWidth: 2,
                borderDash: [5, 4],
                tension: 0,
                pointRadius: 0,
                pointHoverRadius: 5,
                spanGaps: true,
                pointBackgroundColor: inkPayoutColor,
                pointBorderColor: '#f8ead2',
                yAxisID: 'y1'
            });
        }

        return { datasets };
    });

    let chartOptions = $derived<ChartOptions<'line'>>({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                mode: 'index',
                intersect: false,
                backgroundColor: 'rgba(29, 19, 12, 0.96)',
                titleColor: '#d6be96',
                bodyColor: '#f8ead2',
                borderColor: 'rgba(212, 175, 55, 0.5)',
                borderWidth: 1,
                padding: 10
            }
        },
        scales: {
            x: {
                type: 'time',
                min: minTime,
                time: {
                    tooltipFormat: 'MMM d, h:mm a',
                    displayFormats: { day: 'MMM d', hour: 'MMM d, h a' }
                },
                grid: { color: 'rgba(74, 42, 16, 0.14)' },
                ticks: {
                    color: '#3a2210',
                    maxTicksLimit: 8,
                    font: { family: "'EB Garamond', Georgia, serif", size: 13, weight: 600 }
                },
                border: { color: 'rgba(74, 42, 16, 0.3)' }
            },
            y: {
                type: 'linear',
                display: showPrice,
                position: 'left',
                grid: { color: 'rgba(74, 42, 16, 0.14)' },
                ticks: {
                    color: '#2b180a',
                    font: { family: "'EB Garamond', Georgia, serif", size: 13, weight: 700 }
                },
                border: { display: false }
            },
            y1: {
                type: 'linear',
                display: showPayout,
                position: 'right',
                grid: { drawOnChartArea: false },
                ticks: {
                    color: inkPayoutColor,
                    font: { family: "'EB Garamond', Georgia, serif", size: 13, weight: 700 }
                },
                border: { display: false }
            }
        }
    });

    let crosshairX: number | null = null;
    const crosshairPlugin = {
        id: 'crosshair_combined',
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
                ctx.setLineDash([4, 4]);
                ctx.moveTo(crosshairX, chart.chartArea.top);
                ctx.lineTo(crosshairX, chart.chartArea.bottom);
                ctx.lineWidth = 1;
                ctx.strokeStyle = 'rgba(74, 42, 16, 0.45)';
                ctx.stroke();
                ctx.restore();
            }
        }
    };
</script>

<Parchment padding="md" variant={2} class="chart-parchment">
    <div class="chart-header">
        <div class="header-left">
            <h3 class="chart-title">{title}</h3>

            <div class="dataset-toggles">
                <button
                    type="button"
                    class="toggle-btn"
                    class:active={showPrice}
                    style:--swatch={inkPriceColor}
                    onclick={() => (showPrice = !showPrice)}
                >
                    <span class="swatch"></span>
                    Price
                </button>
                <button
                    type="button"
                    class="toggle-btn"
                    class:active={showPayout}
                    style:--swatch={inkPayoutColor}
                    onclick={() => (showPayout = !showPayout)}
                >
                    <span class="swatch dashed"></span>
                    Payout
                </button>
            </div>
        </div>

        <div class="filter-controls">
            {#each ['1D', '1W', '1M', '1Y', 'ALL'] as tf}
                <button
                    type="button"
                    class="filter-btn"
                    class:active={activeTimeframe === tf}
                    onclick={() => (activeTimeframe = tf as Timeframe)}
                >
                    {tf}
                </button>
            {/each}
        </div>
    </div>

    <div class="chart-wrapper">
        {#if priceData.length > 0 || payoutData.length > 0 || currentPrice !== undefined}
            <Line data={chartData} options={chartOptions} plugins={[crosshairPlugin]} />
        {:else}
            <div class="empty-state">No chart data available.</div>
        {/if}
    </div>
</Parchment>

<style>
    .chart-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-bottom: 0.75rem;
        margin-bottom: 0.85rem;
        border-bottom: 1.5px solid rgba(74, 42, 16, 0.35);
        flex-wrap: wrap;
        gap: 12px;
    }

    .header-left {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 14px;
    }

    .chart-title {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1.35rem;
        font-weight: 700;
        color: #2b180a;
    }

    .dataset-toggles,
    .filter-controls {
        display: flex;
        gap: 6px;
    }

    .filter-controls {
        background: rgba(36, 19, 7, 0.12);
        border: 1px solid rgba(36, 19, 7, 0.3);
        padding: 3px;
        border-radius: 7px;
    }

    .filter-btn,
    .toggle-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: transparent;
        border: 1px solid rgba(74, 42, 16, 0.35);
        color: #4a2c14;
        border-radius: 5px;
        padding: 4px 11px;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.88rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }

    .filter-btn {
        border-color: transparent;
        padding: 3px 10px;
    }

    .filter-btn:hover,
    .toggle-btn:hover {
        background: rgba(74, 42, 16, 0.12);
        color: #241307;
    }

    .filter-btn.active {
        background: rgba(29, 19, 12, 0.94);
        border-color: rgba(212, 175, 55, 0.55);
        color: #f5cf76;
    }

    .toggle-btn.active {
        background: rgba(74, 42, 16, 0.14);
        border-color: var(--swatch);
        color: #241307;
    }

    .swatch {
        width: 12px;
        height: 2.5px;
        background: var(--swatch);
        border-radius: 2px;
        opacity: 0.45;
    }

    .swatch.dashed {
        background: repeating-linear-gradient(
            90deg,
            var(--swatch) 0 4px,
            transparent 4px 7px
        );
    }

    .toggle-btn.active .swatch {
        opacity: 1;
    }

    .chart-wrapper {
        width: 100%;
        height: 300px;
        padding: 4px 4px 0;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .empty-state {
        font-family: 'EB Garamond', Georgia, serif;
        color: #543218;
        font-style: italic;
        font-size: 1.05rem;
    }
</style>