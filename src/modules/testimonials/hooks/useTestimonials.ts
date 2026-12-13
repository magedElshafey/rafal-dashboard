import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { testimonialsService } from '@/modules/testimonials/api/testimonials.service'
import { testimonialsKeys } from '@/modules/testimonials/queries/testimonials.keys'
import type { TestimonialsFilters } from '@/modules/testimonials/types/testimonial.types'
import {
  emptyTestimonialsFilters,
  validTestimonialsCreatedRange,
} from '@/modules/testimonials/utils/testimonial-filters'
import { useContentCountryFilter } from '@/modules/countries/useContentCountryFilter'

export function useTestimonials(filters: TestimonialsFilters = emptyTestimonialsFilters) {
  const { code, countryId, enabled, all, pending, directoryError, retryDirectory } = useContentCountryFilter()
  const query = useInfinitePaginatedQuery({
    queryKey: [...testimonialsKeys.list(filters), code, all ? 'all' : countryId],
    queryFn: (page, signal) => {
      if (code && !all && !countryId) throw new Error('Country directory unavailable')
      return testimonialsService.list(page, signal, filters, code, countryId)
    },
    enabled: validTestimonialsCreatedRange(filters) && enabled,
    retry: false,
  })
  return {
    ...query,
    isLoading: query.isLoading || pending,
    isError: query.isError || directoryError,
    refetch: directoryError ? retryDirectory : query.refetch,
  }
}
