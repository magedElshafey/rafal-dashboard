import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'

import { cleanQueryParams, type QueryParams } from '@/utils/query-params'
import { assertSupportedLaravelRequest } from '@/utils/api/laravel-contract-guard'

type TRequest = {
  url: string
  countryCode?: string
  headers?: Record<string, string>
  paramsSerializer?: AxiosRequestConfig['paramsSerializer']
  signal?: AbortSignal
  suppressErrorNotification?: boolean
  suppressSuccessNotification?: boolean
  suppressForbiddenRedirect?: boolean
}

type TGet = TRequest & {
  query?: QueryParams
  responseType?: AxiosRequestConfig['responseType']
}

type TDelete = TRequest & {
  query?: QueryParams
  data?: TBody
}

type TBody = object | FormData | URLSearchParams

function countryHeaders(countryCode?: string) {
  if (countryCode === undefined) return {}
  if (!/^[A-Z]{2}$/.test(countryCode)) throw new Error('Invalid API country code')
  return { 'X-Country': countryCode }
}

type TPost = TRequest & {
  data?: TBody
  isFormData?: boolean
  isFormUrlEncoded?: boolean
  onUploadProgress?: AxiosRequestConfig['onUploadProgress']
}

export interface IHttp {
  get<T = unknown>(arg: TGet): Promise<AxiosResponse<T>>
  delete<T = unknown>(arg: TDelete): Promise<AxiosResponse<T>>
  post<T = unknown>(arg: TPost): Promise<AxiosResponse<T>>
  put<T = unknown>(arg: TPost): Promise<AxiosResponse<T>>
  patch<T = unknown>(arg: TPost): Promise<AxiosResponse<T>>
}

export function createHttpClient(instance: AxiosInstance): IHttp {
  return {
    get<T = unknown>({
      url,
      countryCode,
      headers,
      paramsSerializer,
      query,
      responseType,
      signal,
      suppressErrorNotification,
      suppressSuccessNotification,
      suppressForbiddenRedirect,
    }: TGet) {
      assertSupportedLaravelRequest(url, 'get')
      return instance<T>({
        url,
        paramsSerializer,
        params: cleanQueryParams(query),
        method: 'get',
        ...((countryCode !== undefined || headers) && { headers: { ...headers, ...countryHeaders(countryCode) } }),
        responseType,
        signal,
        suppressErrorNotification,
        suppressSuccessNotification,
        suppressForbiddenRedirect,
      })
    },

    post<T = unknown>({
      url,
      countryCode,
      headers,
      paramsSerializer,
      data,
      isFormData,
      isFormUrlEncoded,
      onUploadProgress,
      signal,
      suppressErrorNotification,
      suppressSuccessNotification,
      suppressForbiddenRedirect,
    }: TPost) {
      assertSupportedLaravelRequest(url, 'post')
      return instance<T>({
        url,
        paramsSerializer,
        data,
        method: 'post',
        onUploadProgress,
        signal,
        suppressErrorNotification,
        suppressSuccessNotification,
        suppressForbiddenRedirect,
        headers:
          isFormData && countryCode === undefined && !headers
            ? undefined
            : {
                ...headers,
                ...countryHeaders(countryCode),
                ...(!isFormData && {
                  'Content-Type': isFormUrlEncoded ? 'application/x-www-form-urlencoded' : 'application/json',
                }),
              },
      })
    },

    put<T = unknown>({
      url,
      countryCode,
      headers,
      paramsSerializer,
      data,
      isFormData,
      isFormUrlEncoded,
      onUploadProgress,
      signal,
      suppressErrorNotification,
      suppressSuccessNotification,
      suppressForbiddenRedirect,
    }: TPost) {
      assertSupportedLaravelRequest(url, 'put')
      return instance<T>({
        url,
        paramsSerializer,
        data,
        method: 'put',
        onUploadProgress,
        signal,
        suppressErrorNotification,
        suppressSuccessNotification,
        suppressForbiddenRedirect,
        headers:
          isFormData && countryCode === undefined && !headers
            ? undefined
            : {
                ...headers,
                ...countryHeaders(countryCode),
                ...(!isFormData && {
                  'Content-Type': isFormUrlEncoded ? 'application/x-www-form-urlencoded' : 'application/json',
                }),
              },
      })
    },

    patch<T = unknown>({
      url,
      countryCode,
      headers,
      paramsSerializer,
      data,
      isFormData,
      isFormUrlEncoded,
      onUploadProgress,
      signal,
      suppressErrorNotification,
      suppressSuccessNotification,
      suppressForbiddenRedirect,
    }: TPost) {
      assertSupportedLaravelRequest(url, 'patch')
      return instance<T>({
        url,
        paramsSerializer,
        data,
        method: 'patch',
        onUploadProgress,
        signal,
        suppressErrorNotification,
        suppressSuccessNotification,
        suppressForbiddenRedirect,
        headers:
          isFormData && countryCode === undefined && !headers
            ? undefined
            : {
                ...headers,
                ...countryHeaders(countryCode),
                ...(!isFormData && {
                  'Content-Type': isFormUrlEncoded ? 'application/x-www-form-urlencoded' : 'application/json',
                }),
              },
      })
    },

    delete<T = unknown>({
      url,
      countryCode,
      headers,
      paramsSerializer,
      query,
      data,
      signal,
      suppressErrorNotification,
      suppressForbiddenRedirect,
    }: TDelete) {
      assertSupportedLaravelRequest(url, 'delete')
      return instance<T>({
        url,
        paramsSerializer,
        params: cleanQueryParams(query),
        data,
        method: 'delete',
        ...((countryCode !== undefined || headers) && { headers: { ...headers, ...countryHeaders(countryCode) } }),
        signal,
        suppressErrorNotification,
        suppressForbiddenRedirect,
      })
    },
  }
}
