const minimumItemCount = 1;
const unmeasurableRowHeight = 0;

interface FirstViewMetrics {
    columns: number;
    gridTop: number;
    rowHeight: number;
    viewportHeight: number;
}

const countFirstViewItems = ({ columns, gridTop, rowHeight, viewportHeight }: FirstViewMetrics): number => {
    if (columns < minimumItemCount || rowHeight <= unmeasurableRowHeight) {
        return minimumItemCount;
    }

    const visibleHeight = Math.max(viewportHeight - gridTop, rowHeight);

    return columns * Math.ceil(visibleHeight / rowHeight);
};

export { countFirstViewItems };
