const KEYS = {
  atendimentos: 'ops_atendimentos',
  planos: 'ops_planos',
  tabelas: 'ops_tabelas',
  contas: 'ops_contas',
  lotes: 'ops_lotes',
  baixas: 'ops_baixas'
}

const read = (key, fallback = []) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const write = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value))
}

export const getAtendimentos = () => read(KEYS.atendimentos)
export const saveAtendimentos = (itens) => write(KEYS.atendimentos, itens)

export const getPlanos = () => read(KEYS.planos)
export const savePlanos = (itens) => write(KEYS.planos, itens)

export const getTabelas = () => read(KEYS.tabelas)
export const saveTabelas = (itens) => write(KEYS.tabelas, itens)

export const getContas = () => read(KEYS.contas)
export const saveContas = (itens) => write(KEYS.contas, itens)

export const getLotes = () => read(KEYS.lotes)
export const saveLotes = (itens) => write(KEYS.lotes, itens)

export const getBaixas = () => read(KEYS.baixas)
export const saveBaixas = (itens) => write(KEYS.baixas, itens)

export const uid = (prefix) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
