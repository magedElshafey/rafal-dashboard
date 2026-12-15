import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/store/auth'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { useDashboardCountry, withCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { Routes } from '@/routes/routes'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import {
  ResponsiveDataTable,
  ResponsiveDataTableCell,
  ResponsiveDataTableRow,
} from '@/components/shared/data-display/ResponsiveDataLayout'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { translationsService, type TranslationRecord } from './translations.service'

export function translationEditLink(row: TranslationRecord, selected?: string) {
  const route =
    row.type === 'products'
      ? Routes.productEditPath(row.id)
      : row.type === 'categories'
        ? Routes.categoryEditPath(row.id)
        : row.type === 'pages'
          ? Routes.staticPageEditPath(row.id)
          : row.type === 'banners'
            ? `${Routes.banners}?edit=${row.id}`
            : row.type === 'coupons'
              ? `${Routes.coupons}?edit=${row.id}`
              : row.type === 'shipping-methods'
                ? `${Routes.shippingMethods}?edit=${row.id}`
                : row.type === 'announcements'
                  ? Routes.announcement
                  : null
  if (!route) return null
  const [path, search = ''] = route.split('?')
  const code = row.country_code ?? selected
  return path + (code ? withCountry(search, code) : search ? `?${search}` : '')
}

export default function TranslationsPage() {
  const { t } = useTranslation()
  const country = useDashboardCountry()
  const allowed = useAuth((state) => hasStaffPermission(state, 'translations.manage'))
  const canManageAnnouncements = useAuth((state) => hasStaffPermission(state, 'announcements.manage'))
  const [search, setSearch] = useSearchParams()
  const number = Number(search.get('page') ?? 1)
  const page = Number.isSafeInteger(number) && number > 0 ? number : 1
  const query = useQuery({
    queryKey: scopedKey(['translations', 'missing', page], country?.code),
    queryFn: ({ signal }) => translationsService.missing(page, country?.code, signal),
    enabled: allowed,
    retry: false,
  })
  if (!allowed) return <p role="alert">{t('dashboard.content.forbidden')}</p>
  const change = (next: number) => {
    const params = new URLSearchParams(search)
    params.set('page', String(next))
    setSearch(params)
  }
  return (
    <main className="space-y-5">
      <DashboardPageHeader title={t('dashboard.content.report')} />
      {query.isPending ? (
        <RouteLoadingFallback />
      ) : query.isError ? (
        <QueryStateNotice kind="loading-error" isRetrying={query.isFetching} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <dl className="flex flex-wrap gap-4">
            {query.data.data.counts.map((item) => (
              <div key={item.type} className="rounded-xl border bg-card p-4">
                <dt>{t(`dashboard.content.types.${item.type}`)}</dt>
                <dd className="text-xl font-semibold">{item.count}</dd>
              </div>
            ))}
          </dl>
          <ResponsiveDataTable
            aria-label={t('dashboard.content.report')}
            columns={['type', 'record', 'edit'].map((id) => ({ id, header: t(`dashboard.content.${id}`) }))}
          >
            {!query.data.data.records.length && (
              <ResponsiveDataTableRow>
                <ResponsiveDataTableCell colSpan={3}>{t('dashboard.content.empty')}</ResponsiveDataTableCell>
              </ResponsiveDataTableRow>
            )}
            {query.data.data.records.map((row) => {
              const link =
                row.type === 'announcements' && !canManageAnnouncements ? null : translationEditLink(row, country?.code)
              return (
                <ResponsiveDataTableRow key={`${row.type}:${row.country_code}:${row.id}`}>
                  <ResponsiveDataTableCell>
                    {t(`dashboard.content.types.${row.type}`)}
                    {row.country_code && <bdi className="ms-2">{row.country_code}</bdi>}
                  </ResponsiveDataTableCell>
                  <ResponsiveDataTableCell>
                    {row.title}
                    <Badge variant="outline" className="ms-2">
                      {t('dashboard.content.missing')}
                    </Badge>
                    {row.type === 'products' && row.missing_fields.includes('name.en') && (
                      <p>{t('dashboard.content.feedExcluded')}</p>
                    )}
                  </ResponsiveDataTableCell>
                  <ResponsiveDataTableCell>
                    {link ? (
                      <Button asChild variant="outline">
                        <Link to={link}>{t('dashboard.content.edit')}</Link>
                      </Button>
                    ) : (
                      <span>{t('dashboard.country.unavailable')}</span>
                    )}
                  </ResponsiveDataTableCell>
                </ResponsiveDataTableRow>
              )
            })}
          </ResponsiveDataTable>
          <div className="flex gap-3">
            <Button variant="outline" disabled={page <= 1 || query.isFetching} onClick={() => change(page - 1)}>
              {t('dashboard.content.previous')}
            </Button>
            <Button
              variant="outline"
              disabled={page >= query.data.meta.last_page || query.isFetching}
              onClick={() => change(page + 1)}
            >
              {t('dashboard.content.next')}
            </Button>
          </div>
        </>
      )}
    </main>
  )
}
