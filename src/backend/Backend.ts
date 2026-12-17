import NodeHelper from 'node_helper'
import * as Log from 'logger'
import { Config } from '../types/Config'
import { State } from '../types/State'
import { RawStockResponse, requiredQuoteFields, StockResponse } from '../types/StockResponse'
import JastBackendUtils from './JastBackendUtils'

const requestNotificationPrefix = 'JAST_STOCKS_REQUEST-'

/**
 * Narrows an API response to the complete quote shape consumed by the frontend.
 * @param stock - Stock data returned by Yahoo Finance
 * @returns Whether the stock contains all required quote fields
 */
function hasRequiredQuoteFields(stock: RawStockResponse): stock is StockResponse {
  return stock.price !== undefined && requiredQuoteFields.every((field) => stock.price?.[field] !== undefined)
}

module.exports = NodeHelper.create({
  start() {
    Log.log(`${this.name} helper method started...`)
  },

  async socketNotificationReceived(notification: string, payload: Config) {
    if (notification.startsWith(requestNotificationPrefix)) {
      const identifier = notification.slice(requestNotificationPrefix.length)
      const stocks = (await JastBackendUtils.requestStocks(payload)).filter((stock): stock is StockResponse => {
        if (hasRequiredQuoteFields(stock)) {
          return true
        }
        const missingField = requiredQuoteFields.find((field) => stock.price?.[field] === undefined)
        Log.warn(
          `Skipped symbol '${stock.meta.symbol}' as it's response did not have required property '${missingField}'. This is usually the case when a symbol is misspelled`
        )
        return false
      })

      const response: State = {
        lastUpdate: Date.now(),
        stocks
      }

      this.sendSocketNotification(`JAST_STOCKS_RESPONSE-${identifier}`, response)
    } else {
      Log.warn(`${notification} is invalid notification`)
    }
  }
})
