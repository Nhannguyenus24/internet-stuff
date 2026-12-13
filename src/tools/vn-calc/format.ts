import { formatMoney } from '../finance/money.ts'

export const vnd = (n: number) => formatMoney(n, 'VND')

/** Ngày ISO → dd/mm/yyyy */
export const viDate = (iso: string) => iso.split('-').reverse().join('/')
