import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { ClinicEmptyState, ClinicLoading } from './ClinicUI'

const defaultRowId = (row, index) => row?.id || row?.uuid || row?.codigo || index

const resolveSortValue = (column, row) => {
  if (typeof column.sortValue === 'function') return column.sortValue(row)
  if (typeof column.accessor === 'function') return column.accessor(row)
  if (column.key) return row?.[column.key]
  return null
}

const compareValues = (a, b) => {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1

  const numA = Number(a)
  const numB = Number(b)
  if (a !== '' && b !== '' && Number.isFinite(numA) && Number.isFinite(numB)) {
    return numA - numB
  }

  const dateA = a instanceof Date ? a.getTime() : Date.parse(a)
  const dateB = b instanceof Date ? b.getTime() : Date.parse(b)
  if (Number.isFinite(dateA) && Number.isFinite(dateB) && /[-/:T]/.test(String(a)) && /[-/:T]/.test(String(b))) {
    return dateA - dateB
  }

  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' })
}

export default function ClinicDataTable({
  data = [],
  columns = [],
  loading = false,
  loadingLabel = 'Carregando registros...',
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription = 'Ajuste os filtros ou cadastre um novo registro.',
  emptyIcon,
  getRowId = defaultRowId,
  onRowClick,
  rowClassName = '',
  minWidth = '900px',
  maxHeight = null,
  stickyHeader = false,
  pageSize: initialPageSize = 10,
  pageSizeOptions = [10, 20, 50],
  hidePagination = false,
  initialSort = null,
}) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [sort, setSort] = useState(initialSort)

  useEffect(() => {
    setPage(1)
  }, [data, pageSize])

  const sortedData = useMemo(() => {
    if (!sort?.key) return data
    const column = columns.find((item) => item.key === sort.key)
    if (!column) return data

    return data
      .map((row, index) => ({ row, index }))
      .sort((a, b) => {
        const result = compareValues(resolveSortValue(column, a.row), resolveSortValue(column, b.row))
        return (result || a.index - b.index) * (sort.direction === 'desc' ? -1 : 1)
      })
      .map((entry) => entry.row)
  }, [columns, data, sort])

  const total = sortedData.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pagedData = hidePagination
    ? sortedData
    : sortedData.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const changeSort = (column) => {
    if (column.sortable === false || !column.key) return
    setPage(1)
    setSort((current) => {
      if (current?.key !== column.key) return { key: column.key, direction: 'asc' }
      if (current.direction === 'asc') return { key: column.key, direction: 'desc' }
      return null
    })
  }

  if (loading) return <ClinicLoading label={loadingLabel} />
  if (!data.length) return <ClinicEmptyState title={emptyTitle} description={emptyDescription} icon={emptyIcon} />

  const start = total ? (currentPage - 1) * pageSize + 1 : 0
  const end = hidePagination ? total : Math.min(currentPage * pageSize, total)

  return (
    <div className="overflow-hidden">
      <div className="overflow-auto" style={maxHeight ? { maxHeight } : undefined}>
        <table className="w-full border-collapse text-left" style={{ minWidth }}>
          <thead className={`${stickyHeader ? 'sticky top-0 z-10' : ''} bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400`}>
            <tr>
              {columns.map((column) => {
                const active = sort?.key === column.key
                const SortIcon = active ? (sort.direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
                return (
                  <th
                    key={column.key || column.header}
                    className={`${column.headerClassName || column.className || ''} px-3 py-3 first:pl-4 last:pr-4`}
                  >
                    {column.sortable === false || !column.key ? (
                      column.header
                    ) : (
                      <button
                        type="button"
                        onClick={() => changeSort(column)}
                        className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider transition hover:text-slate-700 ${active ? 'text-[#0757f2]' : ''}`}
                      >
                        {column.header}
                        <SortIcon className="h-3 w-3" />
                      </button>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pagedData.map((row, rowIndex) => {
              const className = typeof rowClassName === 'function' ? rowClassName(row) : rowClassName
              return (
                <tr
                  key={getRowId(row, rowIndex)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`${onRowClick ? 'cursor-pointer ' : ''}bg-white transition hover:bg-blue-50/40 ${className || ''}`}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key || column.header}
                      className={`${column.className || ''} px-3 py-3 first:pl-4 last:pr-4`}
                    >
                      {typeof column.cell === 'function'
                        ? column.cell(row)
                        : typeof column.accessor === 'function'
                          ? column.accessor(row)
                          : row?.[column.key]}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {!hidePagination && (
        <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[10px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span>{start}–{end} de {total} registros</span>
            <label className="flex items-center gap-1.5">
              <span>Por página</span>
              <select
                value={pageSize}
                onChange={(event) => setPageSize(Number(event.target.value))}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 outline-none"
              >
                {[...new Set([...pageSizeOptions, initialPageSize])].sort((a, b) => a - b).map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:text-[#0757f2] disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Página anterior"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-20 text-center font-semibold text-slate-700">
              Página {currentPage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-blue-200 hover:text-[#0757f2] disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Próxima página"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
