import type { Quote } from 'yahoo-finance2/modules/quote'

export const requiredQuoteFields = [
  'regularMarketChange',
  'regularMarketChangePercent',
  'regularMarketPrice',
  'currency',
  'longName',
  'regularMarketPreviousClose'
] as const satisfies readonly (keyof Quote)[]

type RequiredQuote = Required<Pick<Quote, (typeof requiredQuoteFields)[number]>>

export interface RawStockResponse {
  price?: Quote | RequiredQuote
  meta: StockResponse['meta']
}

export interface StockResponse {
  price: RequiredQuote
  meta: {
    purchasePrice?: number
    symbol: string
    displayCurrency?: string
    name?: string
    quantity?: number
    hidden?: boolean
  }
}
