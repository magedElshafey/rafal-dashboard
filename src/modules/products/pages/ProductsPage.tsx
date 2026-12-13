import { useEffect, useMemo, useRef, useState } from 'react'
import { Package, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useDashboardCountry, withCountry } from '@/modules/countries/dashboard-country'

import FiltersWrapper from '@/components/filters/FiltersWrapper'
import { ResponsiveDataLayout } from '@/components/shared/data-display/ResponsiveDataLayout'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { EmptyState } from '@/components/shared/empty-state'
import { QueryStateBoundary } from '@/components/shared/query-state'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { TableProvider } from '@/components/ui/Table/TableProvider'
import { useInfiniteScroll } from '@/hooks/queries/useInfiniteScroll'
import { ProductsList } from '@/modules/products/components/ProductsList'
import { ProductsListSkeleton } from '@/modules/products/components/ProductsListSkeleton'
import { useProducts } from '@/modules/products/hooks/useProducts'
import { Routes } from '@/routes/routes'
import DeleteAlert, { type DeleteAlertRef } from '@/components/shared/DeleteAlert'
import { useDeleteProduct } from '@/modules/products/hooks/useDeleteProduct'
import type { ProductListItem } from '@/modules/products/types/product.types'
import { getLocalizedProductName } from '@/modules/products/utils/product-list.utils'
import { ProductFilters } from '@/modules/products/components/ProductFilters'
import { productFilterNames, readProductsFilters, validProductsRanges } from '@/modules/products/utils/product-filters'
import QueryProvider from '@/store/queryContext/queryContext'
import { useQuery } from '@/store/queryContext/useQueryContext'

function ProductsContent() {
  const { t, i18n } = useTranslation()
  const { forwardQuery } = useQuery()
  const navigate = useNavigate()
  const { search } = useLocation()
  const country = useDashboardCountry()
  const filters = readProductsFilters(forwardQuery)
  const query = useProducts(filters, true)
  const deleteProduct = useDeleteProduct()
  const deleteAlertRef = useRef<DeleteAlertRef>(null)
  const deleteLockRef = useRef(false)
  const [productToDelete, setProductToDelete] = useState<ProductListItem | null>(null)
  const products = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data])
  const hasResponse = Boolean(query.data?.pages.length)
  const initialLoading = validProductsRanges(filters) && (query.isResolvingCountry || (query.isPending && !hasResponse))
  const total = query.data?.pages.at(-1)?.paginate.total
  const loadMoreRef = useInfiniteScroll({
    enabled: Boolean(query.hasNextPage && !query.isFetchingNextPage),
    onLoadMore: query.fetchNextPage,
    operationKey: JSON.stringify([filters, query.data?.pages.length]),
  })
  const listHeader = (
    <div className="min-w-0">
      <h2 className="font-semibold text-foreground">{t('products.listTitle')}</h2>
      {hasResponse ? (
        <p className="text-sm text-muted-foreground">{t('products.total', { count: total })}</p>
      ) : !query.isError ? (
        <Skeleton aria-hidden="true" className="mt-2 h-4 w-28" />
      ) : null}
    </div>
  )
  const createAction = (
    <Button asChild>
      <Link to={Routes.productNew + (country ? withCountry('', country.code) : '')}>
        <Plus aria-hidden="true" />
        {t('products.actions.create')}
      </Link>
    </Button>
  )
  const loading = (
    <ResponsiveDataLayout header={listHeader} isEmpty={false} empty={null} isLoading loading={<ProductsListSkeleton />}>
      {null}
    </ResponsiveDataLayout>
  )

  useEffect(() => {
    if (productToDelete) deleteAlertRef.current?.handleOpen(true)
  }, [productToDelete])

  const handleDelete = async () => {
    if (!productToDelete || deleteProduct.isPending || deleteLockRef.current) return
    deleteLockRef.current = true
    try {
      await deleteProduct.mutateAsync(productToDelete.id)
      deleteAlertRef.current?.close()
      setProductToDelete(null)
    } catch {
      // Localized mutation feedback owns the error; keep the confirmation open for retry.
    } finally {
      deleteLockRef.current = false
    }
  }
  const deleteName = productToDelete ? getLocalizedProductName(productToDelete.name, i18n.language) : ''

  return (
    <main className="min-w-0 space-y-4">
      <DashboardPageHeader title={t('products.title')} actions={createAction} />
      <FiltersWrapper
        showSearch={false}
        filterNames={productFilterNames}
        resetQueryNamesOnChange={['page']}
        dialogTitle={t('products.filters.title')}
        onApply={(draftQuery) => (validProductsRanges(readProductsFilters(draftQuery)) ? undefined : false)}
      >
        <ProductFilters />
      </FiltersWrapper>
      <QueryStateBoundary
        loadingFallback={loading}
        isLoading={initialLoading}
        isLoadingError={query.isError && !hasResponse}
        isRefetchError={query.isRefetchError}
        isPaused={query.isPaused}
        isFetching={query.isFetching}
        hasData={hasResponse}
        onRetry={query.refetch}
      >
        <TableProvider data={products} isLoading={initialLoading} refetch={query.refetch} name="products">
          <ResponsiveDataLayout
            header={listHeader}
            isEmpty={hasResponse && products.length === 0}
            empty={
              <EmptyState
                icon={<Package />}
                title={t('products.empty.title')}
                description={t('products.empty.description')}
                primaryAction={createAction}
              />
            }
          >
            <ProductsList
              products={products}
              onEdit={(product) =>
                navigate(Routes.productEditPath(product.id) + (country ? withCountry(search, country.code) : ''))
              }
              onDelete={setProductToDelete}
              actionsDisabled={deleteProduct.isPending}
            />
            {query.isFetchNextPageError ? (
              <div className="p-4">
                <QueryStateNotice
                  kind="refetch-error"
                  isRetrying={query.isFetchingNextPage}
                  onRetry={() => void query.fetchNextPage()}
                />
              </div>
            ) : null}
            <div ref={loadMoreRef} className="flex min-h-1 justify-center p-4" aria-live="polite">
              {query.isFetchingNextPage ? (
                <>
                  <span className="sr-only">{t('products.loadingMore')}</span>
                  <Skeleton aria-hidden="true" className="h-8 w-40" />
                </>
              ) : null}
            </div>
          </ResponsiveDataLayout>
        </TableProvider>
      </QueryStateBoundary>
      <DeleteAlert
        ref={deleteAlertRef}
        title={t('products.delete.title')}
        body={t('products.delete.description', { name: deleteName })}
        confirmLabel={t('products.actions.delete')}
        cancelLabel={t('products.actions.cancel')}
        pendingLabel={t('products.actions.deleting')}
        isPending={deleteProduct.isPending}
        onDelete={handleDelete}
        onCancel={() => setProductToDelete(null)}
      />
    </main>
  )
}

export default function ProductsPage() {
  return (
    <QueryProvider resetQueryNamesOnChange={['page']}>
      <ProductsContent />
    </QueryProvider>
  )
}
