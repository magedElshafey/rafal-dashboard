import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { blogPostsService } from '@/modules/blogs/api/blog-posts.service'
import { blogPostsKeys } from '@/modules/blogs/queries/blog-posts.keys'
import type { BlogPostsFilters } from '@/modules/blogs/types/blog-post.types'
import { validBlogPublishedRange } from '@/modules/blogs/utils/blog-post-filters'
import { useContentCountryFilter } from '@/modules/countries/useContentCountryFilter'
export function useBlogPosts(filters: BlogPostsFilters) {
  const { code, countryId, enabled, all, pending, directoryError, retryDirectory } = useContentCountryFilter()
  const query = useInfinitePaginatedQuery({
    queryKey: [...blogPostsKeys.list(filters), code, all ? 'all' : countryId],
    queryFn: (page, signal) => {
      if (code && !all && !countryId) throw new Error('Country directory unavailable')
      return blogPostsService.list(filters, page, signal, code, countryId)
    },
    enabled: validBlogPublishedRange(filters) && enabled,
    retry: false,
  })
  return {
    ...query,
    isLoading: query.isLoading || pending,
    isError: query.isError || directoryError,
    refetch: directoryError ? retryDirectory : query.refetch,
  }
}
