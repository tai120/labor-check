import dayjs from 'dayjs'

/** 三档结果对应的展示信息 */
export const RESULT_META = {
  优秀: { color: '#16a34a', bg: '#e7f6ec' },
  合格: { color: '#2b6cb0', bg: '#e8f1fb' },
  不合格: { color: '#dc2626', bg: '#fdeaea' }
}

/** 扣分项选项 */
export const DEDUCT_ITEMS = ['地面', '黑板', '桌椅摆放', '垃圾桶', '讲台', '窗户']

/**
 * 整改状态展示。
 * 数据库里只存 待整改/已整改，"逾期未改"由期限自动算出，到期不用人工改。
 */
export function rectificationStatus(status, deadline) {
  if (status !== '待整改') return status === '已整改' ? '已整改' : '—'
  if (deadline && dayjs(deadline).isBefore(dayjs(), 'day')) return '逾期未改'
  return '待整改'
}

export const STATUS_META = {
  待整改: { color: '#b45309', bg: '#fdf3e0' },
  已整改: { color: '#16a34a', bg: '#e7f6ec' },
  逾期未改: { color: '#dc2626', bg: '#fdeaea' }
}

/** 是否为检查日（周末和非检查日不算） */
export function isWorkday(date, holidayDates = new Set()) {
  const d = dayjs(date)
  const day = d.day()
  if (day === 0 || day === 6) return false
  return !holidayDates.has(d.format('YYYY-MM-DD'))
}

/** 距整改期限还有几天：正数是剩余天数，负数是逾期天数 */
export function daysUntilDeadline(deadline) {
  return dayjs(deadline).diff(dayjs(), 'day')
}

/** 格式化日期显示 */
export function fmtDate(date) {
  return date ? dayjs(date).format('YYYY-MM-DD') : '—'
}

/** 格式化时间显示 */
export function fmtTime(ts) {
  return ts ? dayjs(ts).format('YYYY-MM-DD HH:mm') : '—'
}
