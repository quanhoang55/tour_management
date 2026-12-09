export function money(value: number | string) {
  return `${Number(value).toLocaleString('vi-VN')} ₫`
}

export function dateLabel(value: string) {
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
}
