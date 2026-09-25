const digits = (value = '') => String(value ?? '').replace(/\D/g, '')

export const clinicMask = {
  digits,

  cpf(value) {
    const v = digits(value).slice(0, 11)
    return v
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1-$2')
  },

  cnpj(value) {
    const v = digits(value).slice(0, 14)
    return v
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\/\d{4})(\d)/, '$1-$2')
  },

  cpfCnpj(value) {
    const v = digits(value)
    return v.length <= 11 ? clinicMask.cpf(v) : clinicMask.cnpj(v)
  },

  cep(value) {
    const v = digits(value).slice(0, 8)
    return v.replace(/^(\d{5})(\d)/, '$1-$2')
  },

  phone(value) {
    const v = digits(value).slice(0, 11)
    if (!v) return ''
    if (v.length <= 10) {
      return v
        .replace(/^(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{4})(\d)/, '$1-$2')
    }
    return v
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{5})(\d)/, '$1-$2')
  },

  cns(value) {
    return digits(value).slice(0, 15).replace(/^(\d{3})(\d{4})(\d{4})(\d{0,4}).*$/, (_m, a, b, c, d) =>
      [a, b, c, d].filter(Boolean).join(' ')
    )
  },

  ans(value) {
    return digits(value).slice(0, 6)
  },

  cnes(value) {
    return digits(value).slice(0, 7)
  },

  tuss(value) {
    return digits(value).slice(0, 10)
  },

  crm(value) {
    return String(value ?? '').toUpperCase().replace(/[^A-Z0-9./-]/g, '').slice(0, 24)
  },

  uf(value) {
    return String(value ?? '').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 2)
  },

  currency(value) {
    const v = digits(value)
    if (!v) return ''
    return (Number(v) / 100).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  },

  percent(value) {
    const normalized = String(value ?? '').replace(',', '.').replace(/[^\d.]/g, '')
    const parts = normalized.split('.')
    const compact = parts.length > 1 ? `${parts.shift()}.${parts.join('')}` : normalized
    const number = Number(compact)
    if (!Number.isFinite(number)) return ''
    return String(Math.min(100, Math.max(0, number)))
  },
}

export const clinicUnmask = {
  digits,
  currency(value) {
    const normalized = String(value ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')
    const number = Number(normalized)
    return Number.isFinite(number) ? number : 0
  },
}

export function maskedChange(setter, field, mask) {
  return (event) => setter((current) => ({
    ...current,
    [field]: mask(event.target.value),
  }))
}
