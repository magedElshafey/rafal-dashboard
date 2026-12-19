import { screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import i18n from '@/config/i18'
import { OrderGiftSection } from '../components/OrderGiftSection'
import { normalizeOrderDetail } from '../utils/order-normalizers'
import { renderOrders } from './test-utils'
import show from './order-detail.fixture.json'

beforeEach(async () => i18n.changeLanguage('en'))

it('keeps an anonymous sender name out of the domain and renders card text as plain text', () => {
  const order = normalizeOrderDetail({
    ...show.data,
    gift_details: {
      recipient_name: 'Recipient',
      recipient_phone: '555',
      sender_name: 'SECRET SENDER',
      sender_display: 'Anonymous sender',
      is_anonymous: true,
      card_text: '<script>alert(1)</script>',
      hide_price: true,
    },
  })
  expect(order.giftDetails).not.toHaveProperty('senderName')
  const { container } = renderOrders(<OrderGiftSection order={order} />)
  expect(screen.getByText('Anonymous', { selector: 'bdi' })).toBeInTheDocument()
  expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument()
  expect(container.querySelector('script')).toBeNull()
  expect(screen.queryByText('SECRET SENDER')).not.toBeInTheDocument()
  expect(screen.getByText('Recipient')).toBeInTheDocument()
  expect(screen.getByText('555')).toBeInTheDocument()
})

it('masks an inconsistent sender display on an anonymous gift', () => {
  const order = normalizeOrderDetail({
    ...show.data,
    gift_details: {
      recipient_name: 'Recipient',
      recipient_phone: null,
      sender_name: 'SECRET SENDER',
      sender_display: 'SECRET SENDER',
      is_anonymous: true,
      card_text: null,
      hide_price: false,
    },
  })
  expect(order.giftDetails?.senderDisplay).toBeNull()
  renderOrders(<OrderGiftSection order={order} />)
  expect(screen.getByText('Anonymous', { selector: 'bdi' })).toBeInTheDocument()
  expect(screen.queryByText('SECRET SENDER')).not.toBeInTheDocument()
})

it('preserves explicit false flags and omits absent gift details on ordinary orders', async () => {
  const detail = normalizeOrderDetail({
    ...show.data,
    gift_details: {
      recipient_name: null,
      recipient_phone: null,
      sender_name: 'Sender',
      sender_display: 'Sender',
      is_anonymous: false,
      card_text: null,
      hide_price: false,
    },
  })
  expect(detail.giftDetails).toMatchObject({ isAnonymous: false, hidePrice: false })
  renderOrders(<OrderGiftSection order={detail} />)
  expect(screen.getByText('Sender', { selector: 'bdi' })).toBeInTheDocument()
  expect(screen.getByText('Hide prices').parentElement).toHaveTextContent('No')
  await i18n.changeLanguage('ar')
  expect(await screen.findByText('إخفاء الأسعار')).toBeInTheDocument()
  expect(normalizeOrderDetail(show.data).giftDetails).toBeUndefined()
})
