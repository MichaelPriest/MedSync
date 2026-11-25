import { useEffect, useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react'

const defaultPageSizes = [10, 25, 50, 100]

const alignClass = (align) => {
  if (align === 'right') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

export default function DataTable({
  data = [],
  columns = [],
  loading = false,
  searchable = true,
  searchPlaceholder = 'Buscar...',
  emptyMessage = 'Nenhum registro encontrado.',
  pageSize = 10,
  pageSizeOptions = defaultPageSizes,
  getRowId,
  toolbar,
  className = '',
  getRowClassName,
  caption = 'Tabela de registros',
}) {
  const [sorting, setSorting] = useState([])
  const [globalFilter, setGlobalFilter] = useState('')
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize })

  const safeData = useMemo(() => Array.isArray(data) ? data : [], [data])
  const safeColumns = useMemo(() => Array.isArray(columns) ? columns : [], [columns])

  const table = useReactTable({
    data: safeData,
    columns: safeColumns,
    state: { sorting, globalFilter, pagination },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getRowId,
  })

  useEffect(() => {
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [safeData.length, globalFilter])

  const totalFiltrado = table.getFilteredRowModel().rows.length
  const paginaAtual = Math.min(table.getState().pagination.pageIndex + 1, Math.max(1, table.getPageCount()))
  const totalPaginas = Math.max(1, table.getPageCount())
  const inicio = totalFiltrado === 0 ? 0 : table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1
  const fim = Math.min(totalFiltrado, inicio + table.getState().pagination.pageSize - 1)

  return (
    <div className={`overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm ${className}`}>
      {(searchable || toolbar) && (
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          {searchable ? (
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={globalFilter ?? ''}
                onChange={(event) => setGlobalFilter(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-9 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              {globalFilter && (
                <button
                  type="button"
                  onClick={() => setGlobalFilter('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                  aria-label="Limpar busca"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : <div />}
          {toolbar}
        </div>
      )}

      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={caption + " — rolagem"}>
        <table aria-label={caption} aria-busy={loading} className="min-w-full divide-y divide-gray-100 text-sm">
          <thead className="bg-gray-50">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const align = header.column.columnDef.meta?.align
                  const sortable = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      colSpan={header.colSpan}
                      scope={header.colSpan > 1 ? 'colgroup' : 'col'}
                      aria-sort={sortable ? (sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none') : undefined}
                      className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 ${alignClass(align)} ${header.column.columnDef.meta?.headerClassName || ''}`}
                    >
                      {header.isPlaceholder ? null : sortable ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={`inline-flex items-center gap-1.5 rounded-md transition hover:text-gray-800 ${align === 'right' ? 'justify-end' : ''}`}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : sorted === 'desc' ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUpDown className="h-3.5 w-3.5 text-gray-500" aria-hidden="true" />}
                        </button>
                      ) : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={Math.max(1, table.getVisibleLeafColumns().length)} className="px-4 py-12 text-center text-sm text-gray-500">Carregando...</td></tr>
            ) : table.getRowModel().rows.length === 0 ? (
              <tr><td colSpan={Math.max(1, table.getVisibleLeafColumns().length)} className="px-4 py-12 text-center text-sm text-gray-500">{emptyMessage}</td></tr>
            ) : table.getRowModel().rows.map((row) => (
              <tr key={row.id} className={`transition hover:bg-gray-50/80 ${getRowClassName?.(row.original) || ''}`}>
                {row.getVisibleCells().map((cell) => {
                  const align = cell.column.columnDef.meta?.align
                  return (
                    <td key={cell.id} className={`px-4 py-3 align-middle text-gray-700 ${alignClass(align)} ${cell.column.columnDef.meta?.cellClassName || ''}`}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 border-t border-gray-100 bg-gray-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-gray-500">
          {loading ? 'Carregando registros...' : totalFiltrado === 0 ? 'Nenhum registro' : `Exibindo ${inicio}–${fim} de ${totalFiltrado}`}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-gray-500">
            Por página
            <select
              value={table.getState().pagination.pageSize}
              onChange={(event) => table.setPageSize(Number(event.target.value))}
              className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700"
            >
              {pageSizeOptions.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <span className="min-w-20 text-center text-xs text-gray-500">{paginaAtual} / {totalPaginas}</span>
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={loading || !table.getCanPreviousPage()}
            className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Página anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={loading || !table.getCanNextPage()}
            className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Próxima página"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
