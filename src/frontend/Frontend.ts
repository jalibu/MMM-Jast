import Utils from './JastFrontendUtils'
import { Config } from '../types/Config'
import { State } from '../types/State'
import * as Log from 'logger'

interface JastModule {
  state?: State
  updateInterval: ReturnType<typeof setInterval> | null
  pageInterval: ReturnType<typeof setInterval> | null
  pageOffset: number
  scheduleUpdate: () => void
  schedulePaging: () => void
  loadData: () => void
}

/**
 * Simple date formatter supporting common moment.js format tokens
 * @param timestamp - Unix timestamp in milliseconds
 * @param format - Format string (e.g., "HH:mm", "DD.MM.YYYY")
 * @returns Formatted date string
 */
function formatDate(timestamp: number, format: string): string {
  const date = new Date(timestamp)
  const pad = (n: number) => String(n).padStart(2, '0')

  return format
    .replace('HH', pad(date.getHours()))
    .replace('mm', pad(date.getMinutes()))
    .replace('ss', pad(date.getSeconds()))
    .replace('DD', pad(date.getDate()))
    .replace('MM', pad(date.getMonth() + 1))
    .replace('YYYY', String(date.getFullYear()))
}

Module.register<Config, JastModule>('MMM-Jast', {
  defaults: {
    currencyStyle: 'code',
    fadeSpeedInSeconds: 3.5,
    lastUpdateFormat: 'HH:mm',
    locale: config.locale || 'en-GB',
    maxChangeAge: 1 * 24 * 60 * 60 * 1000,
    maxWidth: '100%',
    numberDecimalsPercentages: 1,
    numberDecimalsValues: 2,
    displayMode: 'vertical',
    showColors: true,
    showCurrency: true,
    showChangePercent: true,
    showChangeValue: false,
    showChangeValueCurrency: false,
    showHiddenStocks: false,
    showLastUpdate: false,
    showPortfolioGrowth: false,
    showPortfolioGrowthPercent: false,
    showPortfolioValue: false,
    showPortfolioPerformanceValue: false,
    showPortfolioPerformancePercent: false,
    showStockPerformanceValue: false,
    showStockPerformanceValueSum: false,
    showStockPerformancePercent: false,
    updateIntervalInSeconds: 600,
    useGrouping: false,
    virtualHorizontalMultiplier: 2,
    stocksPerPage: 2,
    stocks: [
      { name: 'BASF', symbol: 'BAS.DE', quantity: 10, purchasePrice: 70.4 },
      { name: 'SAP', symbol: 'SAP.DE', quantity: 15, purchasePrice: 90.3 },
      { name: 'Henkel', symbol: 'HEN3.DE', hidden: true },
      { name: 'Bitcoin', symbol: 'BTC-EUR' }
    ]
  },

  updateInterval: null,
  pageInterval: null,
  pageOffset: 0,

  getStyles() {
    return ['MMM-Jast.css']
  },

  getTranslations() {
    return {
      en: 'translations/en.json',
      de: 'translations/de.json'
    }
  },

  getTemplate() {
    return 'templates/MMM-Jast.njk'
  },

  getTemplateData() {
    const stocks = this.state?.stocks
    const { displayMode, stocksPerPage } = this.config
    let tableStocks
    if (stocks && (displayMode === 'table' || displayMode === 'default-table')) {
      const visibleStocks = Utils.getVisibleStocks(stocks, this.config)
      tableStocks =
        displayMode === 'table' ? Utils.getStockPage(visibleStocks, this.pageOffset, stocksPerPage) : visibleStocks
    }

    return {
      config: this.config,
      stocks,
      tableStocks,
      lastUpdate: formatDate(this.state?.lastUpdate ?? Date.now(), this.config.lastUpdateFormat),
      utils: Utils
    }
  },

  start() {
    if (this.config.scroll) {
      Log.warn("MMM-JAST config property 'scroll' is deprecated. Please use displayMode instead.")
      this.config.displayMode = this.config.scroll
    }
    this.loadData()
    this.scheduleUpdate()
    this.schedulePaging()
    this.updateDom()
  },

  scheduleUpdate() {
    this.config.updateIntervalInSeconds =
      this.config.updateIntervalInSeconds < 120 ? 120 : this.config.updateIntervalInSeconds
    if (this.updateInterval) {
      clearInterval(this.updateInterval)
    }
    this.updateInterval = setInterval(() => {
      this.loadData()
    }, this.config.updateIntervalInSeconds * 1000)
  },

  schedulePaging() {
    if (this.config.displayMode !== 'table') {
      return
    }
    this.pageInterval = setInterval(() => {
      if (Utils.getVisibleStocks(this.state?.stocks ?? [], this.config).length > this.config.stocksPerPage) {
        this.pageOffset += this.config.stocksPerPage
        this.updateDom()
      }
    }, this.config.fadeSpeedInSeconds * 1000)
  },

  stop() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval)
      this.updateInterval = null
    }
    if (this.pageInterval) {
      clearInterval(this.pageInterval)
      this.pageInterval = null
    }
  },

  loadData() {
    this.sendSocketNotification(`JAST_STOCKS_REQUEST-${this.identifier}`, this.config)
  },

  socketNotificationReceived(notificationIdentifier: string, payload: State) {
    if (notificationIdentifier === `JAST_STOCKS_RESPONSE-${this.identifier}`) {
      this.state = payload
      this.updateDom()
      Log.debug('Stock data received:', payload)
    }
  }
})
