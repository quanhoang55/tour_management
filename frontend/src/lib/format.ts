export function money(value: number | string) {
  return `${Number(value).toLocaleString('vi-VN')} ₫`
}

export function dateLabel(value: string) {
  const date = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`)
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(date)
}
