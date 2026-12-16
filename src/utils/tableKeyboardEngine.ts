export type TableNavDirection = 'next' | 'prev' | 'down' | 'up';

export interface NextTableCellResult {
  row: number;
  col: number;
  autoAddedRow?: boolean;
}

/**
 * Calculates next cell target for spreadsheet/table keyboard navigation.
 * Tab advances right (wrapping to next row), Shift+Tab moves backward,
 * Enter advances down (with auto-row expansion on the final row).
 */
export function computeNextTableCellLocation(
  current: { row: number; col: number },
  rowCount: number,
  colCount: number,
  direction: TableNavDirection
): NextTableCellResult {
  const safeRowCount = Math.max(1, rowCount);
  const safeColCount = Math.max(1, colCount);

  if (direction === 'next') {
    if (current.col + 1 < safeColCount) {
      return { row: current.row, col: current.col + 1 };
    }
    if (current.row + 1 < safeRowCount) {
      return { row: current.row + 1, col: 0 };
    }
    // Final cell: auto-expand a new row
    return { row: current.row + 1, col: 0, autoAddedRow: true };
  }

  if (direction === 'prev') {
    if (current.col - 1 >= 0) {
      return { row: current.row, col: current.col - 1 };
    }
    if (current.row - 1 >= 0) {
      return { row: current.row - 1, col: safeColCount - 1 };
    }
    return { row: 0, col: 0 };
  }

  if (direction === 'down') {
    if (current.row + 1 < safeRowCount) {
      return { row: current.row + 1, col: current.col };
    }
    // Bottom row: auto-expand new row
    return { row: current.row + 1, col: current.col, autoAddedRow: true };
  }

  if (direction === 'up') {
    return { row: Math.max(0, current.row - 1), col: current.col };
  }

  return { row: current.row, col: current.col };
}
